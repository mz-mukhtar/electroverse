"""Shared projects: who may do what, invite links, roles, branches of one's own and comments."""

import sqlite3
import time

import pytest

from api import comments, db, members, projects
from people import (DOCS, Group, add_member, board, fresh_limits, join, link, new_project, ok, part, student)


@pytest.fixture(autouse=True)
def fresh(monkeypatch, tmp_path):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    fresh_limits(monkeypatch)
    return tmp_path


@pytest.fixture
def group():
    return Group()


# Every route on a project, with what it answers to the owner, an editor and a viewer.
# A stranger always gets 404 and someone signed out 401.
ROUTES = [
    ("GET", "", None, (200, 200, 200)),
    ("GET", "?branch={branch}", None, (200, 200, 200)),
    ("PATCH", "", {"branch": "{branch}"}, (200, 200, 200)),
    ("PATCH", "", {"name": "New name"}, (200, 403, 403)),
    ("PATCH", "", {"name": "New name", "branch": "{branch}"}, (200, 403, 403)),
    ("DELETE", "", None, (200, 403, 403)),
    ("PUT", "/branches/{main}", {"revision": 1, "board": board([part("R1", value=2)])}, (200, 200, 403)),
    ("POST", "/versions", {"branch": "{main}", "revision": 1, "name": "x"}, (201, 201, 403)),
    ("GET", "/versions/{version}", None, (200, 200, 200)),
    ("POST", "/versions/{version}/restore", {"branch": "{main}", "revision": 1}, (200, 200, 403)),
    ("POST", "/branches", {"name": "x", "version": "{version}"}, (201, 201, 403)),
    ("GET", "/branches/{branch}/merge", None, (200, 403, 403)),
    ("POST", "/branches/{branch}/merge", {"main": 1, "branch": 1}, (200, 403, 403)),
    ("PUT", "/publication", {"version": "{version}"}, (200, 403, 403)),
    ("PUT", "/publication/rebuild", {"on": False}, (404, 403, 403)),  # nothing is public yet
    ("DELETE", "/publication", None, (200, 403, 403)),
    ("GET", "/members", None, (200, 200, 200)),
    ("POST", "/invites", {"role": "viewer"}, (201, 403, 403)),
    ("DELETE", "/invites/viewer", None, (200, 403, 403)),
    ("PATCH", "/members/{sara}", {"role": "viewer"}, (200, 403, 403)),
    ("DELETE", "/members/{dawit}", None, (200, 403, 200)),  # the viewer is Dawit, and leaves
    ("DELETE", "/members/{sara}", None, (200, 200, 403)),  # the editor is Sara, and leaves
    ("GET", "/versions/{version}/comments", None, (200, 200, 200)),
    ("POST", "/versions/{version}/comments", {"text": "Good"}, (201, 201, 201)),
    ("DELETE", "/versions/{version}/comments/{comment}", None, (200, 403, 403)),
    ("GET", "/chat", None, (200, 200, 200)),
    ("POST", "/chat", {"text": "Hello"}, (201, 201, 201)),
    ("PUT", "/chat/read", {"message": 1}, (200, 200, 200)),
    ("POST", "/chat/{message}/report", {"reason": "Rude"}, (400, 201, 201)),  # one's own cannot be reported
    ("DELETE", "/chat/{message}", None, (200, 403, 403)),  # the owner wrote it
]


def test_the_table_has_every_route():
    from api.main import app
    prefix = "/api/projects/{project_id}"
    there = {(method.upper(), path[len(prefix):]) for path, methods in app.openapi()["paths"].items()
             if path.startswith(prefix) for method in methods}
    names = {"{branch_id}": "{branch}", "{version_id}": "{version}", "{member_id}": "{sara}", "{role}": "viewer",
             "{comment_id}": "{comment}", "{message_id}": "{message}"}

    def plain(path):
        for a, b in names.items():
            path = path.replace(a, b)
        return path.replace("{main}", "{branch}").replace("{dawit}", "{sara}").split("?")[0]
    assert {(m, plain(p)) for m, p in there} == {(m, plain(p)) for m, p, _, _ in ROUTES}


