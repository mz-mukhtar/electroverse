"""Projects: who may touch them, saving, versions and branches, and the database upgrade."""

import sqlite3

import pytest
from fastapi.testclient import TestClient

from api import accounts, db, projects
from api.main import app

PASSWORD = "correct horse"


@pytest.fixture(autouse=True)
def fresh(monkeypatch, tmp_path):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.setattr(accounts, "_limits", accounts.new_limits())
    return tmp_path


def student(email="abebe@example.com") -> TestClient:
    client = TestClient(app)
    response = client.post("/api/account/signup", json={"name": "A", "email": email, "password": PASSWORD})
    assert response.status_code == 201, response.text
    return client


DOCS = {"aim": "", "parts": None, "steps": "", "theory": "", "observations": ""}


def board(ohms=1000, **changes):
    """Unfinished on purpose: a loose end, no ground and a sweep with no source."""
    return {
        "parts": [
            {"part": {"id": "R1", "type": "resistor", "value": ohms}, "x": 40, "y": 60.5, "rotate": 90},
            {"part": {"id": "VST1", "type": "step", "value": 5}, "x": -20, "y": 0, "rotate": 0},
        ],
        "wires": [{"from": {"part": "R1", "terminal": "a"}, "to": {"part": "VST1", "terminal": "+"}}],
        "analysis": {"type": "ac", "source": "", "start": 10, "stop": 1000000, "points": 501, "scale": "log"},
        "docs": {**DOCS, "aim": "Measure $V_{out}$ — የሙከራ", "observations": "<b>raw</b>"},
        **changes,
    }


def create(client, name="Divider", content=None):
    response = client.post("/api/projects", json={"name": name, "board": content or board()})
    assert response.status_code == 201, response.text
    return response.json()


def save(client, project, content, revision=None):
    branch = project["branch"]
    return client.put(f"/api/projects/{project['id']}/branches/{branch['id']}",
                      json={"revision": revision or branch["revision"], "board": content})


def reopen(client, project, branch=None):
    query = f"?branch={branch}" if branch else ""
    return client.get(f"/api/projects/{project['id']}{query}").json()


def version(client, project, name, note=""):
    response = client.post(f"/api/projects/{project['id']}/versions", json={
        "branch": project["branch"]["id"], "revision": project["branch"]["revision"], "name": name, "note": note})
    assert response.status_code == 201, response.text
    return response.json()


def restore(client, project, version_id):
    return client.post(f"/api/projects/{project['id']}/versions/{version_id}/restore",
                       json={"branch": project["branch"]["id"], "revision": project["branch"]["revision"]})


def test_a_board_saved_and_reopened_is_unchanged():
    client = student()
    made = create(client)
    assert made["branch"]["board"] == board()
    assert reopen(client, made)["branch"]["board"] == board()
    # Settings that the part models would fill in are not added.
    assert reopen(client, made)["branch"]["board"]["parts"][1]["part"] == {"id": "VST1", "type": "step", "value": 5}
    changed = board(4700, analysis={"type": "tran", "stop": 5, "step": 0.000001})
    assert save(client, made, changed).json() == {"revision": 2}
    assert reopen(client, made)["branch"]["board"] == changed
    assert [p["name"] for p in client.get("/api/projects").json()["projects"]] == ["Divider"]


def test_a_new_project_is_empty():
    client = student()
    made = client.post("/api/projects", json={"name": "Empty"}).json()
    assert made["branch"]["board"] == {"parts": [], "wires": [], "analysis": {"type": "op"}, "docs": DOCS}
    assert [b["name"] for b in made["branches"]] == ["main"]
    assert made["versions"] == []


@pytest.mark.parametrize("content, words", [
    (board(ohms=0), "greater than or equal"),
    (board(parts=[{"part": {"id": "R1", "type": "wire"}, "x": 0, "y": 0, "rotate": 0}]), "does not match"),
    (board(wires=[{"from": {"part": "R9", "terminal": "a"}, "to": {"part": "R1", "terminal": "a"}}]), "unknown part"),
    (board(wires=[{"from": {"part": "R1", "terminal": "b"}, "to": {"part": "R1", "terminal": "k"}}]), "no terminal"),
    (board(docs={**DOCS, "theory": "x" * 5001}), "at most 5000"),
    ({**board(), "nodes": []}, "Extra inputs"),
])
def test_what_is_saved_is_checked(content, words):
    client = student()
    made = create(client)
    response = save(client, made, content)
    assert response.status_code == 422, response.text
    assert words in str(response.json()["detail"])
    assert reopen(client, made)["branch"]["board"] == board()


