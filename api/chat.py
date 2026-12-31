"""One chat for each project, for all its members. Plain text."""

import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import AfterValidator

from . import notices
from .accounts import User, not_kept, same_origin
from .comments import plain_text
from .db import connect
from .limits import RateLimit, take_turn
from .projects import Id, InPath, access, missing
from .schema import Model

MAX_LENGTH = 1000
PAGE = 100  # shown at first, and each time older ones are asked for
KEPT = 500


class NewMessage(Model):
    text: Annotated[str, AfterValidator(plain_text(MAX_LENGTH))]


class Read(Model):
    message: Id


def new_limit() -> RateLimit:
    return RateLimit(20, 30)


_limit = new_limit()

router = APIRouter(prefix="/api/projects/{project_id}/chat", dependencies=[Depends(same_origin), Depends(not_kept)])

# What an admin has hidden never leaves the server.
MESSAGES = ("SELECT messages.id, user_id AS user, users.name AS by, CASE WHEN hidden_at IS NULL THEN text ELSE '' END AS text, "
            "messages.created_at, hidden_at IS NOT NULL AS hidden FROM messages "
            "JOIN users ON users.id = user_id WHERE project_id = ? ")


def said(row) -> dict:
    return {**dict(row), "hidden": bool(row["hidden"])}


def message_of(db, project_id: int, message_id: int) -> dict:
    row = db.execute(MESSAGES + "AND messages.id = ?", (project_id, message_id)).fetchone()
    if not row:
        raise missing("message")
    return said(row)


def unread(db, project_id: int, user_id: int) -> int:
    return db.execute(
        "SELECT COUNT(*) FROM messages WHERE project_id = :project AND user_id != :me AND id > COALESCE("
        "(SELECT message_id FROM chat_read WHERE project_id = :project AND user_id = :me), 0)",
        {"project": project_id, "me": user_id}).fetchone()[0]


@router.get("")
def read(project_id: InPath, user: User, before: Annotated[int, Query(ge=1, le=2**62)] = 2**62):
    """The last hundred, or the hundred before one of them, oldest first."""
    with connect() as db:
        access(db, project_id, user)
        rows = db.execute(MESSAGES + "AND messages.id < ? ORDER BY messages.id DESC LIMIT ?",
                          (project_id, before, PAGE + 1)).fetchall()
        return {"messages": [said(row) for row in reversed(rows[:PAGE])], "older": len(rows) > PAGE,
                "unread": unread(db, project_id, user["id"])}


@router.post("", status_code=201)
def say(project_id: InPath, body: NewMessage, user: User):
    with connect(write=True) as db:
        access(db, project_id, user)
        take_turn([(_limit, str(user["id"]))], "Too many messages at once. Wait a moment and try again.")
        message_id = db.execute("INSERT INTO messages (project_id, user_id, text, created_at) VALUES (?, ?, ?, ?)",
                                (project_id, user["id"], body.text, int(time.time()))).lastrowid
        db.execute("DELETE FROM messages WHERE project_id = ? AND id <= (SELECT id FROM messages WHERE project_id = ? "
                   "ORDER BY id DESC LIMIT 1 OFFSET ?)", (project_id, project_id, KEPT))
        message = message_of(db, project_id, message_id)
    notices.tell(project_id, {"type": "chat", "message": message})
    return message


@router.put("/read")
def mark_read(project_id: InPath, body: Read, user: User):
    with connect(write=True) as db:
        access(db, project_id, user)
        db.execute("INSERT INTO chat_read (project_id, user_id, message_id) VALUES (?, ?, ?) ON CONFLICT DO UPDATE "
                   "SET message_id = MAX(message_id, excluded.message_id)", (project_id, user["id"], body.message))
        return {"unread": unread(db, project_id, user["id"])}


@router.delete("/{message_id}")
def delete(project_id: InPath, message_id: InPath, user: User):
    """By whoever wrote it, or the project's owner."""
    with connect(write=True) as db:
        project = access(db, project_id, user)
        message = db.execute("SELECT user_id FROM messages WHERE id = ? AND project_id = ?", (message_id, project_id)).fetchone()
        if not message:
            raise missing("message")
        if message["user_id"] != user["id"] and project["role"] != "owner":
            raise HTTPException(403, "Only its author or the project's owner can delete a message.")
        db.execute("DELETE FROM messages WHERE id = ?", (message_id,))
    notices.tell(project_id, {"type": "unchat", "id": message_id})
    return {"deleted": True}
