"""Public projects: publishing one saved version, the gallery, the public page and copying.

What is public is what published() returns, and nothing else of the project:
the title, the author's name, the date, and the board of the one version with
its documentation. Whatever is not published is a project that does not exist.
"""

import json
import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import ValidationError

from . import notices
from .accounts import User, not_kept, same_origin, signed_in
from .db import connect
from .netlist import CircuitError, build_netlist
from .projects import Id, InPath, access, add_project, credit, missing, publication_of, version_of
from .results import results
from .schema import Circuit, Model
from .spice import SimulationError, SimulationTimeout, SimulatorBusy, run

PAGE = 24
MAX_REBUILD_PARTS = 30


class Publish(Model):
    version: Id
    rebuild: bool = False


class Rebuild(Model):
    on: bool


def must_rebuild(board: str) -> None:
    """Refuses a board that nobody could be asked to wire and have checked.

    The checker in src/core/check.ts takes one ground as its fixed point. The
    open lab's general checks run in the browser, before this is asked and again
    before anyone starts: there is no second copy of them here.
    """
    content = json.loads(board)
    parts = [placed["part"] for placed in content["parts"]]
    grounds = sum(part["type"] == "ground" for part in parts)
    if len(parts) > MAX_REBUILD_PARTS:
        raise HTTPException(422, f"A circuit to rebuild has at most {MAX_REBUILD_PARTS} parts. This one has {len(parts)}.")
    if grounds != 1:
        raise HTTPException(422, "A circuit to rebuild needs a ground." if not grounds
                            else f"A circuit to rebuild has one ground. This one has {grounds}: join their wires to one of them.")
    try:
        circuit = Circuit.model_validate_json(json.dumps({"parts": parts, "wires": content["wires"], "analysis": content["analysis"]}))
        netlist, nodes, elements = build_netlist(circuit)
        results(circuit, nodes, elements, run(netlist))
    except SimulatorBusy as error:
        raise HTTPException(503, str(error), {"Retry-After": "5"})
    except ValidationError as error:
        raise HTTPException(422, f"A circuit to rebuild has to run. {error.errors()[0]['msg'].removeprefix('Value error, ')}")
    except (CircuitError, SimulationError) as error:
        raise HTTPException(504 if isinstance(error, SimulationTimeout) else 422, f"A circuit to rebuild has to run. {error}")


router = APIRouter(dependencies=[Depends(same_origin), Depends(not_kept)])


# ---- For the owner ----

@router.put("/api/projects/{project_id}/publication")
def publish(project_id: InPath, body: Publish, user: User):
    """Makes one saved version public, in place of the one that was. The draft and later versions stay private."""
    if body.rebuild:
        with connect() as db:
            access(db, project_id, user, "owner")
            board = version_of(db, project_id, body.version)["board"]
        must_rebuild(board)  # outside the transaction: it may take seconds, and a saved version never changes
    with connect(write=True) as db:
        project = access(db, project_id, user, "owner")
        version_of(db, project_id, body.version)
        db.execute("INSERT OR REPLACE INTO publications (project_id, version_id, title, published_at, rebuild) VALUES (?, ?, ?, ?, ?)",
                   (project_id, body.version, project["name"], int(time.time()), body.rebuild))
        now = {"publication": publication_of(db, project_id)}
    notices.changed(project_id)
    return now


@router.delete("/api/projects/{project_id}/publication")
def unpublish(project_id: InPath, user: User):
    with connect(write=True) as db:
        access(db, project_id, user, "owner")
        db.execute("DELETE FROM publications WHERE project_id = ?", (project_id,))
    notices.changed(project_id)
    return {"publication": None}


@router.put("/api/projects/{project_id}/publication/rebuild")
def set_rebuild(project_id: InPath, body: Rebuild, user: User):
    """Lets others wire what is public from its parts, or stops it. The title and the date stay."""
    with connect() as db:
        access(db, project_id, user, "owner")
        row = published(db, project_id, user)
        board = board_of(db, row)
    if body.on:
        must_rebuild(board)
    with connect(write=True) as db:
        access(db, project_id, user, "owner")
        if published(db, project_id, user)["version_id"] != row["version_id"]:
            raise HTTPException(422, "Another version was published meanwhile. Try again.")
        db.execute("UPDATE publications SET rebuild = ? WHERE project_id = ?", (body.on, project_id))
        now = {"publication": publication_of(db, project_id)}
    notices.changed(project_id)
    return now


# ---- For everyone ----

PUBLISHED = ("SELECT publications.*, users.name AS author, projects.user_id, hidden_at, based_on_title, based_on_author FROM publications "
             "JOIN projects ON projects.id = publications.project_id JOIN users ON users.id = projects.user_id ")


def published(db, project_id: int, user=None):
    """The publication, or the 404 that a project which is not public gives. Hidden by an admin, it is there for its owner only."""
    row = db.execute(PUBLISHED + "WHERE publications.project_id = ?", (project_id,)).fetchone()
    if not row or (row["hidden_at"] and not (user and user["id"] == row["user_id"])):
        raise missing("public project")
    return row


def board_of(db, row) -> str:
    return db.execute("SELECT board FROM versions WHERE id = ?", (row["version_id"],)).fetchone()[0]


def in_full(db, row) -> dict:
    return {**in_list(row), "based_on": credit(row), "board": json.loads(board_of(db, row)), "rebuild": bool(row["rebuild"]),
            "hidden": bool(row["hidden_at"])}


def in_list(row) -> dict:
    return {"id": row["project_id"], "title": row["title"], "author": row["author"], "published_at": row["published_at"]}


@router.get("/api/public")
def gallery(search: Annotated[str, Query(max_length=80)] = "", page: Annotated[int, Query(ge=1, le=10**6)] = 1):
    """Newest first, a page at a time."""
    words = " ".join(search.split())
    for special in "\\%_":
        words = words.replace(special, "\\" + special)
    where = "WHERE title LIKE ? ESCAPE '\\' AND publications.project_id NOT IN (SELECT id FROM projects WHERE hidden_at IS NOT NULL) "
    with connect() as db:
        db.execute("BEGIN")  # both of one moment
        [total] = db.execute(f"SELECT COUNT(*) FROM publications {where}", (f"%{words}%",)).fetchone()
        rows = db.execute(PUBLISHED + where + "ORDER BY published_at DESC, publications.project_id DESC LIMIT ? OFFSET ?",
                          (f"%{words}%", PAGE, (page - 1) * PAGE))
        return {"projects": [in_list(row) for row in rows], "total": total, "pages": max(1, -(-total // PAGE))}


@router.get("/api/public/{project_id}")
def read(project_id: InPath, request: Request):
    user = signed_in(request)
    with connect() as db:
        db.execute("BEGIN")
        row = published(db, project_id, user)
        return {**in_full(db, row), "yours": bool(user and user["id"] == row["user_id"])}


@router.post("/api/public/{project_id}/copy", status_code=201)
def copy(project_id: InPath, user: User):
    """A new private project of this person's own, with the name of what it is based on."""
    with connect(write=True) as db:
        row = published(db, project_id, user)
        copied, _ = add_project(db, user, row["title"], board_of(db, row), (row["title"], row["author"]))
    return {"id": copied}
