"""Classes: who sees what, joining, assignments, handing in and reviewing."""

import json
import shutil

import pytest
from fastapi.testclient import TestClient

from api import classes, db, members, roles
from api.main import app
from people import add_member, board, fresh_limits, new_project, ok, part, student, wire

needs_ngspice = pytest.mark.skipif(not shutil.which("ngspice"), reason="ngspice is not installed")
SOUND = board([part("V1", "vsource", value=5), part("REFERENCE1"), part("GND1", "ground")],
              [wire("V1.+", "REFERENCE1.a"), wire("REFERENCE1.b", "V1.-"), wire("V1.-", "GND1.gnd")], aim="Reference notes")


@pytest.fixture(autouse=True)
def fresh(monkeypatch, tmp_path):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    fresh_limits(monkeypatch)
    return tmp_path


def saved(client, project, name="v"):
    return ok(client.post(f"/api/projects/{project['id']}/versions", json={"branch": project["branch"]["id"], "name": name}))["versions"][0]["id"]


class School:
    """A class of two students, one assignment with a reference, and work handed in by the first of them.

    Hanna's project has a member, Sara, who is not in the class.
    """

    def __init__(self):
        for name in ("instructor", "colleague", "hanna", "yonas", "sara", "admin"):
            setattr(self, name, student(name.capitalize()))
        self.nobody = TestClient(app)
        for name in ("instructor", "colleague"):
            roles.set_role(f"{name}@example.com", "instructor", True)
        roles.set_role("admin@example.com", "admin", True)
        self.id = ok(self.instructor.post("/api/classes", json={"name": "Circuits 1"}))["id"]
        self.url = f"/api/classes/{self.id}"
        self.join(self.hanna, self.yonas)
        self.assignment = ok(self.instructor.post(f"{self.url}/assignments", json={"title": "Divider", "instructions": "Halve 5 V."}))["assignments"][0]["id"]
        with db.connect() as connection:  # its reference has to be simulated to get in: see below for that
            connection.execute("UPDATE assignments SET reference = ?", (json.dumps({k: v for k, v in SOUND.items() if k != "docs"}),))
        self.project = new_project(self.hanna, board([part("R1", value=7)], aim="Hanna's aim"), "Hanna's divider")
        add_member(self.hanna, self.project["id"], self.sara)
        self.version = saved(self.hanna, self.project)
        self.submission = ok(self.submit(self.hanna))["assignments"][0]["submission"]["id"]

    def link(self):
        return ok(self.instructor.post(f"{self.url}/invite"))["token"]

    def join(self, *people):
        token = self.link()
        for person in people:
            ok(person.post("/api/class-invites/join", json={"token": token}))

    def submit(self, client, project=None, version=None):
        return client.put(f"{self.url}/assignments/{self.assignment}/submission",
                          json={"project": project or self.project["id"], "version": version or self.version})

    def review(self, client=None, **more):
        return (client or self.instructor).put(f"{self.url}/submissions/{self.submission}/review",
                                               json={"revision": 1, "feedback": "Good", "mark": 80, **more})

    def rows(self):
        return {s["name"]: s for s in ok(self.instructor.get(f"{self.url}/assignments/{self.assignment}"))["students"]}


@pytest.fixture
def school():
    return School()