def test_documentation_fields_hold_5000_characters():
    client = student()
    create(client, content=board(docs={**DOCS, "aim": "x" * 5000}))


def test_the_request_size_limit_still_holds():
    client = student()
    big = board(docs={key: "ሀ" * 5000 for key in DOCS})
    response = client.post("/api/projects", json={"name": "Big", "board": big})
    assert response.status_code == 413


ROUTES = [
    ("get", "", None),
    ("patch", "", {"name": "Mine now"}),
    ("delete", "", None),
    ("put", "/branches/{branch}", {"revision": 1, "board": board(1)}),
    ("post", "/versions", {"branch": "{branch}", "revision": 1, "name": "x"}),
    ("get", "/versions/{version}", None),
    ("post", "/versions/{version}/restore", {"branch": "{branch}", "revision": 1}),
    ("post", "/branches", {"name": "x", "version": "{version}"}),
]


def call(client, route, ids, headers=None):
    method, path, body = route
    if body:
        body = {k: int(v.format(**ids)) if isinstance(v, str) and v.startswith("{") else v for k, v in body.items()}
    return client.request(method.upper(), f"/api/projects/{ids['project']}" + path.format(**ids), json=body,
                          headers=headers or {})


def project_with_a_version():
    owner = student()
    made = version(owner, create(owner), "First")
    ids = {"project": made["id"], "branch": made["branch"]["id"], "version": made["versions"][0]["id"]}
    return owner, made, ids


@pytest.mark.parametrize("route", ROUTES, ids=lambda r: f"{r[0]} {r[1]}")
def test_another_student_gets_404(route):
    owner, made, ids = project_with_a_version()
    other = student("other@example.com")
    assert call(other, route, ids).status_code == 404
    assert reopen(owner, made) == made
    assert other.get("/api/projects").json() == {"projects": []}


@pytest.mark.parametrize("route", ROUTES, ids=lambda r: f"{r[0]} {r[1]}")
def test_signed_out_gets_401(route):
    owner, made, ids = project_with_a_version()
    assert call(TestClient(app), route, ids).status_code == 401
    assert reopen(owner, made) == made


def test_signed_out_cannot_list_or_create():
    assert TestClient(app).get("/api/projects").status_code == 401
    assert TestClient(app).post("/api/projects", json={"name": "x"}).status_code == 401
    assert TestClient(app).post("/api/projects", json={}).status_code == 401


@pytest.mark.parametrize("route", ROUTES, ids=lambda r: f"{r[0]} {r[1]}")
def test_another_origin_is_refused(route):
    owner, made, ids = project_with_a_version()
    assert call(owner, route, ids, {"Origin": "http://evil.example"}).status_code == 403
    assert reopen(owner, made) == made


def test_a_branch_or_version_of_another_project_is_not_found():
    client = student()
    one = version(client, create(client, "One"), "v")
    two = create(client, "Two")
    assert client.get(f"/api/projects/{two['id']}/versions/{one['versions'][0]['id']}").status_code == 404
    assert client.get(f"/api/projects/{two['id']}?branch={one['branch']['id']}").status_code == 404
    assert save(client, {**two, "branch": one["branch"]}, board(1)).status_code == 404
    assert client.get("/api/projects/999999999999999999999").status_code == 422


def test_an_old_revision_is_refused():
    client = student()
    first_tab = create(client)
    second_tab = reopen(client, first_tab)
    assert save(client, first_tab, board(2000)).status_code == 200
    response = save(client, second_tab, board(3000))
    assert response.status_code == 409
    assert "another tab" in response.json()["detail"]
    assert reopen(client, first_tab)["branch"]["board"] == board(2000)
    # Versions and restores are refused the same way.
    stale = {"branch": second_tab["branch"]["id"], "revision": second_tab["branch"]["revision"], "name": "x"}
    assert client.post(f"/api/projects/{first_tab['id']}/versions", json=stale).status_code == 409
    # The same save again, as after a lost reply, is not a conflict.
    assert save(client, first_tab, board(2000)).json() == {"revision": 2}


def test_versions_and_restore():
    client = student()
    made = version(client, create(client), "As built", "  1 kΩ  ")
    first = made["versions"][0]
    assert (first["name"], first["note"]) == ("As built", "1 kΩ")

    save(client, made, board(2000))
    made = version(client, reopen(client, made), "Bigger")
    save(client, made, board(3000))  # no version holds this one
    made = restore(client, reopen(client, made), first["id"]).json()
    assert made["branch"]["board"] == board(1000)
    assert [v["name"] for v in made["versions"]] == ["Before restoring As built", "Bigger", "As built"]
    kept = client.get(f"/api/projects/{made['id']}/versions/{made['versions'][0]['id']}").json()
    assert kept["board"] == board(3000)

    # Restoring over work that a version already holds adds none.
    again = restore(client, made, made["versions"][1]["id"]).json()
    assert len(again["versions"]) == 3
    assert again["branch"]["board"] == board(2000)
    # Versions are never edited.
    assert client.get(f"/api/projects/{made['id']}/versions/{first['id']}").json()["board"] == board(1000)


