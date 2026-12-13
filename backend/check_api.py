import json
from urllib.error import HTTPError
from urllib.request import Request, urlopen


def request(method, path, status=200, data=None):
    body = json.dumps(data).encode() if data is not None else None
    req = Request("http://127.0.0.1:8000" + path, body, method=method,
                  headers={"Content-Type": "application/json"})
    try:
        response = urlopen(req, timeout=10)
    except HTTPError as error:
        response = error
    with response:
        result = response.read()
        assert response.status == status, (method, path, response.status, result)
        print(method, path, status)
        if result:
            return json.loads(result)


def check():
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
    print("OK")


if __name__ == "__main__":
    check()