# Who asks, in this order. Sara is a member of the project that was handed in, but not of the class.
EVERYONE = ("instructor", "colleague", "hanna", "yonas", "sara", "admin", "nobody")
CLASS = "/api/classes/{class_id}"
A = CLASS + "/assignments/{assignment_id}"
S = CLASS + "/submissions/{submission_id}"
REVIEW = {"revision": 1, "feedback": "", "mark": None}
ROUTES = [
    ("GET", "/api/classes", None, (200, 200, 200, 200, 200, 200, 401)),
    ("POST", "/api/classes", {"name": "New"}, (201, 201, 403, 403, 403, 403, 401)),
    ("GET", CLASS, None, (200, 404, 200, 200, 404, 404, 401)),
    ("DELETE", CLASS, None, (200, 404, 403, 403, 404, 404, 401)),
    ("POST", CLASS + "/invite", None, (201, 404, 403, 403, 404, 404, 401)),
    ("DELETE", CLASS + "/invite", None, (200, 404, 403, 403, 404, 404, 401)),
    ("DELETE", CLASS + "/students/{student_id}", None, (200, 404, 200, 403, 404, 404, 401)),  # Hanna, who may leave
    ("POST", CLASS + "/assignments", {"title": "T", "instructions": ""}, (201, 404, 403, 403, 404, 404, 401)),
    ("GET", A, None, (200, 404, 403, 403, 404, 404, 401)),
    ("DELETE", A, None, (200, 404, 403, 403, 404, 404, 401)),
    ("GET", A + "/circuits", None, (200, 404, 403, 403, 404, 404, 401)),
    ("PUT", A + "/submission", "hanna's", (403, 404, 200, 404, 404, 404, 401)),  # Yonas has no such project
    ("GET", S, None, (200, 404, 200, 404, 404, 404, 401)),
    ("PUT", S + "/review", REVIEW, (200, 404, 403, 403, 404, 404, 401)),
    ("POST", "/api/class-invites/look", {"token": "x"}, (404,) * 6 + (401,)),
    ("POST", "/api/class-invites/join", {"token": "x"}, (404,) * 6 + (401,)),
]


def test_the_table_has_every_route():
    there = {(method.upper(), path) for path, methods in app.openapi()["paths"].items() if path.startswith("/api/class") for method in methods}
    assert there == {(method, path) for method, path, *_ in ROUTES}


@pytest.mark.parametrize("who", range(len(EVERYONE)), ids=EVERYONE)
def test_who_may_do_what(school, who):
    client = getattr(school, EVERYONE[who])
    hanna = school.rows()["Hanna"]["id"]
    # What is taken away comes last.
    for method, path, body, answers in sorted(ROUTES, key=lambda r: (r[0] == "DELETE", r[1].endswith("{student_id}"), -len(r[1])) if r[:2] != ("DELETE", CLASS) else (True, True, 0)):
        url = path.format(class_id=school.id, assignment_id=school.assignment, submission_id=school.submission, student_id=hanna)
        body = {"project": school.project["id"], "version": school.version} if body == "hanna's" else body
        if path == S + "/review":
            body = {**body, "revision": 2 if EVERYONE[who] == "hanna" else 1}
        response = client.request(method, url, json=body)
        if (method, path) == ("DELETE", CLASS) and EVERYONE[who] == "hanna":
            assert response.status_code == 404  # Hanna has just left
            continue
        assert response.status_code == answers[who], (method, path, response.text)
        if answers[who] in (403, 404):
            assert isinstance(response.json()["detail"], str)


def test_other_numbers_lead_nowhere(school):
    """Neither another class's assignments and submissions, nor anyone's projects, by guessing."""
    other = ok(school.colleague.post("/api/classes", json={"name": "Other"}))["id"]
    ok(school.colleague.post(f"/api/classes/{other}/assignments", json={"title": "T", "instructions": ""}))
    for number in range(1, 12):
        for path in (f"/assignments/{school.assignment}", f"/assignments/{school.assignment}/circuits", f"/submissions/{school.submission}"):
            assert school.colleague.get(f"/api/classes/{number}{path}").status_code == 404
        assert school.yonas.get(f"{school.url}/submissions/{number}").status_code == 404
        assert school.submit(school.yonas, number, number).status_code == 404
        response = school.instructor.post(f"{school.url}/assignments", json={
            "title": "T", "instructions": "", "reference": {"project": number, "version": number}})
        assert response.status_code == 404
    # The instructor sees what was handed in, and nothing else of the project.
    for path in ("", "/chat", f"/versions/{school.version}"):
        assert school.instructor.get(f"/api/projects/{school.project['id']}{path}").status_code == 404


