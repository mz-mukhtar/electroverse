"""Projects: a student's own boards, with branches and versions.

A board is parts with their positions, wires, the analysis and the
documentation. It is checked with the part models of schema.py, but need not be
finished enough to simulate. Readings are never stored.
"""

import json
import sqlite3
import time
from typing import Annotated, Literal, Union

from fastapi import APIRouter, Depends, HTTPException, Path, Request
from pydantic import AfterValidator, Field, model_validator

from .accounts import not_kept, printable, same_origin, signed_in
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
    revision: Id


class NewVersion(OnBranch):
    name: Title
    note: Note = ""


class NewBranch(Model):
    name: Title
    version: Id


def current_user(request: Request) -> sqlite3.Row:
    user = signed_in(request)
    if not user:
        raise HTTPException(401, "Sign in first.")
    return user


User = Annotated[sqlite3.Row, Depends(current_user)]


def missing(what: str) -> HTTPException:
    return HTTPException(404, f"There is no such {what}.")


def owned(db, project_id: int, user) -> sqlite3.Row:
    """Someone else's project is answered like one that does not exist."""
    project = db.execute("SELECT * FROM projects WHERE id = ? AND user_id = ?", (project_id, user["id"])).fetchone()
    if not project:
        raise missing("project")
    return project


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


def unchanged_since(branch: sqlite3.Row, revision: int) -> None:
    if branch["revision"] != revision:
        raise HTTPException(409, CONFLICT)


def touch(db, project_id: int) -> None:
    db.execute("UPDATE projects SET updated_at = ? WHERE id = ?", (int(time.time()), project_id))


def add_version(db, project_id: int, branch_id: int, name: str, note: str, board: str) -> None:
    [count] = db.execute("SELECT COUNT(*) FROM versions WHERE project_id = ?", (project_id,)).fetchone()
    if count >= MAX_VERSIONS:
        raise HTTPException(400, f"This project has {MAX_VERSIONS} versions, the most it can hold.")
    db.execute("INSERT INTO versions (project_id, branch_id, name, note, board, created_at) VALUES (?, ?, ?, ?, ?, ?)",
               (project_id, branch_id, name, note, board, int(time.time())))


def view(db, project_id: int, branch_id: int) -> dict:
    """A project as one of its branches has it."""
    [name] = db.execute("SELECT name FROM projects WHERE id = ?", (project_id,)).fetchone()
    branch = branch_of(db, project_id, branch_id)
    branches = db.execute("SELECT id, name FROM branches WHERE project_id = ? ORDER BY id", (project_id,))
    versions = db.execute(
        "SELECT id, name, note, branch_id, created_at FROM versions WHERE project_id = ? ORDER BY id DESC",
        (project_id,))
    return {
        "id": project_id,
        "name": name,
        "branch": {"id": branch["id"], "name": branch["name"], "revision": branch["revision"],
                   "board": json.loads(branch["draft"])},
        "branches": [{"id": b["id"], "name": b["name"]} for b in branches],
        "versions": [{"id": v["id"], "name": v["name"], "note": v["note"], "branch": v["branch_id"],
                      "created_at": v["created_at"]} for v in versions],
    }


router = APIRouter(prefix="/api/projects", dependencies=[Depends(same_origin), Depends(not_kept)])


@router.get("")
def list_projects(user: User):
    with connect() as db:
        rows = db.execute("SELECT id, name, updated_at FROM projects WHERE user_id = ? ORDER BY updated_at DESC, id DESC",
                          (user["id"],))
        return {"projects": [dict(row) for row in rows]}


@router.post("", status_code=201)
def create(body: NewProject, user: User):
    now = int(time.time())
    with connect(write=True) as db:
        [count] = db.execute("SELECT COUNT(*) FROM projects WHERE user_id = ?", (user["id"],)).fetchone()
        if count >= MAX_PROJECTS:
            raise HTTPException(400, f"You have {MAX_PROJECTS} projects, the most there can be. Delete one first.")
        project_id = db.execute("INSERT INTO projects (user_id, name, created_at, updated_at) VALUES (?, ?, ?, ?)",
                                (user["id"], body.name, now, now)).lastrowid
        branch_id = db.execute("INSERT INTO branches (project_id, name, draft) VALUES (?, ?, ?)",
                               (project_id, FIRST_BRANCH, stored(body.board or EMPTY))).lastrowid
        db.execute("UPDATE projects SET branch_id = ? WHERE id = ?", (branch_id, project_id))
        return view(db, project_id, branch_id)


