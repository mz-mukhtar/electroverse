"""The routes for merging a branch into main. The merge itself is in merge.py."""

import json
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field, ValidationError

from . import notices
from .accounts import User, not_kept, same_origin
from .db import connect
from .merge import Merged, merge
from .projects import (Board, Id, InPath, access, add_version, branch_of, main_of, set_opened, stored, touch, view)
from .schema import Model

# A board must fit in the one request that saves it: 64 KB, less what goes round it.
MAX_STORED = 64 * 1024 - 100
TOO_LARGE = "The project would be too large to save. Shorten the documentation."
CHANGED = "One of the two branches has changed since this was shown. Look at the comparison again."


class Merge(Model):
    main: Id  # the revisions that were shown
    branch: Id
    picks: Annotated[dict[str, Literal["main", "branch"]], Field(max_length=1000)] = {}


router = APIRouter(prefix="/api/projects/{project_id}/branches/{branch_id}/merge",
                   dependencies=[Depends(same_origin), Depends(not_kept)])


def both(db, project_id: int, branch_id: int):
    main = branch_of(db, project_id, main_of(db, project_id))
    branch = branch_of(db, project_id, branch_id)
    if main["id"] == branch["id"]:
        raise HTTPException(400, "This is the main branch. Choose another one to merge into it.")
    return main, branch


def merged(main, branch, picks=None) -> Merged:
    base = json.loads(branch["base"]) if branch["base"] else None
    return merge(base, json.loads(main["draft"]), json.loads(branch["draft"]), picks)


def checked(board: dict) -> str:
    """The same checks as for a save."""
    try:
        text = stored(Board.model_validate(board))
    except ValidationError as error:
        first = error.errors()[0]
        if first["type"] == "too_long":
            raise HTTPException(400, f"The merged board would have too many {first['loc'][-1]}: "
                                     f"it can hold {first['ctx']['max_length']}.") from None
        raise HTTPException(400, f"The merged board cannot be saved: {first['msg'].removeprefix('Value error, ')}.") from None
    if len(text.encode()) > MAX_STORED:
        raise HTTPException(400, TOO_LARGE)
    return text


@router.get("")
def preview(project_id: InPath, branch_id: InPath, user: User):
    """Both boards, to compare, and what the owner has to decide."""
    with connect() as db:
        db.execute("BEGIN")  # both boards as they were at one moment
        access(db, project_id, user, "owner")
        main, branch = both(db, project_id, branch_id)
    result = merged(main, branch)
    side = lambda row: {"id": row["id"], "name": row["name"], "revision": row["revision"], "board": json.loads(row["draft"])}
    return {"main": side(main), "branch": side(branch), "known_start": bool(branch["base"]),
            "questions": result.questions, "renamed": result.renamed}


@router.post("")
def merge_into_main(project_id: InPath, branch_id: InPath, body: Merge, user: User):
    with connect(write=True) as db:
        project = access(db, project_id, user, "owner")
        main, branch = both(db, project_id, branch_id)
        if (main["revision"], branch["revision"]) != (body.main, body.branch):
            raise HTTPException(409, CHANGED)
        result = merged(main, branch, body.picks)
        if {q["item"] for q in result.questions} != set(body.picks):
            raise HTTPException(400, "Choose one of the two for everything that differs. Nothing was merged.")
        board = checked(result.board)
        version = add_version(db, project_id, main["id"], f"Before merging {branch['name']}"[:80],
                              "Saved automatically.", main["draft"], user)
        db.execute("UPDATE branches SET draft = ?, revision = revision + 1 WHERE id = ?", (board, main["id"]))
        # Main now has all of the branch. A part that got another name has it on the branch too:
        # under its old name, its later changes would go to main's part.
        now = stored(Board.model_validate(result.branch)) if result.renamed else branch["draft"]
        db.execute("UPDATE branches SET draft = ?, base = ?, merged = ?, revision = revision + ? WHERE id = ?",
                   (now, now, version, int(bool(result.renamed)), branch["id"]))
        set_opened(db, project, user, main["id"])
        touch(db, project_id)
        done = {"project": view(db, project, main["id"]), "renamed": result.renamed, "dropped": result.dropped}
    notices.changed(project_id, main["id"], f"{user['name']} merged “{branch['name']}” into this branch.")
    if result.renamed:
        notices.changed(project_id, branch["id"], f"{user['name']} merged this branch. " + ", ".join(
            f"{was} is now {name}" for was, name in result.renamed.items()) + ".")
    return done
