from uuid import uuid4


def test_manual_steps_and_goal_links(client, auth):
    goal = client.post("/api/v1/goals", headers=auth, json={
        "title": "Семестр", "manual_steps": [{"title": "Сдать отчёт"}],
    }).json()
    path = f"/api/v1/goals/{goal['id']}"
    assert [s["title"] for s in goal["steps"]] == ["Сдать отчёт"]
    assert client.post(path + "/steps", headers=auth, json={"title": "Защитить"}).status_code == 201
    for collection in ("tasks", "habits"):
        response = client.post(f"/api/v1/{collection}", headers=auth, json={"title": "Отчёт", "goal_id": goal["id"]})
        assert response.status_code == 201
        assert response.json()["goal_id"] == goal["id"]
    client.delete(path, headers=auth)
    assert client.get("/api/v1/tasks", headers=auth).json()[0]["goal_id"] is None
    assert client.get("/api/v1/habits", headers=auth).json()[0]["goal_id"] is None


def test_focus_session_retry_and_ownership(client, auth):
    task = client.post("/api/v1/tasks", headers=auth, json={"title": "Фокус"}).json()
    session = {"minutes": 25, "session_key": str(uuid4()), "task_id": task["id"]}
    for _ in range(2):
        assert client.post("/api/v1/focus-sessions", json=session, headers=auth).status_code == 200
    assert len(client.get("/api/v1/focus-sessions", headers=auth).json()) == 1
    assert client.get("/api/v1/account/export", headers=auth).json()["focus_sessions"][0]["minutes"] == 25
    other = client.post("/api/v1/auth/register", json={
        "name": "Other", "email": "other@example.com", "password": "other-pass-2026",
    }).json()
    headers = {"Authorization": f"Bearer {other['access_token']}"}
    assert client.get("/api/v1/focus-sessions", headers=headers).json() == []
    assert client.post("/api/v1/focus-sessions", json=session, headers=headers).status_code == 404
    goal = client.post("/api/v1/goals", headers=auth, json={"title": "Личная цель"}).json()
    for collection in ("tasks", "habits"):
        assert client.post(f"/api/v1/{collection}", headers=headers,
                           json={"title": "Тест", "goal_id": goal["id"]}).status_code == 404
