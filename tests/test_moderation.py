"""Reports, and what admins see and do."""

import json

import pytest

from api import db, moderation, roles
from api.main import app
from people import Group, board, fresh_limits, ok, part, student


@pytest.fixture(autouse=True)
def fresh(monkeypatch, tmp_path):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    fresh_limits(monkeypatch)
    return tmp_path


@pytest.fixture
def group():
    """With an admin who is no member, a published project and a message by Sara, both reported."""
    group = Group()
    group.admin = student("Admin")
    roles.set_role("admin@example.com", "admin", True)
    ok(group.owner.put(f"{group.url}/publication", json={"version": group.version}))
    group.message = say(group, group.editor, "Something rude")
    ok(report(group, group.stranger))
    ok(report_message(group, group.viewer))
    return group


def say(group, who, text):
    return ok(who.post(f"{group.url}/chat", json={"text": text}))["id"]


def report(group, who, reason="Not nice"):
    return who.post(f"/api/public/{group.id}/report", json={"reason": reason})


def report_message(group, who, message=None, reason="Rude"):
    return who.post(f"{group.url}/chat/{message or group.message}/report", json={"reason": reason})


def overview(group):
    return ok(group.admin.get("/api/admin"))


def do(group, action, kind="projects", item=None):
    return group.admin.post(f"/api/admin/{kind}/{item or (group.id if kind == 'projects' else group.message)}", json={"action": action})


ROUTES = [
    ("GET", "/api/admin", None),
    ("GET", "/api/admin/projects/{project_id}", None),
    ("POST", "/api/admin/projects/{project_id}", {"action": "hide"}),
    ("POST", "/api/admin/messages/{message_id}", {"action": "hide"}),
]


def test_the_table_has_every_route():
    there = {(method.upper(), path) for path, methods in app.openapi()["paths"].items() if path.startswith("/api/admin") for method in methods}
    assert there == {(method, path) for method, path, _ in ROUTES}


@pytest.mark.parametrize("route", ROUTES, ids=lambda r: f"{r[0]} {r[1]}")
def test_only_an_admin_gets_in_and_others_see_nothing_there(group, route):
    method, path, body = route
    path = path.format(project_id=group.id, message_id=group.message)
    roles.set_role("other@example.com", "instructor", True)
    before = overview(group)
    for who in ("owner", "editor", "viewer", "stranger", "nobody"):
        client = getattr(group, who)
        for sent in (body, {"action": 7}, {}):
            response = client.request(method, path, json=sent)
            assert (response.status_code, response.json()) == (404, {"detail": "Not Found"}), who
    assert overview(group) == before
    assert group.admin.request(method, path, json=body).status_code == 200
    # Taken away, the role ends at once.
    roles.set_role("admin@example.com", "admin", False)
    assert group.admin.request(method, path, json=body).status_code == 404


def test_a_report_is_made_once_with_a_reason(group):
    for again in (report(group, group.stranger), report_message(group, group.viewer)):
        assert again.status_code == 400 and "already reported" in again.json()["detail"]
    ok(report(group, group.viewer))
    for reason in ("", "   ", "x" * 301):
        assert report(group, group.editor, reason).status_code == 422
    assert report(group, group.owner).status_code == 400
    assert report_message(group, group.editor).status_code == 400
    assert report_message(group, group.stranger).status_code == 404
    assert report_message(group, group.owner, 9999).status_code == 404
    evil = {"Origin": "http://evil.example"}
    assert group.editor.post(f"/api/public/{group.id}/report", json={"reason": "x"}, headers=evil).status_code == 403
    assert group.admin.post(f"/api/admin/projects/{group.id}", json={"action": "hide"}, headers=evil).status_code == 403
    assert [len(item["reports"]) for item in overview(group)["reports"]] == [2, 1]


def test_reports_are_rate_limited(group, monkeypatch):
    limit = moderation.new_limit()
    monkeypatch.setattr(moderation, "_limit", limit)
    limit.calls = 2
    messages = [say(group, group.owner, str(n)) for n in range(3)]
    ok(report_message(group, group.viewer, messages[0]))
    ok(report_message(group, group.viewer, messages[1]))
    assert report_message(group, group.viewer, messages[2]).status_code == 429
    ok(report_message(group, group.editor, messages[2]))