@pytest.mark.parametrize("who", ["owner", "editor", "viewer", "stranger", "nobody"])
@pytest.mark.parametrize("route", ROUTES, ids=lambda r: f"{r[0]} {r[1]} {'+'.join(r[2] or [])}")
def test_who_may_do_what(group, route, who):
    method, path, body, answers = route
    comment = ok(group.owner.post(f"{group.url}/versions/{group.version}/comments", json={"text": "Mine"}))["comments"][0]["id"]
    message = ok(group.owner.post(f"{group.url}/chat", json={"text": "Mine"}))["id"]
    ids = {"main": group.main, "branch": group.branch, "version": group.version, "comment": comment, "message": message,
           "sara": group.ids["Sara"], "dawit": group.ids["Dawit"]}
    if body:
        body = {k: int(v.format(**ids)) if isinstance(v, str) and v.startswith("{") else v for k, v in body.items()}
    before = group.read()
    response = getattr(group, who).request(method, group.url + path.format(**ids), json=body)
    expected = {**dict(zip(("owner", "editor", "viewer"), answers)), "stranger": 404, "nobody": 401}[who]
    assert response.status_code == expected, response.text
    if expected >= 400:
        assert group.read() == before
    if expected == 403:
        assert "owner" in response.json()["detail"]  # says who can


def test_another_origin_is_refused(group):
    for client, method, path, body in [
        (group.owner, "POST", f"{group.url}/invites", {"role": "editor"}),
        (group.stranger, "POST", "/api/invites/look", {"token": "x"}),
        (group.stranger, "POST", "/api/invites/join", {"token": "x"}),
        (group.editor, "POST", f"{group.url}/versions/{group.version}/comments", {"text": "x"}),
        (group.owner, "GET", f"{group.url}/branches/{group.branch}/merge", None),
    ]:
        assert client.request(method, path, json=body, headers={"Origin": "http://evil.example"}).status_code == 403


def test_the_list_has_the_shared_projects_with_owner_and_role(group):
    [seen] = ok(group.editor.get("/api/projects"))["projects"]
    assert (seen["name"], seen["owner"], seen["role"]) == ("Bridge", "Abebe", "editor")
    [own] = ok(group.owner.get("/api/projects"))["projects"]
    assert own["role"] == "owner"
    # Someone else's projects do not count towards one's own hundred.
    new_project(group.editor, name="Sara's")
    assert [p["role"] for p in ok(group.editor.get("/api/projects"))["projects"]].count("owner") == 1


def test_each_person_has_a_branch_of_their_own(group):
    ok(group.editor.patch(group.url, json={"branch": group.branch}))
    assert group.read(group.editor)["branch"]["name"] == "idea"
    assert group.read(group.owner)["branch"]["name"] == "main"
    assert group.read(group.viewer)["branch"]["name"] == "main"
    ok(group.editor.post(f"{group.url}/branches", json={"name": "Sara's", "version": group.version}))
    assert group.read(group.editor)["branch"]["name"] == "Sara's"
    assert group.read(group.owner)["branch"]["name"] == "main"


def test_no_email_is_ever_shown_to_others(group):
    ok(group.editor.post(f"{group.url}/versions/{group.version}/comments", json={"text": "Good"}))
    token = link(group.owner, group.id)
    for response in [
        group.viewer.get(group.url), group.viewer.get(f"{group.url}/members"), group.viewer.get("/api/projects"),
        group.owner.get(f"{group.url}/members"), group.viewer.get(f"{group.url}/versions/{group.version}/comments"),
        group.stranger.post("/api/invites/look", json={"token": token}),
    ]:
        assert response.status_code == 200
        assert "@" not in response.text and "email" not in response.text


# ---- Invite links ----

def look(client, token):
    return client.post("/api/invites/look", json={"token": token})


def test_looking_at_a_link_does_not_join():
    owner, other = student("Abebe"), student("Sara")
    made = new_project(owner)
    token = link(owner, made["id"], "viewer")
    assert ok(look(other, token)) == {"project": "Bridge", "owner": "Abebe", "role": "viewer", "member": None}
    assert other.get(f"/api/projects/{made['id']}").status_code == 404
    assert ok(join(other, token)) == {"id": made["id"], "role": "viewer"}
    assert ok(other.get(f"/api/projects/{made['id']}"))["role"] == "viewer"
    # The link works for the next person too, and again for the same one.
    assert ok(look(other, token))["member"] == made["id"]
    assert ok(join(student("Dawit"), token))["role"] == "viewer"


def test_an_existing_member_keeps_their_role(group):
    assert ok(join(group.viewer, link(group.owner, group.id, "editor")))["role"] == "viewer"
    assert ok(join(group.editor, link(group.owner, group.id, "viewer")))["role"] == "editor"
    assert ok(join(group.owner, link(group.owner, group.id, "viewer")))["role"] == "owner"
    assert {m["name"]: m["role"] for m in group.people()} == {"Sara": "editor", "Dawit": "viewer"}


