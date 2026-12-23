import json
import secrets
from datetime import date
from http.cookies import SimpleCookie
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from auth import cookie_name, token_hash
from database import engine
from models import ChatTurn, Exercise, LoginSession, User, Workout, WorkoutSet
from recommendations import cardio_results, diary_comparison, recent_results, strength_plan, strength_results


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


def check_form(first, second):
    request = first.request
    name = "Подтягивания"
    form = {
        "title": "Турник", "date": "2026-12-15", "minutes": 30, "note": "Утро",
        "exercises": [{"name": name, "sets": [{"weight": 0, "reps": 6}, {"weight": 2.5, "reps": 4}]}],
    }
    record = request("POST", "/workouts", 201, form)
    path = f"/workouts/{record['id']}"
    try:
        exercise = record["exercises"][0]
        assert exercise["sets"][0]["weight"] == 0
        assert exercise["sets"][1]["reps"] == 4
        request("POST", "/recommendations", 422, {"exercise": name})
        second.request("PUT", path, 404, form)
        request("PUT", path, 422, {**form, "exercises": form["exercises"] * 2})
        form["exercises"][0]["sets"][0]["reps"] = 0
        request("PUT", path, 422, form)
        assert request("GET", path) == record

        form["exercises"] = [{"name": "Приседания", "sets": [{"weight": 10, "reps": 8}]}]
        saved = request("PUT", path, 200, form)
        assert request("GET", "/workouts") == [saved]
        assert saved["exercises"][0]["name"] == "Приседания"
        assert len(saved["exercises"][0]["sets"]) == 1
        request("GET", f"/sets/{exercise['sets'][0]['id']}", 404)
        assert second.request("GET", "/workouts") == []
    finally:
        request("DELETE", path, 204)


def check_cardio(first, second):
    cardio = {"name": "Беговая дорожка", "cardio_minutes": 30, "distance_km": 3.5}
    form = {"title": "Кардио", "date": "2026-12-20", "minutes": 30, "exercises": [cardio]}
    first.request("POST", "/workouts", 422, {**form, "minutes": 20})
    first.request("POST", "/workouts", 422, {**form, "exercises": [{**cardio, "distance_km": -1}]})
    saved = first.request("POST", "/workouts", 201, form)
    path = f"/workouts/{saved['id']}"
    try:
        item = first.request("GET", path)["exercises"][0]
        assert item["sets"] == [] and item["distance_km"] == 3.5
        second.request("GET", path, 404)
        first.request("POST", f"/exercises/{item['id']}/sets", 422, {"weight": 1, "reps": 5})
        cardio.pop("distance_km")
        saved = first.request("PUT", path, 200, form)
        assert saved["exercises"][0]["distance_km"] is None
    finally:
        first.request("DELETE", path, 204)


def check_results():
    def lift(weight, reps):
        return Exercise(sets=[WorkoutSet(weight=weight, reps=n) for n in reps])

    first = lift(45, [7, 7, 8])
    first.sets.insert(0, WorkoutSet(weight=20, reps=10))
    summary, target = strength_results([first, lift(47.5, [7, 7, 8]), lift(50, [8, 7, 8])])
    assert "+11,1 %" in summary and "с 22 до 23" in summary
    assert "50 кг" in target and "8 / 7 / 8" in target
    summary, target = strength_results([lift(0, [5]), lift(0, [7])])
    assert "с 5 до 7" in summary and "Свой вес" in target
    pullups = [lift(0, [4, 4, 4]), lift(0, [5, 5, 6]), lift(0, [7, 6, 6])]
    summary, target = strength_results(pullups)
    assert "с 12 до 19" in summary and "+58,3 %" in summary and "снизилось" not in summary
    assert "7 / 6 / 6" in target
    goal, reason = strength_plan(*pullups[-2:])
    assert "7 / 7 / 6 (всего 20)" in goal and "16 до 19" in reason
    assert "7 / 6 / 6" in strength_results(pullups)[1]
    assert "Не увеличивайте" in strength_plan(pullups[-1], pullups[0])[1]
    assert "осталась прежней" in strength_plan(first, first)[1]
    records = [Workout(exercises=[Exercise(name="Тяга", sets=[WorkoutSet(weight=20, reps=n)])])
               for n in range(8, 2, -1)]
    assert [e.sets[0].reps for e in recent_results(records, "тяга")] == [4, 5, 6, 7, 8]
    assert not recent_results(records, "Тяга", cardio=True)
    for index, record in enumerate(records):
        record.id = index
        record.date = date(2026, 12, 21 - index)
        record.exercises[0].workout_id = index
    answer = diary_comparison("Как изменился результат? Тяга", records)
    assert "выросло с 4 до 8" in answer and "21.12.2026" in answer
    assert diary_comparison("Как улучшить технику?", records) is None
    runs = [Exercise(cardio_minutes=25, distance_km=2.6), Exercise(cardio_minutes=31, distance_km=3.6)]
    assert "с 6,24 до 6,97 км/ч" in cardio_results(runs)[0]
    runs[0].distance_km = None
    assert "км/ч" not in cardio_results(runs)[0]


def check():
    check_results()
    first, second = Client(), Client()
    first.request("GET", "/workouts", 401)
    first.request("GET", "/chat", 401)
    first.request("POST", "/chat", 401, {"question": "Тест"})
    first.request("DELETE", "/chat", 401)
    first.request("POST", "/recommendations", 401, {"exercise": "Жим"})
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

        first.request("POST", "/chat", 422, {"question": "  "})
        first.request("POST", "/chat", 422, {"question": "а" * 801})
        first.request("POST", "/chat", 422, {"question": "Тест", "owner_id": users[1]})
        with Session(engine) as db:
            db.add(ChatTurn(owner_id=users[0], question="Тест", answer="Ответ"))
            db.commit()
        assert second.request("GET", "/chat") == []
        second.request("DELETE", "/chat", 204)
        assert first.request("GET", "/chat")[0]["answer"] == "Ответ"
        first.request("DELETE", "/chat", 204)
        assert first.request("GET", "/chat") == []
        check_diary(first.request, second)
        form = {"title": "Тест", "date": "2026-12-01", "minutes": 15}
        ids = []
        try:
            for n in (4, 6):
                form["date"] = f"2026-12-0{n}"
                form["exercises"] = [{"name": "Подтягивания", "sets": [{"weight": 0, "reps": n}]}]
                ids.append(first.request("POST", "/workouts", 201, form)["id"])
            reply = first.request("POST", "/chat", 201, {"question": "Как изменились подтягивания?"})
            assert "выросло с 4 до 6" in reply["answer"]
            assert first.request("GET", "/chat") == [reply]
            assert second.request("GET", "/chat") == []
            first.request("DELETE", "/chat", 204)
        finally:
            for item in ids:
                first.request("DELETE", f"/workouts/{item}", 204)
        check_form(first, second)
        check_cardio(first, second)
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