def test_branches_have_their_own_drafts():
    client = student()
    made = version(client, create(client), "Start")
    save(client, made, board(2000))
    response = client.post(f"/api/projects/{made['id']}/branches",
                           json={"name": "other idea", "version": made["versions"][0]["id"]})
    assert response.status_code == 201, response.text
    other = response.json()
    assert other["branch"]["board"] == board(1000)
    assert [b["name"] for b in other["branches"]] == ["main", "other idea"]
    assert reopen(client, made)["branch"]["name"] == "other idea"  # it opens where it was left
    save(client, other, board(9000))

    back = client.patch(f"/api/projects/{made['id']}", json={"branch": made["branch"]["id"]}).json()
    assert back["branch"]["board"] == board(2000)
    assert reopen(client, made, other["branch"]["id"])["branch"]["board"] == board(9000)
    taken = client.post(f"/api/projects/{made['id']}/branches",
                        json={"name": "main", "version": made["versions"][0]["id"]})
    assert taken.status_code == 400


def test_rename_and_delete():
    client = student()
    made = version(client, create(client), "v")
    assert client.patch(f"/api/projects/{made['id']}", json={"name": " New  name "}).json()["name"] == "New name"
    assert client.patch(f"/api/projects/{made['id']}", json={"name": " "}).status_code == 422
    assert client.delete(f"/api/projects/{made['id']}").json() == {"deleted": True}
    assert client.get(f"/api/projects/{made['id']}").status_code == 404
    with db.connect() as connection:
        for table in ("projects", "branches", "versions"):
            assert connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0] == 0


def test_limits(monkeypatch):
    assert (projects.MAX_PROJECTS, projects.MAX_VERSIONS, projects.MAX_FIELD) == (100, 200, 5000)
    monkeypatch.setattr(projects, "MAX_PROJECTS", 2)
    monkeypatch.setattr(projects, "MAX_VERSIONS", 2)
    monkeypatch.setattr(projects, "MAX_BRANCHES", 2)
    client = student()
    made = version(client, version(client, create(client), "1"), "2")
    create(client, "Second")
    assert client.post("/api/projects", json={"name": "Third"}).status_code == 400

    full = client.post(f"/api/projects/{made['id']}/versions", json={
        "branch": made["branch"]["id"], "revision": 1, "name": "3"})
    assert full.status_code == 400
    # A restore that would need a third version changes nothing.
    save(client, made, board(5))
    now = reopen(client, made)
    assert restore(client, now, made["versions"][0]["id"]).status_code == 400
    assert reopen(client, made)["branch"]["board"] == board(5)

    branches = f"/api/projects/{made['id']}/branches"
    assert client.post(branches, json={"name": "b", "version": made["versions"][0]["id"]}).status_code == 201
    assert client.post(branches, json={"name": "c", "version": made["versions"][0]["id"]}).status_code == 400


# The tables as Phase 1 made them, with user_version left at 0.
PHASE_1 = """
CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
                    password_hash TEXT, created_at INTEGER NOT NULL);
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY,
                       user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
"""


def test_a_phase_1_database_is_upgraded_and_keeps_its_accounts(fresh):
    old = sqlite3.connect(db.path())
    old.executescript(PHASE_1)
    old.execute("INSERT INTO users (name, email, password_hash, created_at) VALUES ('Old', 'old@example.com', ?, 1)",
                (accounts.hash_password(PASSWORD),))
    old.execute("INSERT INTO sessions VALUES (?, 1, ?)", (accounts.digest("old-token"), 2**40))
    old.commit()
    old.close()

    client = TestClient(app, cookies={"session": "old-token"})
    assert client.get("/api/account/me").json()["user"]["email"] == "old@example.com"
    assert client.post("/api/projects", json={"name": "After the upgrade"}).status_code == 201
    signed_in = TestClient(app).post("/api/account/signin", json={"email": "old@example.com", "password": PASSWORD})
    assert signed_in.status_code == 200
    with db.connect() as connection:
        assert db.version(connection) == len(db.MIGRATIONS)
        assert connection.execute("PRAGMA journal_mode").fetchone()[0] == "wal"
        assert connection.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 1