def refused(client, token):
    for response in (look(client, token), join(client, token)):
        assert response.status_code == 404
        assert response.json()["detail"] == members.LINK_OFF


def test_a_link_that_expired_was_switched_off_or_replaced_is_refused(group, monkeypatch):
    old = link(group.owner, group.id, "editor")
    viewers = link(group.owner, group.id, "viewer")
    new = link(group.owner, group.id, "editor")
    refused(group.stranger, old)
    ok(look(group.stranger, new))
    ok(group.owner.delete(f"{group.url}/invites/editor"))
    refused(group.stranger, new)
    ok(look(group.stranger, viewers))  # the other role's link is not touched
    now = time.time()
    monkeypatch.setattr(members.time, "time", lambda: now + 7 * 24 * 3600 - 60)
    ok(look(group.stranger, viewers))
    monkeypatch.setattr(members.time, "time", lambda: now + 7 * 24 * 3600 + 60)
    # The clock is shared with the sessions, which last longer.
    refused(group.stranger, viewers)
    assert ok(group.owner.get(f"{group.url}/members"))["invites"] == []
    refused(group.stranger, "never made")


def test_only_the_hash_of_a_link_is_stored(group, fresh):
    token = link(group.owner, group.id)
    assert len(token) >= 43
    with db.connect() as connection:
        assert token not in "\n".join(connection.iterdump())
    assert ok(group.owner.get(f"{group.url}/members"))["invites"][0].keys() == {"role", "expires_at"}
    assert ok(group.editor.get(f"{group.url}/members"))["invites"] == []


def test_attempts_at_links_are_limited(group):
    for _ in range(30):
        assert look(group.stranger, "guess").status_code == 404
    response = look(group.stranger, "guess")
    assert response.status_code == 429 and "Retry-After" in response.headers
    assert join(group.stranger, "guess").status_code == 429


def test_at_most_twenty_members(monkeypatch):
    assert members.MAX_MEMBERS == 20
    monkeypatch.setattr(members, "MAX_MEMBERS", 1)
    owner = student("Abebe")
    made = new_project(owner)
    token = link(owner, made["id"])
    ok(join(student("Sara"), token))
    response = join(student("Dawit"), token)
    assert response.status_code == 400 and "the most it can have" in response.json()["detail"]


# ---- Roles, leaving and removing ----

def test_roles_change_and_take_effect(group):
    ok(group.owner.patch(f"{group.url}/members/{group.ids['Dawit']}", json={"role": "editor"}))
    group.save(board(), client=group.viewer)
    ok(group.owner.patch(f"{group.url}/members/{group.ids['Sara']}", json={"role": "viewer"}))
    assert group.editor.put(f"{group.url}/branches/{group.main}", json={"revision": 9, "board": board()}).status_code == 403
    assert group.owner.patch(f"{group.url}/members/{group.ids['Sara']}", json={"role": "owner"}).status_code == 422
    assert group.owner.patch(f"{group.url}/members/999", json={"role": "viewer"}).status_code == 404


def test_a_removed_member_gets_404_at_once_and_their_branch_stays(group):
    token = link(group.owner, group.id)
    ok(group.editor.post(f"{group.url}/branches", json={"name": "Sara's", "version": group.version}))
    ok(group.owner.delete(f"{group.url}/members/{group.ids['Sara']}"))
    assert group.editor.get(group.url).status_code == 404
    assert ok(group.editor.get("/api/projects")) == {"projects": []}
    assert "Sara's" in [b["name"] for b in group.read()["branches"]]
    refused(group.editor, token)  # the old link does not let them back in


def test_leaving(group):
    token = link(group.owner, group.id)
    assert ok(group.viewer.delete(f"{group.url}/members/{group.ids['Dawit']}")) == {"left": True}
    assert group.viewer.get(group.url).status_code == 404
    ok(look(group.viewer, token))  # they left by themselves, so the links stay on
    owner_id = 1
    assert group.owner.delete(f"{group.url}/members/{owner_id}").status_code == 400


def test_deleting_a_project_leaves_nothing_behind(group):
    link(group.owner, group.id)
    ok(group.viewer.post(f"{group.url}/versions/{group.version}/comments", json={"text": "x"}))
    ok(group.owner.delete(group.url))
    with db.connect() as connection:
        for table in ("projects", "branches", "versions", "members", "invites", "comments"):
            assert connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0] == 0, table


