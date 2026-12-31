"""Public projects: what is shown to whom, the gallery, and copies."""

import shutil
import time

import pytest
from fastapi.testclient import TestClient

from api import db, projects, public
from api.main import app
from people import Group, board, fresh_limits, new_project, ok, part, student, wire


@pytest.fixture(autouse=True)
def fresh(monkeypatch, tmp_path):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    fresh_limits(monkeypatch)
    return tmp_path


@pytest.fixture
def group():
    return Group()


def publish(group, version=None):
    return ok(group.owner.put(f"{group.url}/publication", json={"version": version or group.version}))["publication"]


def save_version(group, name="Second", client=None):
    return ok((client or group.owner).post(f"{group.url}/versions", json={"branch": group.main, "name": name}))["versions"][0]["id"]


EVERYONE = ("owner", "editor", "viewer", "stranger", "nobody")

# Every public route, with what it answers to those five while the project is published.
ROUTES = [
    ("GET", "/api/public", (200, 200, 200, 200, 200)),
    ("GET", "/api/public/{id}", (200, 200, 200, 200, 200)),
    ("POST", "/api/public/{id}/copy", (201, 201, 201, 201, 401)),
    ("POST", "/api/public/{id}/report", (400, 201, 201, 201, 401)),
]


def test_the_table_has_every_route():
    there = {(method.upper(), path.replace("{project_id}", "{id}")) for path, methods in app.openapi()["paths"].items()
             if path.startswith("/api/public") for method in methods}
    assert there == {(method, path) for method, path, _ in ROUTES}


@pytest.mark.parametrize("route", ROUTES, ids=lambda r: f"{r[0]} {r[1]}")
def test_who_may_do_what(group, route):
    method, path, answers = route
    path = path.format(id=group.id)
    body = {"reason": "Rude"} if path.endswith("report") else None
    # Not published, it does not exist, not even for those in it. Signed out, a copy asks for an account first.
    if "{id}" in route[1]:
        for who in EVERYONE:
            expected = 401 if (who, method) == ("nobody", "POST") else 404
            assert getattr(group, who).request(method, path, json=body).status_code == expected, who
    publish(group)
    before = group.read()
    for who, expected in zip(EVERYONE, answers):
        assert getattr(group, who).request(method, path, json=body).status_code == expected, who
    assert group.read() == before


def test_every_number_but_the_published_one_is_404(group):
    other = new_project(group.stranger, name="Private")
    publish(group)
    for number in [*range(1, 30), 2**40]:
        expected = 200 if number == group.id else 404
        assert group.nobody.get(f"/api/public/{number}").status_code == expected
        assert group.stranger.post(f"/api/public/{number}/copy").status_code == (201 if number == group.id else 404)
    assert other["id"] != group.id
    # And publishing opens none of the project's own routes.
    for path in ("", "/members", "/chat", f"/versions/{group.version}", f"/versions/{group.version}/comments"):
        assert group.stranger.get(group.url + path).status_code == 404
        assert group.nobody.get(group.url + path).status_code == 401


def test_only_the_published_version_is_shown(group):
    group.save(board([part("R1", value=5)], aim="Published aim"))
    published = save_version(group, "The one")
    group.save(board([part("R1", value=7), part("SECRET1")], aim="Draft aim"))
    save_version(group, "Secret version")
    ok(group.editor.post(f"{group.url}/versions/{published}/comments", json={"text": "Secret comment"}))
    ok(group.editor.post(f"{group.url}/chat", json={"text": "Secret chat"}))
    publish(group, published)
    response = group.nobody.get(f"/api/public/{group.id}")
    seen = ok(response)
    assert seen.keys() == {"id", "title", "author", "published_at", "board", "based_on", "rebuild", "hidden", "yours"}
    assert (seen["title"], seen["author"], seen["based_on"], seen["yours"]) == ("Bridge", "Abebe", None, False)
    assert seen["board"] == board([part("R1", value=5)], aim="Published aim")
    assert abs(seen["published_at"] - time.time()) < 60
    for text in (response.text, group.nobody.get("/api/public").text):
        for secret in ("@", "email", "SECRET", "Secret", "secret", "Draft", "Sara", "Dawit", "idea", "The one", "First", "branch", "version", "member"):
            assert secret not in text, secret
    assert ok(group.owner.get(f"/api/public/{group.id}"))["yours"] is True


