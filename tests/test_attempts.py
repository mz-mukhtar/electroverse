"""The attempt log: nothing is kept unless the server and the student both say so."""

import pytest
from fastapi.testclient import TestClient

from api import accounts, attempts, db
from api.limits import RateLimit
from api.main import app

PASSWORD = "correct horse"


@pytest.fixture(autouse=True)
def fresh(monkeypatch, tmp_path):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.delenv("ENABLE_ATTEMPT_LOG", raising=False)
    monkeypatch.setattr(accounts, "_limits", accounts.new_limits())
    monkeypatch.setattr(attempts, "_limit", RateLimit(120, 60))


def student() -> TestClient:
    client = TestClient(app)
    client.post("/api/account/signup", json={"name": "A", "email": "a@example.com", "password": PASSWORD})
    return client


def switch(client, on: bool):
    assert client.put("/api/account/study", json={"record": on}).json() == {"record": on}


def send(client, **changes):
    return client.post("/api/attempts", json={"place": "lab1-1", "action": "run", "codes": ["floating"], **changes})


def kept():
    with db.connect() as connection:
        return [tuple(row) for row in connection.execute("SELECT * FROM attempts")]


def test_it_is_off_for_a_new_account():
    client = student()
    assert client.get("/api/account/study").json() == {"record": False}


@pytest.mark.parametrize("server, mine", [(False, False), (False, True), (True, False)])
def test_nothing_is_recorded_unless_both_are_on(monkeypatch, server, mine):
    client = student()
    switch(client, mine)
    if server:
        monkeypatch.setenv("ENABLE_ATTEMPT_LOG", "1")
    assert send(client).json() == {"recorded": False}
    assert kept() == []


@pytest.mark.parametrize("value", ["", "0", "true"])
def test_the_server_switch_is_only_1(monkeypatch, value):
    client = student()
    switch(client, True)
    monkeypatch.setenv("ENABLE_ATTEMPT_LOG", value)
    assert send(client).json() == {"recorded": False}
    assert client.get("/api/features").json()["attemptLog"] is False


def test_with_both_on_only_those_five_things_are_kept(monkeypatch):
    monkeypatch.setenv("ENABLE_ATTEMPT_LOG", "1")
    monkeypatch.setattr(attempts.time, "time", lambda: 1000)
    client = student()
    switch(client, True)
    assert client.get("/api/features").json()["attemptLog"] is True
    assert send(client).json() == {"recorded": True}
    assert send(client, place="project-7", action="check", codes=["no-ground", "unconnected"]).status_code == 200
    assert kept() == [(1, 1000, "lab1-1", "run", "floating"), (1, 1000, "project-7", "check", "no-ground,unconnected")]
    with db.connect() as connection:
        columns = [row["name"] for row in connection.execute("PRAGMA table_info(attempts)")]
    assert columns == ["user_id", "at", "place", "action", "codes"]

    switch(client, False)
    assert send(client).json() == {"recorded": False}
    assert len(kept()) == 2


@pytest.mark.parametrize("changes", [
    {"place": "my own words here"}, {"action": "save"}, {"codes": ["R1 is 1k"]}, {"circuit": {}}, {"note": "hello"},
])
def test_no_circuit_or_typed_text_can_be_sent(monkeypatch, changes):
    monkeypatch.setenv("ENABLE_ATTEMPT_LOG", "1")
    client = student()
    switch(client, True)
    assert send(client, **changes).status_code == 422
    assert kept() == []


def test_signed_out_or_from_another_site(monkeypatch):
    monkeypatch.setenv("ENABLE_ATTEMPT_LOG", "1")
    nobody = TestClient(app)
    assert send(nobody).status_code == 401
    assert nobody.put("/api/account/study", json={"record": True}).status_code == 401
    client = student()
    response = client.put("/api/account/study", json={"record": True}, headers={"Origin": "http://evil.example"})
    assert response.status_code == 403
    assert client.get("/api/account/study").json() == {"record": False}


def test_it_is_limited(monkeypatch):
    monkeypatch.setenv("ENABLE_ATTEMPT_LOG", "1")
    monkeypatch.setattr(attempts, "_limit", RateLimit(2, 60))
    client = student()
    switch(client, True)
    assert [send(client).status_code for _ in range(3)] == [200, 200, 429]