def test_students_see_neither_each_other_nor_the_reference(school):
    ok(school.review())
    for client in (school.hanna, school.yonas):
        text = client.get(school.url).text + client.get("/api/classes").text
        for secret in ("@", "REFERENCE", "reference", "Reference", "students", "invite", "Yonas" if client is school.hanna else "Hanna"):
            assert secret not in text, secret
    [mine] = ok(school.hanna.get(school.url))["assignments"]
    assert (mine["submission"]["feedback"], mine["submission"]["mark"]) == ("Good", 80)
    [theirs] = ok(school.yonas.get(school.url))["assignments"]
    assert theirs["submission"] is None
    own = school.hanna.get(f"{school.url}/submissions/{school.submission}")
    assert ok(own)["board"]["docs"]["aim"] == "Hanna's aim"
    assert "REFERENCE" not in own.text and "@" not in own.text
    project = new_project(school.yonas)
    replies = [school.submit(school.yonas, project["id"], saved(school.yonas, project)).text]
    looked = school.yonas.post("/api/class-invites/look", json={"token": school.link()})
    assert ok(looked) == {"class": "Circuits 1", "instructor": "Instructor", "member": school.id}
    assert not any(secret in text for text in (*replies, looked.text) for secret in ("REFERENCE", "Hanna", "@"))


def test_the_instructor_sees_names_emails_and_where_each_stands(school):
    seen = ok(school.instructor.get(school.url))
    assert [(s["name"], s["email"]) for s in seen["students"]] == [("Hanna", "hanna@example.com"), ("Yonas", "yonas@example.com")]
    assert [(a["title"], a["submitted"], a["reviewed"], a["reference"]) for a in seen["assignments"]] == [("Divider", 1, 0, True)]
    rows = school.rows()
    assert rows["Yonas"]["submission"] is None and rows["Hanna"]["submission"]["title"] == "Hanna's divider"
    assert ok(school.instructor.get("/api/classes"))["teaching"] == [{"id": school.id, "name": "Circuits 1", "students": 2, "waiting": 1}]
    opened = ok(school.instructor.get(f"{school.url}/submissions/{school.submission}"))
    assert opened["by"] == "Hanna" and opened["board"]["parts"][0]["part"]["value"] == 7 and opened["board"]["docs"]["aim"] == "Hanna's aim"
    ok(school.review())
    assert ok(school.instructor.get("/api/classes"))["teaching"][0]["waiting"] == 0
    work = ok(school.instructor.get(f"{school.url}/assignments/{school.assignment}/circuits"))
    assert work["reference"]["parts"][1]["part"]["id"] == "REFERENCE1" and len(work["circuits"]) == 1
    assert "aim" not in json.dumps(work) and "Hanna" not in json.dumps(work)


def test_what_was_handed_in_is_a_copy(school):
    url = f"/api/projects/{school.project['id']}"
    before = ok(school.instructor.get(f"{school.url}/submissions/{school.submission}"))
    revision = ok(school.hanna.get(url))["branch"]["revision"]
    ok(school.hanna.put(f"{url}/branches/{school.project['branch']['id']}", json={"revision": revision, "board": board([part("R9")])}))
    ok(school.hanna.patch(url, json={"name": "Renamed"}))
    assert ok(school.instructor.get(f"{school.url}/submissions/{school.submission}")) == before
    ok(school.hanna.delete(url))
    assert ok(school.instructor.get(f"{school.url}/submissions/{school.submission}")) == before


def test_handing_in_again_until_it_is_reviewed(school):
    url = f"/api/projects/{school.project['id']}"
    ok(school.hanna.patch(url, json={"name": "Better"}))
    [again] = ok(school.submit(school.hanna))["assignments"]
    assert (again["submission"]["id"], again["submission"]["title"], again["submission"]["revision"]) == (school.submission, "Better", 2)
    # The instructor was reading the first one.
    assert school.review().status_code == 409
    done = ok(school.review(revision=2, mark=None))
    assert (done["feedback"], done["mark"]) == ("Good", None) and done["reviewed_at"]
    refused = school.submit(school.hanna)
    assert refused.status_code == 400 and "reviewed" in refused.json()["detail"]
    assert ok(school.review(revision=2, feedback=" Better ", mark=100))["feedback"] == "Better"
    for mark in (-1, 101, 50.5, "80"):
        assert school.review(revision=2, mark=mark).status_code == 422
    assert school.review(revision=2, feedback="x" * 5001).status_code == 422


