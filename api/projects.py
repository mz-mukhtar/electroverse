"""Projects: boards with branches and versions, for their owner and the members.

A board is parts with their positions, wires, the analysis and the
documentation. It is checked with the part models of schema.py, but need not be
finished enough to simulate. Readings are never stored.

Every route here and in members.py, comments.py, merging.py and chat.py, and
those in public.py that publish, goes through access(), which decides who may do
what. One that changes something others can see then calls notices.changed(), for
those who have it open.
"""

import json
import sqlite3
import time
from typing import Annotated, Literal, Union

from fastapi import APIRouter, Depends, HTTPException, Path
from pydantic import AfterValidator, Field, model_validator

from . import notices
from .accounts import User, not_kept, printable, same_origin
from .db import connect
from .schema import TERMINALS, Model, Part, PartId, Wire

MAX_PROJECTS = 100
MAX_VERSIONS = 200
MAX_BRANCHES = 20  # not asked for: without a limit, branches would be a way past the others
MAX_FIELD = 5000  # characters in each part of the documentation
CONFLICT = "This project was changed somewhere else, in another tab perhaps."
FIRST_BRANCH = "main"


def encodable(value: str) -> str:
    value.encode()  # half a surrogate pair cannot be stored
    return value


def a_title(value: str) -> str:
    value = " ".join(value.split())
    if not 1 <= len(value) <= 80:
        raise ValueError("Give it a name of at most 80 characters.")
    return printable(value)


def a_note(value: str) -> str:
    value = value.strip()
    if len(value) > 500:
        raise ValueError("Keep the note to 500 characters.")
    return encodable(value)


Title = Annotated[str, AfterValidator(a_title)]
Note = Annotated[str, AfterValidator(a_note)]
Text = Annotated[str, Field(max_length=MAX_FIELD), AfterValidator(encodable)]
Id = Annotated[int, Field(ge=1, le=2**62)]
InPath = Annotated[int, Path(ge=1, le=2**62)]
Coordinate = Annotated[float, Field(ge=-1e5, le=1e5)]


class Docs(Model):
    aim: Text
    parts: Text | None  # None: still the list made from the board
    steps: Text
    theory: Text
    observations: Text


class PlacedPart(Model):
    part: Part
    x: Coordinate
    y: Coordinate
    rotate: Literal[0, 90, 180, 270]


# The analysis settings as typed. /api/simulate checks them when they are run.
class SavedOp(Model):
    type: Literal["op"]


class SavedTran(Model):
    type: Literal["tran"]
    stop: float
    step: float
    start: float = 0
    accurate: bool = False


class SavedAc(Model):
    type: Literal["ac"]
    source: str = Field(max_length=32, pattern=r"^[A-Za-z0-9_-]*$")  # empty while there is no source
    start: float
    stop: float
    points: int
    scale: Literal["log", "linear"] = "log"


class Board(Model):
    parts: list[PlacedPart] = Field(max_length=100)
    wires: list[Wire] = Field(max_length=300)
    analysis: Annotated[Union[SavedOp, SavedTran, SavedAc], Field(discriminator="type")]
    docs: Docs

    @model_validator(mode="after")
    def check_references(self):
        parts = {placed.part.id: placed.part for placed in self.parts}
        if len(parts) != len(self.parts):
            raise ValueError("Part ids must be unique")
        for wire in self.wires:
            for end in (wire.from_, wire.to):
                part = parts.get(end.part)
                if part is None:
                    raise ValueError(f"Wire refers to unknown part {end.part}")
                if end.terminal not in TERMINALS[part.type]:
                    raise ValueError(f"{end.part} has no terminal {end.terminal}")
        return self


def stored(board: Board) -> str:
    """The same board gives the same text, so that two can be compared."""
    return json.dumps(board.model_dump(by_alias=True, exclude_unset=True),
                      ensure_ascii=False, sort_keys=True, separators=(",", ":"))


EMPTY = Board.model_validate({
    "parts": [], "wires": [], "analysis": {"type": "op"},
    "docs": {"aim": "", "parts": None, "steps": "", "theory": "", "observations": ""},
})


class NewProject(Model):
    name: Title
    board: Board | None = None


class Change(Model):
    name: Title | None = None
    branch: Id | None = None


class Draft(Model):
    revision: Id
    board: Board


class OnBranch(Model):
    branch: Id
    revision: Id | None = None  # none: whatever the branch holds now


class NewVersion(OnBranch):
    name: Title
    note: Note = ""


class NewBranch(Model):
    name: Title
    version: Id


def missing(what: str) -> HTTPException:
    return HTTPException(404, f"There is no such {what}.")


ROLES = ("viewer", "editor", "owner")  # each may do what those before it may
NOT_ALLOWED = {
    "editor": "You can look at this project but not change it. Its owner can make you an editor.",
    "owner": "Only the owner of this project can do that.",
}


