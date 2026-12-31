"""An owner, an editor, a viewer and a stranger, for the tests of shared projects."""

from fastapi.testclient import TestClient

from api import accounts, chat, comments, members, moderation
from api.main import app

PASSWORD = "correct horse"
DOCS = {"aim": "", "parts": None, "steps": "", "theory": "", "observations": ""}


def fresh_limits(monkeypatch):
    """Limits are kept in memory by account number, and each test starts its accounts at 1.

    Hashing is made light too: four people sign up for each test. test_accounts.py has the real setting.
    """
    monkeypatch.setattr(accounts, "N", 16)
    monkeypatch.setattr(accounts, "_limits", accounts.new_limits())
    monkeypatch.setattr(members, "_limits", members.new_limits())
    monkeypatch.setattr(comments, "_limit", comments.new_limit())
    monkeypatch.setattr(chat, "_limit", chat.new_limit())
    monkeypatch.setattr(moderation, "_limit", moderation.new_limit())


def student(name: str) -> TestClient:
    client = TestClient(app)
    response = client.post("/api/account/signup",
                           json={"name": name, "email": f"{name.lower()}@example.com", "password": PASSWORD})
    assert response.status_code == 201, response.text
    return client


def part(name, kind="resistor", x=0, y=0, **more):
    if kind == "resistor":
        more = {"value": 1000, **more}
    return {"part": {"id": name, "type": kind, **more}, "x": x, "y": y, "rotate": 0}


def wire(a, b):
    end = lambda pin: dict(zip(("part", "terminal"), pin.split(".")))
    return {"from": end(a), "to": end(b)}


def board(parts=(), wires=(), analysis=None, /, **docs):
    return {"parts": list(parts), "wires": list(wires), "analysis": analysis or {"type": "op"}, "docs": {**DOCS, **docs}}


def ok(response, status=None):
    assert response.status_code == status if status else response.status_code < 300, response.text
    return response.json()


def new_project(owner, content=None, name="Bridge"):
    return ok(owner.post("/api/projects", json={"name": name, "board": content or board([part("R1")])}))


def link(owner, project_id, role="editor") -> str:
    return ok(owner.post(f"/api/projects/{project_id}/invites", json={"role": role}))["token"]


def join(client, token):
    return client.post("/api/invites/join", json={"token": token})


def add_member(owner, project_id, client, role="editor"):
    ok(join(client, link(owner, project_id, role)))


class Group:
    """A project with one version and one branch, an editor (Sara) and a viewer (Dawit)."""

    def __init__(self):
        self.owner, self.editor, self.viewer, self.stranger = map(student, ("Abebe", "Sara", "Dawit", "Other"))
        self.nobody = TestClient(app)
        made = new_project(self.owner)
        self.id, self.main = made["id"], made["branch"]["id"]
        self.url = f"/api/projects/{self.id}"
        add_member(self.owner, self.id, self.editor, "editor")
        add_member(self.owner, self.id, self.viewer, "viewer")
        self.version = ok(self.owner.post(f"{self.url}/versions", json={"branch": self.main, "name": "First"}))["versions"][0]["id"]
        self.branch = ok(self.owner.post(f"{self.url}/branches", json={"name": "idea", "version": self.version}))["branch"]["id"]
        ok(self.owner.patch(self.url, json={"branch": self.main}))
        self.ids = {m["name"]: m["id"] for m in self.people()}

    def people(self):
        return ok(self.owner.get(f"{self.url}/members"))["members"]

    def read(self, client=None, branch=None):
        return ok((client or self.owner).get(self.url + (f"?branch={branch}" if branch else "")))

    def draft(self, branch=None):
        return self.read(branch=branch or self.main)["branch"]["board"]

    def save(self, content, branch=None, client=None):
        branch = branch or self.main
        revision = self.read(branch=branch)["branch"]["revision"]
        return ok((client or self.owner).put(f"{self.url}/branches/{branch}", json={"revision": revision, "board": content}))