def test_only_what_one_may_edit_is_handed_in(school):
    theirs = new_project(school.sara, name="Shared")
    version = saved(school.sara, theirs)
    assert school.submit(school.hanna, theirs["id"], version).status_code == 404
    add_member(school.sara, theirs["id"], school.hanna, "viewer")
    assert school.submit(school.hanna, theirs["id"], version).status_code == 403
    ok(school.sara.patch(f"/api/projects/{theirs['id']}/members/{school.rows()['Hanna']['id']}", json={"role": "editor"}))
    ok(school.submit(school.hanna, theirs["id"], version))
    assert school.submit(school.hanna, theirs["id"], school.version).status_code == 404  # a version of another project


def test_late(school, monkeypatch):
    def assign(due):
        return ok(school.instructor.post(f"{school.url}/assignments", json={"title": "T", "instructions": "", "due_at": due}))["assignments"][0]["id"]
    for due, late in ((1_000_000_000, True), (4_000_000_000, False), (None, False)):
        school.assignment = assign(due)
        assert ok(school.submit(school.hanna))["assignments"][0]["submission"]["late"] is late
        assert school.rows()["Hanna"]["submission"]["late"] is late


def test_links_follow_the_rules_of_project_invites(school, monkeypatch):
    old = school.link()
    token = school.link()
    outsider = school.sara
    for wrong in (old, "x", token[:-1]):
        assert outsider.post("/api/class-invites/join", json={"token": wrong}).status_code == 404
    assert ok(outsider.post("/api/class-invites/look", json={"token": token}))["member"] is None
    assert outsider.get(school.url).status_code == 404  # looking joins nothing
    with db.connect() as connection:
        assert token not in str([tuple(row) for row in connection.execute("SELECT * FROM class_invites")])
    ok(school.instructor.delete(f"{school.url}/invite"))
    assert outsider.post("/api/class-invites/join", json={"token": token}).status_code == 404
    token = school.link()
    now = classes.time.time()
    with monkeypatch.context() as patch:
        patch.setattr(classes.time, "time", lambda: now + 7 * 24 * 3600 + 1)
        assert outsider.post("/api/class-invites/join", json={"token": token}).status_code == 404
    # A project's link is not a class's, nor the other way round.
    assert outsider.post("/api/invites/join", json={"token": token}).status_code == 404
    assert ok(school.instructor.post("/api/class-invites/join", json={"token": token}))["id"] == school.id
    assert len(ok(school.instructor.get(school.url))["students"]) == 2  # the instructor is not a student
    monkeypatch.setattr(members, "_limits", members.new_limits())
    members._limits[1].calls = 1
    ok(outsider.post("/api/class-invites/join", json={"token": token}))
    assert outsider.post("/api/class-invites/look", json={"token": token}).status_code == 429


def test_leaving_and_being_removed(school):
    ids = {name: row["id"] for name, row in school.rows().items()}
    token = school.link()
    assert ok(school.hanna.delete(f"{school.url}/students/{ids['Hanna']}")) == {"left": True}
    assert school.hanna.get(school.url).status_code == 404
    assert school.hanna.get(f"{school.url}/submissions/{school.submission}").status_code == 404
    # The work stays with the class, and can still be reviewed.
    row = school.rows()["Hanna"]
    assert row["left"] and row["submission"]["id"] == school.submission
    ok(school.review())
    # The link still works for someone who left; it is switched off when the instructor removes someone.
    ok(school.hanna.post("/api/class-invites/join", json={"token": token}))
    assert ok(school.hanna.get(school.url))["assignments"][0]["submission"]["feedback"] == "Good"
    ok(school.instructor.delete(f"{school.url}/students/{ids['Yonas']}"))
    assert "Yonas" not in school.rows()  # nothing handed in, nothing left
    assert school.yonas.post("/api/class-invites/join", json={"token": token}).status_code == 404
    assert school.instructor.delete(f"{school.url}/students/{ids['Yonas']}").status_code == 404