def access(db, project_id: int, user, needs: str = "viewer") -> dict:
    """The project, with this person's role and the branch they last opened.

    To anyone who is not a member it is a project that does not exist.
    """
    row = db.execute(
        "SELECT projects.*, users.name AS owner, members.role AS member_role, members.branch_id AS member_branch "
        "FROM projects JOIN users ON users.id = projects.user_id "
        "LEFT JOIN members ON members.project_id = projects.id AND members.user_id = ? WHERE projects.id = ?",
        (user["id"], project_id)).fetchone()
    role = "owner" if row and row["user_id"] == user["id"] else row and row["member_role"]
    if not role:
        raise missing("project")
    if ROLES.index(role) < ROLES.index(needs):
        raise HTTPException(403, NOT_ALLOWED[needs])
    opened = row["branch_id"] if role == "owner" else row["member_branch"]
    return {"id": project_id, "name": row["name"], "owner": row["owner"], "owner_id": row["user_id"], "role": role,
            "opened": opened or main_of(db, project_id), "you": user["id"]}


def main_of(db, project_id: int) -> int:
    """The first branch, which the project was made with."""
    return db.execute("SELECT MIN(id) FROM branches WHERE project_id = ?", (project_id,)).fetchone()[0]


def set_opened(db, project: dict, user, branch_id: int) -> None:
    """Each person has a branch of their own that the project opens at."""
    if project["role"] == "owner":
        db.execute("UPDATE projects SET branch_id = ? WHERE id = ?", (branch_id, project["id"]))
    else:
        db.execute("UPDATE members SET branch_id = ? WHERE project_id = ? AND user_id = ?",
                   (branch_id, project["id"], user["id"]))


def branch_of(db, project_id: int, branch_id: int) -> sqlite3.Row:
    branch = db.execute("SELECT * FROM branches WHERE id = ? AND project_id = ?", (branch_id, project_id)).fetchone()
    if not branch:
        raise missing("branch")
    return branch


def version_of(db, project_id: int, version_id: int) -> sqlite3.Row:
    version = db.execute("SELECT * FROM versions WHERE id = ? AND project_id = ?", (version_id, project_id)).fetchone()
    if not version:
        raise missing("version")
    return version


def unchanged_since(branch: sqlite3.Row, revision: int | None) -> None:
    if revision is not None and branch["revision"] != revision:
        raise HTTPException(409, CONFLICT)


def touch(db, project_id: int) -> None:
    db.execute("UPDATE projects SET updated_at = ? WHERE id = ?", (int(time.time()), project_id))