def test_publishing_again_updates_and_unpublishing_takes_away(group, monkeypatch):
    first = publish(group)
    assert first == {"version": group.version, "title": "Bridge", "published_at": first["published_at"], "rebuild": False}
    # Renaming, or saving, changes nothing for others until it is published again.
    ok(group.owner.patch(group.url, json={"name": "New name"}))
    group.save(board([part("R1", value=9)]))
    second = save_version(group)
    assert ok(group.nobody.get(f"/api/public/{group.id}"))["title"] == "Bridge"
    now = time.time()
    monkeypatch.setattr(public.time, "time", lambda: now + 100)
    assert publish(group, second)["published_at"] > first["published_at"]
    seen = ok(group.nobody.get(f"/api/public/{group.id}"))
    assert (seen["title"], seen["board"]["parts"][0]["part"]["value"]) == ("New name", 9)
    assert ok(group.nobody.get("/api/public"))["total"] == 1
    assert group.read(group.viewer)["publication"]["version"] == second  # its members can see that it is public
    assert ok(group.owner.delete(f"{group.url}/publication")) == {"publication": None}
    assert group.nobody.get(f"/api/public/{group.id}").status_code == 404
    assert ok(group.nobody.get("/api/public")) == {"projects": [], "total": 0, "pages": 1}
    ok(group.owner.delete(f"{group.url}/publication"))  # once more does no harm


def test_only_a_version_of_the_project_itself_can_be_published(group):
    other = new_project(group.owner, name="Other")
    theirs = ok(group.owner.post(f"/api/projects/{other['id']}/versions", json={"branch": other["branch"]["id"], "name": "x"}))["versions"][0]["id"]
    assert group.owner.put(f"{group.url}/publication", json={"version": theirs}).status_code == 404
    assert group.owner.put(f"{group.url}/publication", json={"version": 999}).status_code == 404
    assert group.nobody.get(f"/api/public/{group.id}").status_code == 404


def test_a_copy_is_private_and_keeps_its_credit(group):
    group.save(board([part("R1"), part("R2")], [wire("R1.a", "R2.b")], theory="Ohm"))
    publish(group, save_version(group))
    copied = ok(group.stranger.post(f"/api/public/{group.id}/copy"))["id"]
    seen = ok(group.stranger.get(f"/api/projects/{copied}"))
    assert (seen["name"], seen["owner"], seen["role"], seen["based_on"]) == ("Bridge", "Other", "owner", {"title": "Bridge", "author": "Abebe"})
    assert seen["branch"]["board"] == board([part("R1"), part("R2")], [wire("R1.a", "R2.b")], theory="Ohm")
    assert (seen["versions"], seen["members"], seen["publication"]) == ([], [], None)
    assert group.owner.get(f"/api/projects/{copied}").status_code == 404
    assert group.nobody.get(f"/api/public/{copied}").status_code == 404
    # The original goes; the copy and its credit stay.
    ok(group.owner.delete(group.url))
    assert ok(group.stranger.get(f"/api/projects/{copied}"))["based_on"] == {"title": "Bridge", "author": "Abebe"}
    [listed] = ok(group.stranger.get("/api/projects"))["projects"]
    assert (listed["based_on"], listed["public"]) == ({"title": "Bridge", "author": "Abebe"}, False)
    # Published in its turn, it says so to everyone.
    ok(group.stranger.patch(f"/api/projects/{copied}", json={"name": "Mine"}))
    version = ok(group.stranger.post(f"/api/projects/{copied}/versions", json={"branch": seen["branch"]["id"], "name": "x"}))["versions"][0]["id"]
    ok(group.stranger.put(f"/api/projects/{copied}/publication", json={"version": version}))
    shown = ok(group.nobody.get(f"/api/public/{copied}"))
    assert (shown["title"], shown["author"], shown["based_on"]) == ("Mine", "Other", {"title": "Bridge", "author": "Abebe"})


def test_a_copy_counts_towards_the_hundred(group, monkeypatch):
    publish(group)
    monkeypatch.setattr(projects, "MAX_PROJECTS", 1)
    new_project(group.stranger)
    response = group.stranger.post(f"/api/public/{group.id}/copy")
    assert response.status_code == 400 and "the most there can be" in response.json()["detail"]


def test_the_gallery_is_newest_first_searched_by_title_and_paged(group):
    owner = group.stranger
    made = new_project(owner, name="x")
    ok(owner.post(f"/api/projects/{made['id']}/versions", json={"branch": made["branch"]["id"], "name": "v"}))
    with db.connect() as connection:  # quicker than fifty requests
        [user, version] = connection.execute("SELECT user_id, id FROM versions WHERE project_id = ?", (made["id"],)).fetchone()
        for n in range(1, 51):
            project = connection.execute("INSERT INTO projects (user_id, name, created_at, updated_at) VALUES (?, 'p', 1, 1)", (user,)).lastrowid
            title = {7: "100% Filter", 8: "RC_filter", 9: "rc filter"}.get(n, f"Circuit {n}")
            connection.execute("INSERT INTO publications (project_id, version_id, title, published_at) VALUES (?, ?, ?, ?)", (project, version, title, 1000 + n))

    def ask(**query):
        return ok(group.nobody.get("/api/public", params=query))
    first = ask()
    assert (len(first["projects"]), first["total"], first["pages"]) == (24, 50, 3)
    titles = [p["title"] for page in (1, 2, 3) for p in ask(page=page)["projects"]]
    assert titles[:2] == ["Circuit 50", "Circuit 49"] and titles[-1] == "Circuit 1" and len(set(titles)) == 50
    assert first["projects"][0].keys() == {"id", "title", "author", "published_at"}
    assert ask(page=4)["projects"] == []
    assert [p["title"] for p in ask(search="  FILTER ")["projects"]] == ["rc filter", "RC_filter", "100% Filter"]
    # % and _ are only letters here.
    assert [p["title"] for p in ask(search="%")["projects"]] == ["100% Filter"]
    assert [p["title"] for p in ask(search="c_f")["projects"]] == ["RC_filter"]
    assert ask(search="\\")["total"] == 0
    assert ask(search="' OR 1=1 --")["total"] == 0
    assert group.nobody.get("/api/public?page=0").status_code == 422
    assert group.nobody.get("/api/public", params={"search": "x" * 81}).status_code == 422