@router.get("/{project_id}")
def open_project(project_id: InPath, user: User, branch: int | None = None):
    with connect() as db:
        project = owned(db, project_id, user)
        return view(db, project_id, project["branch_id"] if branch is None else min(max(branch, 0), 2**62))


@router.patch("/{project_id}")
def change(project_id: InPath, body: Change, user: User):
    """Renames the project, or switches the branch that it opens at."""
    with connect(write=True) as db:
        project = owned(db, project_id, user)
        if body.name is not None:
            db.execute("UPDATE projects SET name = ? WHERE id = ?", (body.name, project_id))
            touch(db, project_id)
        if body.branch is not None:
            branch_of(db, project_id, body.branch)
            db.execute("UPDATE projects SET branch_id = ? WHERE id = ?", (body.branch, project_id))
        return view(db, project_id, project["branch_id"] if body.branch is None else body.branch)


@router.delete("/{project_id}")
def delete(project_id: InPath, user: User):
    with connect(write=True) as db:
        owned(db, project_id, user)
        db.execute("DELETE FROM projects WHERE id = ?", (project_id,))  # branches and versions go with it
    return {"deleted": True}


@router.put("/{project_id}/branches/{branch_id}")
def save(project_id: InPath, branch_id: InPath, body: Draft, user: User):
    board = stored(body.board)
    with connect(write=True) as db:
        owned(db, project_id, user)
        branch = branch_of(db, project_id, branch_id)
        # Saving what is already there changes nothing: a lost reply may be sent again.
        if branch["draft"] == board:
            return {"revision": branch["revision"]}
        unchanged_since(branch, body.revision)
        db.execute("UPDATE branches SET draft = ?, revision = revision + 1 WHERE id = ?", (board, branch_id))
        touch(db, project_id)
    return {"revision": body.revision + 1}


@router.post("/{project_id}/versions", status_code=201)
def save_version(project_id: InPath, body: NewVersion, user: User):
    with connect(write=True) as db:
        owned(db, project_id, user)
        branch = branch_of(db, project_id, body.branch)
        unchanged_since(branch, body.revision)
        add_version(db, project_id, body.branch, body.name, body.note, branch["draft"])
        touch(db, project_id)
        return view(db, project_id, body.branch)


@router.get("/{project_id}/versions/{version_id}")
def read_version(project_id: InPath, version_id: InPath, user: User):
    with connect() as db:
        owned(db, project_id, user)
        version = version_of(db, project_id, version_id)
        return {"id": version["id"], "name": version["name"], "note": version["note"],
                "board": json.loads(version["board"])}


@router.post("/{project_id}/versions/{version_id}/restore")
def restore(project_id: InPath, version_id: InPath, body: OnBranch, user: User):
    """Puts a version on the branch. A draft that no version holds is saved as one first."""
    with connect(write=True) as db:
        owned(db, project_id, user)
        version = version_of(db, project_id, version_id)
        branch = branch_of(db, project_id, body.branch)
        unchanged_since(branch, body.revision)
        kept = db.execute("SELECT 1 FROM versions WHERE project_id = ? AND board = ?",
                          (project_id, branch["draft"])).fetchone()
        if not kept:
            add_version(db, project_id, body.branch, f"Before restoring {version['name']}"[:80],
                        "Saved automatically.", branch["draft"])
        db.execute("UPDATE branches SET draft = ?, revision = revision + 1 WHERE id = ?",
                   (version["board"], body.branch))
        touch(db, project_id)
        return view(db, project_id, body.branch)


@router.post("/{project_id}/branches", status_code=201)
def new_branch(project_id: InPath, body: NewBranch, user: User):
    """A branch that starts from a version, with a draft of its own."""
    with connect(write=True) as db:
        owned(db, project_id, user)
        version = version_of(db, project_id, body.version)
        [count] = db.execute("SELECT COUNT(*) FROM branches WHERE project_id = ?", (project_id,)).fetchone()
        if count >= MAX_BRANCHES:
            raise HTTPException(400, f"This project has {MAX_BRANCHES} branches, the most it can hold.")
        try:
            branch_id = db.execute("INSERT INTO branches (project_id, name, draft) VALUES (?, ?, ?)",
                                   (project_id, body.name, version["board"])).lastrowid
        except sqlite3.IntegrityError:
            # 400, not 409: the pages read 409 as "changed in another tab".
            raise HTTPException(400, "There is already a branch with this name.") from None
        db.execute("UPDATE projects SET branch_id = ? WHERE id = ?", (branch_id, project_id))
        touch(db, project_id)
        return view(db, project_id, branch_id)
