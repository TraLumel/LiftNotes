import json
import secrets
from http.cookies import SimpleCookie
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from auth import cookie_name, token_hash
from database import engine
from models import LoginSession, User


class Client:
    def __init__(self):
        self.access = ""
        self.refresh = ""

    def request(self, method, path, status=200, data=None):
        body = json.dumps(data).encode() if data is not None else None
        headers = {"Content-Type": "application/json"}
        if self.access:
            headers["Authorization"] = "Bearer " + self.access
        if self.refresh and path.startswith("/auth/"):
            headers["Cookie"] = cookie_name + "=" + self.refresh
        req = Request("http://127.0.0.1:8000" + path, body, headers, method=method)
        try:
            response = urlopen(req, timeout=10)
        except HTTPError as error:
            response = error
        with response:
            result = response.read()
            assert response.status == status, (method, path, response.status, status)
            print(method, path, status)
            if response.headers.get("Set-Cookie"):
                cookie = SimpleCookie(response.headers["Set-Cookie"])[cookie_name]
                assert cookie["httponly"] and cookie["samesite"].lower() == "strict"
                self.refresh = cookie.value
            if result:
                return json.loads(result)

    def login(self, data):
        tokens = self.request("POST", "/auth/login", 200, data)
        self.access = tokens["access_token"]
        assert self.refresh and tokens["expires_in"] > 0


def check_diary(request, other):
    data = {"title": "Проверка", "date": "2026-12-14", "minutes": 45}
    request("POST", "/workouts", 422, {**data, "minutes": 0})
    workout = request("POST", "/workouts", 201, data)
    path = f"/workouts/{workout['id']}"
    try:
        data["minutes"] = 50
        request("PUT", path, 200, data)
        request("POST", path + "/exercises", 422, {"name": " "})
        exercise = request("POST", path + "/exercises", 201, {"name": "Жим"})
        ex = f"/exercises/{exercise['id']}"
        request("PUT", ex, 200, {"name": "Жим штанги лёжа"})
        assert request("GET", ex)["name"] == "Жим штанги лёжа"

        values = {"weight": 40, "reps": 8}
        request("POST", ex + "/sets", 422, {"weight": -1, "reps": 0})
        entry = request("POST", ex + "/sets", 201, values)
        item = f"/sets/{entry['id']}"
        for resource, payload in [(path, data), (ex, {"name": "Тяга"}), (item, values)]:
            other.request("GET", resource, 404)
            other.request("PUT", resource, 404, payload)
            other.request("DELETE", resource, 404)
        other.request("POST", path + "/exercises", 404, {"name": "Тяга"})
        other.request("POST", ex + "/sets", 404, values)
        assert other.request("GET", "/workouts") == []

        request("PUT", item, 200, {"weight": 42.5, "reps": 8})
        assert request("GET", item)["weight"] == 42.5
        saved = request("GET", path)
        assert saved["minutes"] == 50
        assert saved["exercises"][0]["sets"][0]["weight"] == 42.5
        assert saved in request("GET", "/workouts")

        request("DELETE", item, 204)
        assert request("GET", ex)["sets"] == []
        request("DELETE", ex, 204)
        assert request("GET", path)["exercises"] == []
        request("POST", ex + "/sets", 404, values)

        exercise = request("POST", path + "/exercises", 201, {"name": "Тяга"})
        ex = f"/exercises/{exercise['id']}"
        entry = request("POST", ex + "/sets", 201, values)
    finally:
        request("DELETE", path, 204)

    request("GET", path, 404)
    request("GET", ex, 404)
    request("GET", f"/sets/{entry['id']}", 404)


def check():
    first, second = Client(), Client()
    first.request("GET", "/workouts", 401)
    first.request("GET", "/auth/me", 401)
    first.request("POST", "/auth/refresh", 401)
    first.request("POST", "/auth/register", 422, {"username": "test", "password": "short"})
    users = []
    try:
        for client in (first, second):
            data = {"username": "test_" + secrets.token_hex(8), "password": secrets.token_urlsafe(18)}
            user = client.request("POST", "/auth/register", 201, data)
            users.append(user["id"])
            assert set(user) == {"id", "username"}
            client.request("POST", "/auth/register", 409, data)
            client.request("POST", "/auth/login", 401, {**data, "password": "incorrect"})
            client.login(data)
            assert client.request("GET", "/auth/me") == user
            with Session(engine) as db:
                assert db.get(User, user["id"]).password_hash.startswith("$argon2id$")

        check_diary(first.request, second)
        previous = first.access
        first.access = first.request("POST", "/auth/refresh")["access_token"]
        assert first.access != previous
        assert first.request("GET", "/auth/me")["id"] == users[0]
        old_cookie = first.refresh
        first.request("POST", "/auth/logout", 204)
        assert not first.refresh
        first.request("GET", "/auth/me", 401)
        first.refresh = old_cookie
        first.request("POST", "/auth/refresh", 401)
        first.refresh = "invalid"
        first.request("POST", "/auth/refresh", 401)

        # Меняем срок только у тестовой сессии, чтобы не ждать семь дней.
        second.request("GET", "/auth/me")
        with Session(engine) as db:
            session = db.scalar(select(LoginSession).where(LoginSession.refresh_hash == token_hash(second.refresh)))
            assert session.user_id == users[1]
            session.expires_at = 1
            db.commit()
        second.request("POST", "/auth/refresh", 401)
        second.request("GET", "/workouts", 401)
    finally:
        with Session(engine) as db:
            db.execute(delete(User).where(User.id.in_(users)))
            db.commit()
    print("OK")


if __name__ == "__main__":
    check()