def test_an_admin_sees_the_item_and_no_more_of_the_project(group):
    before = [say(group, group.owner, f"before {n}") for n in range(5)]
    said = say(group, group.editor, "the one")
    for n in range(5):
        say(group, group.owner, f"after {n}")
    group.save(board([part("SECRET1")], aim="Secret draft"))
    ok(report_message(group, group.viewer, said))
    seen = overview(group)
    project, first, message = seen["reports"]
    assert (project["kind"], project["id"], project["title"], project["public"], project["hidden"]) == ("project", group.id, "Bridge", True, False)
    assert [(r["by"], r["reason"]) for r in project["reports"]] == [("Other", "Not nice")]
    assert [m["text"] for m in message["around"]] == ["before 2", "before 3", "before 4", "the one", "after 0", "after 1", "after 2"]
    text = json.dumps(seen)
    for secret in ("@", "after 3", "after 4", "SECRET", "Secret"):
        assert secret not in text, secret
    shown = ok(group.admin.get(f"/api/admin/projects/{group.id}"))
    assert shown["board"]["parts"][0]["part"]["id"] == "R1" and "SECRET" not in json.dumps(shown)
    # The project's own routes stay closed to an admin.
    for path in ("", "/chat", "/members", f"/versions/{group.version}"):
        assert group.admin.get(group.url + path).status_code == 404
    # Nor is anything reachable that nobody has reported.
    ok(group.stranger.post(f"/api/public/{group.id}/copy"))
    for number in range(1, 12):
        if number != group.id:
            assert group.admin.get(f"/api/admin/projects/{number}").status_code == 404
            assert do(group, "hide", "projects", number).status_code == 404
    assert do(group, "hide", "messages", before[0]).status_code == 404
    # Unpublished, it is private again.
    ok(group.owner.delete(f"{group.url}/publication"))
    assert group.admin.get(f"/api/admin/projects/{group.id}").status_code == 404
    assert overview(group)["reports"][0]["public"] is False


def test_a_hidden_project_is_gone_for_all_but_its_owner(group):
    copied = ok(group.stranger.post(f"/api/public/{group.id}/copy"))["id"]
    ok(do(group, "hide"))
    assert ok(group.nobody.get("/api/public")) == {"projects": [], "total": 0, "pages": 1}

    def gone():
        for who in ("editor", "viewer", "stranger", "admin", "nobody"):
            assert getattr(group, who).get(f"/api/public/{group.id}").status_code == 404, who
        assert group.stranger.post(f"/api/public/{group.id}/copy").status_code == 404
        assert report(group, group.editor).status_code == 404
        own = ok(group.owner.get(f"/api/public/{group.id}"))
        assert own["hidden"] and own["yours"]
        assert group.read()["hidden"] is True
        assert ok(group.nobody.get("/api/public"))["total"] == 0
    gone()
    # Publishing again does not undo it.
    ok(group.owner.delete(f"{group.url}/publication"))
    ok(group.owner.put(f"{group.url}/publication", json={"version": group.version}))
    gone()
    # The copy stays, and everyone goes on working in the project itself.
    assert ok(group.stranger.get(f"/api/projects/{copied}"))["hidden"] is False
    ok(group.editor.get(group.url))
    ok(do(group, "unhide"))
    assert ok(group.nobody.get(f"/api/public/{group.id}"))["hidden"] is False
    assert ok(group.nobody.get("/api/public"))["total"] == 1


def test_a_hidden_message_does_not_leave_the_server(group):
    ok(do(group, "hide", "messages"))
    for who in (group.owner, group.editor, group.viewer):
        response = who.get(f"{group.url}/chat")
        [message] = response.json()["messages"]
        assert (message["text"], message["hidden"], message["by"]) == ("", True, "Sara")
        assert "rude" not in response.text
    assert report_message(group, group.owner).status_code == 400
    assert overview(group)["hidden"][0]["title"] == "Message by Sara: Something rude"
    ok(do(group, "unhide", "messages"))
    assert ok(group.viewer.get(f"{group.url}/chat"))["messages"][0]["text"] == "Something rude"
    # Its author can still delete it, with the reports on it. What was done stays on record.
    ok(group.editor.delete(f"{group.url}/chat/{group.message}"))
    seen = overview(group)
    assert [item["kind"] for item in seen["reports"]] == ["project"]
    assert [entry["action"] for entry in seen["log"]] == ["unhide", "hide"]


def test_what_was_done_is_recorded(group):
    ok(do(group, "dismiss"))
    seen = overview(group)
    assert [item["kind"] for item in seen["reports"]] == ["message"]
    assert ok(group.nobody.get(f"/api/public/{group.id}"))  # dismissed: still there
    ok(do(group, "hide", "messages"))
    ok(do(group, "hide", "messages"))  # nothing more to do, and nothing more to write down
    ok(do(group, "dismiss"))
    log = overview(group)["log"]
    assert [(e["admin"], e["action"], e["kind"], e["item"], e["title"]) for e in log] == [
        ("Admin", "hide", "message", group.message, "Message by Sara"), ("Admin", "dismiss", "project", group.id, "Bridge")]
    assert all(e["at"] > 1_700_000_000 for e in log)
    assert do(group, "delete").status_code == 422
    # Someone else's report opens it again.
    ok(report(group, group.viewer))
    assert [len(item["reports"]) for item in overview(group)["reports"]] == [1]
    # The record outlives the project.
    ok(group.owner.delete(group.url))
    seen = overview(group)
    assert (seen["reports"], seen["hidden"], len(seen["log"])) == ([], [], 2)
    with db.connect() as connection:
        assert connection.execute("SELECT admin_id FROM moderation").fetchone()[0] > 0