def add_version(db, project_id: int, branch_id: int, name: str, note: str, board: str, user) -> int:
    [count] = db.execute("SELECT COUNT(*) FROM versions WHERE project_id = ?", (project_id,)).fetchone()
    if count >= MAX_VERSIONS:
        raise HTTPException(400, f"This project has {MAX_VERSIONS} versions, the most it can hold.")
    return db.execute(
        "INSERT INTO versions (project_id, branch_id, name, note, board, created_at, user_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (project_id, branch_id, name, note, board, int(time.time()), user["id"])).lastrowid


def members_of(db, project_id: int) -> list[dict]:
    """Everyone but the owner, by name. Never with an email."""
    return [dict(row) for row in db.execute(
        "SELECT users.id, users.name, members.role FROM members JOIN users ON users.id = members.user_id "
        "WHERE project_id = ? ORDER BY joined_at, users.id", (project_id,))]


def invites_of(db, project: dict) -> list[dict]:
    """The invite links that are on, for the owner. A link itself is shown only when it is made."""
    if project["role"] != "owner":
        return []
    return [dict(row) for row in db.execute(
        "SELECT role, expires_at FROM invites WHERE project_id = ? AND expires_at > ? ORDER BY role",
        (project["id"], int(time.time())))]


def credit(row) -> dict | None:
    """What a copy of a public project is based on."""
    return {"title": row["based_on_title"], "author": row["based_on_author"]} if row["based_on_title"] else None


def publication_of(db, project_id: int) -> dict | None:
    """What of the project is public now, for its members."""
    row = db.execute("SELECT version_id AS version, title, published_at, rebuild FROM publications WHERE project_id = ?",
                     (project_id,)).fetchone()
    return {**dict(row), "rebuild": bool(row["rebuild"])} if row else None


def about(db, project_id: int) -> dict:
    """What every member sees the same, whichever branch they are on."""
    project = db.execute("SELECT projects.*, users.name AS owner FROM projects JOIN users ON users.id = user_id "
                         "WHERE projects.id = ?", (project_id,)).fetchone()
    branches = db.execute("SELECT id, name FROM branches WHERE project_id = ? ORDER BY id", (project_id,))
    versions = db.execute(
        "SELECT versions.id, versions.name, note, branch_id AS branch, versions.created_at, users.name AS by, "
        "(SELECT COUNT(*) FROM comments WHERE version_id = versions.id) AS comments "
        "FROM versions LEFT JOIN users ON users.id = versions.user_id WHERE project_id = ? ORDER BY versions.id DESC",
        (project_id,))
    return {
        "id": project_id,
        "name": project["name"],
        "owner": project["owner"],
        "based_on": credit(project),
        "publication": publication_of(db, project_id),
        "hidden": bool(project["hidden_at"]),
        "members": members_of(db, project_id),
        "branches": [dict(b) for b in branches],
        "versions": [dict(v) for v in versions],
    }


def view(db, project: dict, branch_id: int) -> dict:
    """A project as this person sees it, at one of its branches."""
    branch = branch_of(db, project["id"], branch_id)
    return {
        **about(db, project["id"]),
        "role": project["role"],
        "you": project["you"],
        "invites": invites_of(db, project),
        "branch": {"id": branch["id"], "name": branch["name"], "revision": branch["revision"],
                   "board": json.loads(branch["draft"])},
    }


router = APIRouter(prefix="/api/projects", dependencies=[Depends(same_origin), Depends(not_kept)])


@router.get("")
def list_projects(user: User):
    """This person's own projects and those shared with them, told apart by the role."""
    with connect() as db:
        rows = db.execute(
            "SELECT projects.id, projects.name, updated_at, users.name AS owner, COALESCE(members.role, 'owner') AS role, "
            "based_on_title, based_on_author, projects.id IN (SELECT project_id FROM publications) AS public "
            "FROM projects JOIN users ON users.id = projects.user_id "
            "LEFT JOIN members ON members.project_id = projects.id AND members.user_id = :me "
            "WHERE projects.user_id = :me OR members.user_id = :me ORDER BY updated_at DESC, projects.id DESC",
            {"me": user["id"]})
        return {"projects": [{**{k: row[k] for k in ("id", "name", "updated_at", "owner", "role")},
                              "based_on": credit(row), "public": bool(row["public"])} for row in rows]}


def add_project(db, user, name: str, board: str, based_on: tuple[str, str] = (None, None)) -> tuple[int, int]:
    """A new private project with one branch, and the ids of the two."""
    now = int(time.time())
    [count] = db.execute("SELECT COUNT(*) FROM projects WHERE user_id = ?", (user["id"],)).fetchone()
    if count >= MAX_PROJECTS:
        raise HTTPException(400, f"You have {MAX_PROJECTS} projects, the most there can be. Delete one first.")
    project_id = db.execute(
        "INSERT INTO projects (user_id, name, created_at, updated_at, based_on_title, based_on_author) VALUES (?, ?, ?, ?, ?, ?)",
        (user["id"], name, now, now, *based_on)).lastrowid
    branch_id = db.execute("INSERT INTO branches (project_id, name, draft) VALUES (?, ?, ?)",
                           (project_id, FIRST_BRANCH, board)).lastrowid
    db.execute("UPDATE projects SET branch_id = ? WHERE id = ?", (branch_id, project_id))
    return project_id, branch_id


@router.post("", status_code=201)
def create(body: NewProject, user: User):
    with connect(write=True) as db:
        project_id, branch_id = add_project(db, user, body.name, stored(body.board or EMPTY))
        return view(db, access(db, project_id, user), branch_id)


@router.get("/{project_id}")
def open_project(project_id: InPath, user: User, branch: int | None = None):
    with connect() as db:
        project = access(db, project_id, user)
        return view(db, project, project["opened"] if branch is None else min(max(branch, 0), 2**62))


@router.patch("/{project_id}")
def change(project_id: InPath, body: Change, user: User):
    """Renames the project, or switches the branch that it opens at for this person."""
    with connect(write=True) as db:
        project = access(db, project_id, user, "viewer" if body.name is None else "owner")
        if body.name is not None:
            db.execute("UPDATE projects SET name = ? WHERE id = ?", (body.name, project_id))
            touch(db, project_id)
        if body.branch is not None:
            branch_of(db, project_id, body.branch)
            set_opened(db, project, user, body.branch)
        project["name"] = body.name or project["name"]
        seen = view(db, project, project["opened"] if body.branch is None else body.branch)
    if body.name is not None:
        notices.changed(project_id)
    return seen


@router.delete("/{project_id}")
def delete(project_id: InPath, user: User):
    with connect(write=True) as db:
        access(db, project_id, user, "owner")
        db.execute("DELETE FROM projects WHERE id = ?", (project_id,))  # everything in it goes with it
    notices.changed(project_id)
    return {"deleted": True}


@router.put("/{project_id}/branches/{branch_id}")
def save(project_id: InPath, branch_id: InPath, body: Draft, user: User):
    """The whole draft at once, from a page that is not on the live board. It never replaces what it has not seen:
    a live board that has moved on, or a field that someone is writing in, is a conflict."""
    board = stored(body.board)
    with connect(write=True) as db:
        access(db, project_id, user, "editor")
        branch = branch_of(db, project_id, branch_id)
        # Saving what is already there changes nothing: a lost reply may be sent again.
        # "shared" tells a page opened before anyone joined to go over to the live board.
        shared = {"shared": True} if members_of(db, project_id) else {}
        if branch["draft"] == board:
            return {"revision": branch["revision"], **shared}
        unchanged_since(branch, body.revision)
        before, after = json.loads(branch["draft"])["docs"], body.board.docs.model_dump()
        for name, writer in notices.writers(branch_id, user["id"]).items():
            if before[name] != after[name]:
                raise HTTPException(409, f"{writer} is writing in the documentation now.")
        db.execute("UPDATE branches SET draft = ?, revision = revision + 1 WHERE id = ?", (board, branch_id))
        touch(db, project_id)
    notices.changed(project_id, branch_id, f"{user['name']} saved this board from another page.")
    return {"revision": body.revision + 1, **shared}


@router.post("/{project_id}/versions", status_code=201)
def save_version(project_id: InPath, body: NewVersion, user: User):
    with connect(write=True) as db:
        project = access(db, project_id, user, "editor")
        branch = branch_of(db, project_id, body.branch)
        unchanged_since(branch, body.revision)
        add_version(db, project_id, body.branch, body.name, body.note, branch["draft"], user)
        touch(db, project_id)
        seen = view(db, project, body.branch)
    notices.changed(project_id)
    return seen


@router.get("/{project_id}/versions/{version_id}")
def read_version(project_id: InPath, version_id: InPath, user: User):
    with connect() as db:
        access(db, project_id, user)
        version = version_of(db, project_id, version_id)
        return {"id": version["id"], "name": version["name"], "note": version["note"],
                "board": json.loads(version["board"])}


@router.post("/{project_id}/versions/{version_id}/restore")
def restore(project_id: InPath, version_id: InPath, body: OnBranch, user: User):
    """Puts a version on the branch. A draft that no version holds is saved as one first."""
    with connect(write=True) as db:
        project = access(db, project_id, user, "editor")
        version = version_of(db, project_id, version_id)
        branch = branch_of(db, project_id, body.branch)
        unchanged_since(branch, body.revision)
        kept = db.execute("SELECT 1 FROM versions WHERE project_id = ? AND board = ?",
                          (project_id, branch["draft"])).fetchone()
        if not kept:
            add_version(db, project_id, body.branch, f"Before restoring {version['name']}"[:80],
                        "Saved automatically.", branch["draft"], user)
        db.execute("UPDATE branches SET draft = ?, revision = revision + 1 WHERE id = ?",
                   (version["board"], body.branch))
        touch(db, project_id)
        seen = view(db, project, body.branch)
    notices.changed(project_id, body.branch, f"{user['name']} restored “{version['name']}”.")
    return seen


def shared_with_main(db, version: sqlite3.Row) -> str | None:
    """The last board that a branch started from this version has in common with main."""
    source = branch_of(db, version["project_id"], version["branch_id"])
    if source["id"] == main_of(db, version["project_id"]) or (source["merged"] or 0) > version["id"]:
        return version["board"]
    # A version of a branch that main does not have yet: what that branch started from.
    return source["base"]


@router.post("/{project_id}/branches", status_code=201)
def new_branch(project_id: InPath, body: NewBranch, user: User):
    """A branch that starts from a version, with a draft of its own."""
    with connect(write=True) as db:
        project = access(db, project_id, user, "editor")
        version = version_of(db, project_id, body.version)
        [count] = db.execute("SELECT COUNT(*) FROM branches WHERE project_id = ?", (project_id,)).fetchone()
        if count >= MAX_BRANCHES:
            raise HTTPException(400, f"This project has {MAX_BRANCHES} branches, the most it can hold.")
        try:
            branch_id = db.execute("INSERT INTO branches (project_id, name, draft, base) VALUES (?, ?, ?, ?)",
                                   (project_id, body.name, version["board"], shared_with_main(db, version))).lastrowid
        except sqlite3.IntegrityError:
            # 400, not 409: the pages read 409 as "changed in another tab".
            raise HTTPException(400, "There is already a branch with this name.") from None
        set_opened(db, project, user, branch_id)
        touch(db, project_id)
        seen = view(db, project, branch_id)
    notices.changed(project_id)
    return seen