# ---- Comments ----

def test_comments_and_who_saved_a_version(group):
    ok(group.editor.post(f"{group.url}/versions", json={"branch": group.main, "name": "Sara's"}))
    at = f"{group.url}/versions/{group.version}/comments"
    ok(group.viewer.post(at, json={"text": "  <b>Why</b> 1 kΩ?\nSecond line  "}))
    listed = ok(group.owner.post(at, json={"text": "It halves."}))["comments"]
    assert [(c["by"], c["text"], c["mine"]) for c in listed] == [
        ("Dawit", "<b>Why</b> 1 kΩ?\nSecond line", False), ("Abebe", "It halves.", True)]
    assert abs(listed[0]["created_at"] - time.time()) < 60
    assert [(v["name"], v["by"], v["comments"]) for v in group.read()["versions"]] == [("Sara's", "Sara", 0), ("First", "Abebe", 2)]


def test_a_comment_is_deleted_by_its_author_or_the_owner(group):
    at = f"{group.url}/versions/{group.version}/comments"
    first, second = [ok(group.viewer.post(at, json={"text": t}))["comments"][-1]["id"] for t in ("one", "two")]
    assert group.editor.delete(f"{at}/{first}").status_code == 403
    assert [c["text"] for c in ok(group.viewer.delete(f"{at}/{first}"))["comments"]] == ["two"]
    assert ok(group.owner.delete(f"{at}/{second}"))["comments"] == []
    assert group.owner.delete(f"{at}/{second}").status_code == 404


def test_limits_on_comments(group, monkeypatch):
    at = f"{group.url}/versions/{group.version}/comments"
    assert (comments.MAX_COMMENTS, comments.MAX_LENGTH) == (200, 2000)
    assert group.viewer.post(at, json={"text": " \n"}).status_code == 422
    assert group.viewer.post(at, json={"text": "x" * 2001}).status_code == 422
    ok(group.viewer.post(at, json={"text": "x" * 2000}))
    for _ in range(19):
        ok(group.viewer.post(at, json={"text": "x"}))
    assert group.viewer.post(at, json={"text": "x"}).status_code == 429
    monkeypatch.setattr(comments, "MAX_COMMENTS", 20)
    full = group.owner.post(at, json={"text": "x"})
    assert full.status_code == 400 and "the most it can hold" in full.json()["detail"]


# ---- Upgrading ----

def test_a_phase_3_database_keeps_everything(fresh, monkeypatch):
    # Made by the first three migrations, which are what the tag phase-3 has.
    monkeypatch.setattr(db, "MIGRATIONS", db.MIGRATIONS[:3])
    with db.connect() as old:
        assert db.version(old) == 3
        old.execute("INSERT INTO users (name, email, password_hash, created_at) VALUES ('Abebe', 'a@example.com', NULL, 1)")
        text = projects.stored(projects.Board.model_validate(board([part("R1")], aim="Kept")))
        old.execute("INSERT INTO projects (user_id, name, branch_id, created_at, updated_at) VALUES (1, 'Old', 2, 1, 1)")
        old.executemany("INSERT INTO branches (project_id, name, draft, revision) VALUES (1, ?, ?, 7)", [("main", text), ("side", text)])
        old.execute("INSERT INTO versions (project_id, branch_id, name, note, board, created_at) VALUES (1, 1, 'v', 'n', ?, 5)", (text,))
        old.execute("INSERT INTO attempts VALUES (1, 1, 'open', 'run', '')")
    before = sqlite3.connect(db.path())
    tables = {t: before.execute(f"SELECT * FROM {t}").fetchall() for t in ("users", "projects", "branches", "versions", "attempts")}
    before.close()

    monkeypatch.undo()
    monkeypatch.setenv("DATA_DIR", str(fresh))
    with db.connect() as new:
        assert db.version(new) == len(db.MIGRATIONS)
        for table, rows in tables.items():
            assert [tuple(r)[:len(rows[0])] for r in new.execute(f"SELECT * FROM {table}")] == rows
        user = new.execute("SELECT * FROM users").fetchone()
        seen = projects.view(new, projects.access(new, 1, user), 2)
    assert (seen["role"], seen["branch"]["name"], seen["branch"]["revision"]) == ("owner", "side", 7)
    assert seen["branch"]["board"]["docs"] == {**DOCS, "aim": "Kept"}
    assert seen["versions"] == [{"id": 1, "name": "v", "note": "n", "branch": 1, "created_at": 5, "by": "Abebe", "comments": 0}]