def test_deleting_takes_the_work_with_it(school):
    def left():
        with db.connect() as connection:
            return [connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0] for table in ("classes", "students", "assignments", "submissions")]
    assert left() == [1, 2, 1, 1]
    ok(school.instructor.delete(f"{school.url}/assignments/{school.assignment}"))
    assert left() == [1, 2, 0, 0]
    ok(school.instructor.delete(school.url))
    assert left() == [0, 0, 0, 0]
    assert ok(school.hanna.get(f"/api/projects/{school.project['id']}"))["name"] == "Hanna's divider"


def test_limits(school, monkeypatch):
    assert (classes.MAX_STUDENTS, classes.MAX_ASSIGNMENTS) == (200, 50)
    monkeypatch.setattr(classes, "MAX_STUDENTS", 2)
    monkeypatch.setattr(classes, "MAX_ASSIGNMENTS", 1)
    monkeypatch.setattr(classes, "MAX_CLASSES", 1)
    full = school.sara.post("/api/class-invites/join", json={"token": school.link()})
    assert full.status_code == 400 and "2 students" in full.json()["detail"]
    full = school.instructor.post(f"{school.url}/assignments", json={"title": "T", "instructions": ""})
    assert full.status_code == 400 and "1 assignments" in full.json()["detail"]
    assert school.instructor.post("/api/classes", json={"name": "Second"}).status_code == 400


def test_without_the_role_a_class_cannot_be_run(school):
    roles.set_role("instructor@example.com", "instructor", False)
    assert school.instructor.get(school.url).status_code == 403
    assert school.instructor.post("/api/classes", json={"name": "x"}).status_code == 403
    assert ok(school.instructor.get("/api/classes"))["teaching"] == []
    ok(school.hanna.get(school.url))  # the students keep what they have


def test_a_reference_must_be_one_that_can_be_compared_with(school):
    project = new_project(school.instructor, board([part("R1")]))
    response = school.instructor.post(f"{school.url}/assignments", json={
        "title": "T", "instructions": "", "reference": {"project": project["id"], "version": saved(school.instructor, project)}})
    assert response.status_code == 422 and response.json()["detail"].startswith("A reference circuit needs a ground")
    # One that others share with the instructor is not theirs to hand on.
    add_member(school.hanna, school.project["id"], school.instructor)
    response = school.instructor.post(f"{school.url}/assignments", json={
        "title": "T", "instructions": "", "reference": {"project": school.project["id"], "version": school.version}})
    assert response.status_code == 403


@needs_ngspice
def test_a_reference_is_a_copy_too(school):
    project = new_project(school.instructor, SOUND)
    made = ok(school.instructor.post(f"{school.url}/assignments", json={
        "title": "T", "instructions": "", "reference": {"project": project["id"], "version": saved(school.instructor, project)}}))
    assert made["assignments"][0]["reference"] is True
    ok(school.instructor.delete(f"/api/projects/{project['id']}"))
    work = ok(school.instructor.get(f"{school.url}/assignments/{made['assignments'][0]['id']}/circuits"))
    assert work == {"reference": {k: v for k, v in SOUND.items() if k != "docs"}, "circuits": []}
    assert "REFERENCE" not in school.hanna.get(school.url).text


def test_another_origin_is_refused(school):
    evil = {"Origin": "http://evil.example"}
    assert school.instructor.delete(school.url, headers=evil).status_code == 403
    assert school.hanna.post("/api/class-invites/join", json={"token": school.link()}, headers=evil).status_code == 403
    assert school.instructor.get(school.url).status_code == 200
