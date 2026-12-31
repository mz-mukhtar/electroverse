"""The account roles: set from the command line and by nothing that comes over the web."""

import pytest

from api import db, roles
from api.main import app
from people import Group, board, fresh_limits, ok, part, student


@pytest.fixture(autouse=True)
def fresh(monkeypatch, tmp_path):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    fresh_limits(monkeypatch)


def held():
    with db.connect() as connection:
        return {row["email"]: (row["admin"], row["instructor"]) for row in connection.execute("SELECT * FROM users")}


def me(client):
    return ok(client.get("/api/account/me"))["user"]


def test_the_command_sets_and_takes_away_each_role(capsys):
    abebe = student("Abebe")
    student("Sara")
    assert me(abebe) == {"name": "Abebe", "email": "abebe@example.com"}
    roles.main([" Abebe@Example.com", "admin", "on"])
    assert capsys.readouterr().out == "abebe@example.com is now an admin.\n"
    assert me(abebe)["admin"] is True  # with the session they had
    roles.main(["abebe@example.com", "instructor", "on"])
    assert held() == {"abebe@example.com": (1, 1), "sara@example.com": (0, 0)}
    roles.main(["abebe@example.com", "admin", "off"])
    assert held()["abebe@example.com"] == (0, 1)
    assert me(abebe) == {"name": "Abebe", "email": "abebe@example.com", "instructor": True}


@pytest.mark.parametrize("arguments", [
    [], ["a@example.com"], ["a@example.com", "admin"], ["a@example.com", "owner", "on"], ["a@example.com", "admin", "yes"],
    ["nobody@example.com", "admin", "on"], ["a@example.com", "name = 'x' --", "on"]])
def test_the_command_refuses_anything_else(arguments):
    student("A")
    with pytest.raises(SystemExit) as error:
        roles.main(arguments)
    assert error.value.code  # words, which exit with 1
    assert held() == {"a@example.com": (0, 0)}


EXTRA = {"admin": True, "instructor": True, "role": "admin", "roles": ["admin", "instructor"], "is_admin": 1}


def test_sign_up_ignores_roles():
    from fastapi.testclient import TestClient
    client = TestClient(app)
    ok(client.post("/api/account/signup", json={"name": "A", "email": "a@example.com", "password": "correct horse", **EXTRA}))
    assert held() == {"a@example.com": (0, 0)}
    assert "admin" not in me(client)


# A body that each route with one accepts, so that the extra fields are looked at and not some other mistake.
BODIES = {
    "/api/account/signup": {"name": "B", "email": "b@example.com", "password": "correct horse"},
    "/api/account/signin": {"email": "abebe@example.com", "password": "correct horse"},
    "/api/account/password": {"current": "correct horse", "new": "correct horse 2"},
    "/api/account/study": {"record": True},
}


def test_no_request_body_sets_a_role():
    """Every route that takes anything, present and future: what is not known is ignored or refused, and never kept."""
    group = Group()
    before = held()
    tried = 0
    for path, methods in app.openapi()["paths"].items():
        for method, route in methods.items():
            if method not in ("post", "put", "patch", "delete"):
                continue
            tried += 1
            url = path
            for name in ("project_id", "branch_id", "version_id", "member_id", "comment_id", "message_id", "class_id", "assignment_id", "submission_id", "student_id"):
                url = url.replace("{%s}" % name, "1")
            url = url.replace("{role}", "viewer")
            known = BODIES.get(path, {})
            for client in (group.owner, group.editor):
                client.request(method.upper(), url, json={**known, **EXTRA})
                client.request(method.upper(), f"{url}?admin=1&instructor=1", json=EXTRA)
    assert tried > 20
    after = held()
    assert {email: after[email] for email in before} == before
    assert set(after.values()) == {(0, 0)}


def test_a_role_is_not_shown_to_others():
    group = Group()
    roles.main(["abebe@example.com", "admin", "on"])
    for client in (group.editor, group.viewer):
        assert "admin" not in client.get(group.url).text
