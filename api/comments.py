"""Comments on the versions of a project. Plain text, for every member to read and write."""

import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import AfterValidator

from . import notices
from .accounts import User, not_kept, same_origin
from .db import connect
from .limits import RateLimit, take_turn
from .projects import InPath, access, encodable, missing, version_of
from .schema import Model

MAX_COMMENTS = 200  # on one version
MAX_LENGTH = 2000


def plain_text(most: int):
    def check(value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Write something first.")
        if len(value) > most:
            raise ValueError(f"Use at most {most} characters.")
        return encodable(value)
    return check


class NewComment(Model):
    text: Annotated[str, AfterValidator(plain_text(MAX_LENGTH))]


def new_limit() -> RateLimit:
    return RateLimit(20, 60)


_limit = new_limit()

router = APIRouter(prefix="/api/projects/{project_id}/versions/{version_id}/comments",
                   dependencies=[Depends(same_origin), Depends(not_kept)])


def listed(db, version_id: int, user) -> dict:
    rows = db.execute(
        "SELECT comments.id, users.name AS by, user_id = ? AS mine, text, comments.created_at FROM comments "
        "JOIN users ON users.id = comments.user_id WHERE version_id = ? ORDER BY comments.id", (user["id"], version_id))
    return {"comments": [{**dict(row), "mine": bool(row["mine"])} for row in rows]}


@router.get("")
def read(project_id: InPath, version_id: InPath, user: User):
    with connect() as db:
        access(db, project_id, user)
        version_of(db, project_id, version_id)
        return listed(db, version_id, user)


@router.post("", status_code=201)
def add(project_id: InPath, version_id: InPath, body: NewComment, user: User):
    with connect(write=True) as db:
        access(db, project_id, user)
        version_of(db, project_id, version_id)
        [count] = db.execute("SELECT COUNT(*) FROM comments WHERE version_id = ?", (version_id,)).fetchone()
        if count >= MAX_COMMENTS:
            raise HTTPException(400, f"This version has {MAX_COMMENTS} comments, the most it can hold.")
        take_turn([(_limit, str(user["id"]))], "Too many comments at once. Wait a minute and try again.")
        db.execute("INSERT INTO comments (version_id, user_id, text, created_at) VALUES (?, ?, ?, ?)",
                   (version_id, user["id"], body.text, int(time.time())))
        now = listed(db, version_id, user)
    notices.changed(project_id)
    return now


@router.delete("/{comment_id}")
def delete(project_id: InPath, version_id: InPath, comment_id: InPath, user: User):
    """By whoever wrote it, or the project's owner."""
    with connect(write=True) as db:
        project = access(db, project_id, user)
        version_of(db, project_id, version_id)
        comment = db.execute("SELECT user_id FROM comments WHERE id = ? AND version_id = ?", (comment_id, version_id)).fetchone()
        if not comment:
            raise missing("comment")
        if comment["user_id"] != user["id"] and project["role"] != "owner":
            raise HTTPException(403, "Only its author or the project's owner can delete a comment.")
        db.execute("DELETE FROM comments WHERE id = ?", (comment_id,))
        now = listed(db, version_id, user)
    notices.changed(project_id)
    return now