def test_another_origin_is_refused(group):
    publish(group)
    evil = {"Origin": "http://evil.example"}
    assert group.stranger.post(f"/api/public/{group.id}/copy", headers=evil).status_code == 403
    assert group.owner.put(f"{group.url}/publication", json={"version": group.version}, headers=evil).status_code == 403
    assert group.owner.delete(f"{group.url}/publication", headers=evil).status_code == 403


def test_a_visitor_needs_no_session(group):
    publish(group)
    visitor = TestClient(app)
    assert ok(visitor.get(f"/api/public/{group.id}"))["title"] == "Bridge"
    assert not visitor.cookies


# ---- Rebuild this ----

SOUND = board([part("V1", "vsource", value=5), part("R1"), part("GND1", "ground")],
              [wire("V1.+", "R1.a"), wire("R1.b", "V1.-"), wire("V1.-", "GND1.gnd")])
needs_ngspice = pytest.mark.skipif(not shutil.which("ngspice"), reason="ngspice is not installed")


def with_board(group, content):
    group.save(content)
    return save_version(group)


@pytest.mark.parametrize("content, words", [
    (board([part("R1")]), "needs a ground"),
    (board([part("GND1", "ground"), part("GND2", "ground")]), "has one ground"),
    (board([*(part(f"R{n}") for n in range(30)), part("GND1", "ground")]), "at most 30 parts"),
    (board([part("R1"), part("GND1", "ground")]), "R1 is not fully connected"),
    (board([part("V1", "vsource", value=5), part("GND1", "ground")], [wire("V1.+", "GND1.gnd"), wire("V1.-", "GND1.gnd")],
           {"type": "tran", "stop": -1, "step": 1}), "has to run"),
])
def test_what_cannot_be_rebuilt(group, content, words):
    version = with_board(group, content)
    response = group.owner.put(f"{group.url}/publication", json={"version": version, "rebuild": True})
    assert response.status_code == 422 and words in response.json()["detail"], response.text
    assert group.read()["publication"] is None  # nothing was published
    publish(group, version)
    response = group.owner.put(f"{group.url}/publication/rebuild", json={"on": True})
    assert response.status_code == 422 and words in response.json()["detail"]
    assert group.read()["publication"]["rebuild"] is False


@pytest.mark.parametrize("error, status", [
    (public.SimulatorBusy("The simulator is busy."), 503), (public.SimulationTimeout("Too slow."), 504), (public.SimulationError("No answer."), 422)])
def test_a_circuit_that_does_not_simulate_cannot_be_rebuilt(group, monkeypatch, error, status):
    def fails(_):
        raise error
    monkeypatch.setattr(public, "run", fails)
    publish(group, with_board(group, SOUND))
    response = group.owner.put(f"{group.url}/publication/rebuild", json={"on": True})
    assert response.status_code == status and str(error) in response.json()["detail"]
    assert group.read()["publication"]["rebuild"] is False


@needs_ngspice
def test_switching_rebuild_on_and_off(group):
    first = publish(group, with_board(group, SOUND))
    ok(group.owner.patch(group.url, json={"name": "Renamed"}))
    before = group.read()
    assert ok(group.nobody.get(f"/api/public/{group.id}"))["rebuild"] is False
    # Neither the date nor the title moves with it.
    assert ok(group.owner.put(f"{group.url}/publication/rebuild", json={"on": True}))["publication"] == {**first, "rebuild": True}
    shown = ok(group.nobody.get(f"/api/public/{group.id}"))
    assert shown["rebuild"] is True and shown["board"] == SOUND
    after = group.read()
    assert (after["branch"], after["versions"]) == (before["branch"], before["versions"])
    # Published again, it is on only if it was asked for.
    assert ok(group.owner.put(f"{group.url}/publication", json={"version": first["version"], "rebuild": True}))["publication"]["rebuild"] is True
    assert publish(group, first["version"])["rebuild"] is False
    ok(group.owner.put(f"{group.url}/publication/rebuild", json={"on": True}))
    assert ok(group.owner.put(f"{group.url}/publication/rebuild", json={"on": False}))["publication"]["rebuild"] is False
