from uuid import uuid4

BASE = "/api/v1"


def test_sparse_health_is_account_scoped(client, auth):
    path = BASE + "/manual-health"
    assert client.get(path, headers=auth).json() is None
    assert client.put(path, headers=auth, json={"axis": "Сон", "score": 8}).json()["v"] == {"Сон": 8}
    assert client.put(path, headers=auth, json={"axis": "Сон", "score": 11}).status_code == 422
    login = client.post(BASE + "/auth/login", json={"email": "test@example.com", "password": "secure-pass-2026"})
    fresh = {"Authorization": "Bearer " + login.json()["access_token"]}
    assert client.get(path, headers=fresh).json()["v"] == {"Сон": 8}
    other = client.post(BASE + "/auth/register", json={"email": "other@example.com", "password": "secure-pass-2026", "name": "Other"})
    headers = {"Authorization": "Bearer " + other.json()["access_token"]}
    assert client.get(path, headers=headers).json() is None
    client.put(path, headers=headers, json={"axis": "Сон", "score": 2})
    assert client.get(path, headers=fresh).json()["v"] == {"Сон": 8}


def test_balance_history_handles_full_and_partial_rows(client, auth):
    path = BASE + "/balance"
    axes = "health career finance relationships growth recreation environment contribution".split()
    assert client.post(path, headers=auth, json={}).status_code == 422
    for scores in [dict.fromkeys(axes, 7), {"career": 8}, {"career": 8, "health": 4}]:
        assert client.post(path, headers=auth, json=scores).status_code == 201
    rows = client.get(path, headers=auth).json()
    assert [(sum(r[k] is not None for k in axes), r["average"]) for r in rows] == [(2, 6), (1, 8), (8, 7)]
    assert client.get(BASE + "/analytics", headers=auth).json()["balance_score"] == 6
    assert client.post(BASE + "/recommendations/generate", headers=auth).status_code == 200


def test_focus_and_task_move_history(client, auth):
    task = client.post(BASE + "/tasks", headers=auth, json={"title": "test", "estimate_minutes": 45, "due_at": "2026-12-10T09:00Z"}).json()
    path = BASE + f"/tasks/{task['id']}"
    for day in [11, 12, 12]:
        assert client.patch(path, headers=auth, json={"due_at": f"2026-12-{day}T09:00Z"}).status_code == 200
    assert client.patch(path, headers=auth, json={"title": "new", "status": "done"}).status_code == 200
    moves = client.get(BASE + "/tasks/reschedules", headers=auth).json()
    assert [(m["old_due_at"][8:10], m["new_due_at"][8:10]) for m in moves] == [("11", "12"), ("10", "11")]
    assert all(m["changed_at"] for m in moves)
    assert client.get(BASE + "/analytics", headers=auth).json()["focus_minutes"] == 0
    session = {"minutes": 2, "session_key": str(uuid4())}
    for _ in range(2):
        assert client.post(BASE + "/focus-sessions", headers=auth, json=session).status_code == 200
    assert client.get(BASE + "/analytics", headers=auth).json()["focus_minutes"] == 2


def test_calendar_exception_moves_once_and_series_edit_resets_times(client, auth):
    path = BASE + "/events"
    event = client.post(path, headers=auth, json={"title": "series", "start_at": "2026-12-10T09:00Z", "end_at": "2026-12-10T10:00Z",
                                                "recurrence_rule": "FREQ=DAILY;COUNT=3"}).json()
    series = path + "/" + str(event["id"])
    def window(start, end):
        return client.get(path, headers=auth, params={"start": start, "end": end}).json()
    old = window("2026-12-01", "2027-01-01")
    assert len(old) == 3
    patch = {"original_start": old[1]["start_at"], "start_at": "2026-12-11T13:00Z", "end_at": "2026-12-11T14:00Z"}
    for _ in range(2):
        assert client.put(series + "/occurrence", headers=auth, json=patch).status_code == 204
    for start, end in [("2026-12-01", "2027-01-01"), ("2026-12-07", "2026-12-14")]:
        rows = window(start, end)
        assert [r["start_at"][11:16] for r in rows] == ["09:00", "13:00", "09:00"]
        assert [r["occurrence_id"] for r in rows] == [r["occurrence_id"] for r in old]
    assert len(window("2026-12-11", "2026-12-12")) == 1
    assert client.put(series + "/occurrence", headers=auth, json={**patch, "start_at": "2027-01-02T13:00Z", "end_at": "2027-01-02T14:00Z"}).status_code == 204
    assert window("2026-12-11", "2026-12-12") == []
    assert len(window("2027-01-02", "2027-01-03")) == 1
    assert client.patch(series, headers=auth, json={"start_at": "2026-12-10T08:00Z", "end_at": "2026-12-10T09:00Z"}).status_code == 200
    assert [r["start_at"][11:16] for r in window("2026-12-01", "2027-02-01")] == ["08:00"] * 3
