"""Reports on what others can see, and what an admin does about them.

An admin sees what was reported and no more: a public project as everyone saw
it, or one chat message with a few around it. To everyone else the routes under
/api/admin do not exist.
"""

import time
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import AfterValidator

from . import notices
from .accounts import User, not_kept, same_origin, signed_in
from .chat import message_of
from .comments import plain_text
from .db import connect
from .limits import RateLimit, take_turn
from .projects import InPath, access, missing
from .public import PUBLISHED, in_full, published
from .schema import Model

AROUND = 3  # messages shown before and after a reported one
SHOWN = 200  # the most of each list on the admin page


class Report(Model):
    reason: Annotated[str, AfterValidator(plain_text(300))]


class Decision(Model):
    action: Literal["hide", "unhide", "dismiss"]


def new_limit() -> RateLimit:
    return RateLimit(10, 3600)


_limit = new_limit()

router = APIRouter()
reporting = APIRouter(dependencies=[Depends(same_origin), Depends(not_kept)])


# ---- Reporting ----

def add_report(db, user, project_id: int, message_id: int | None, title: str, reason: str) -> dict:
    if db.execute("SELECT 1 FROM reports WHERE user_id = ? AND project_id = ? AND message_id IS ?",
                  (user["id"], project_id, message_id)).fetchone():
        raise HTTPException(400, "You have already reported this. An admin will look at it.")
    take_turn([(_limit, str(user["id"]))], "You have reported a lot in the last hour. Try again later.")
    db.execute("INSERT INTO reports (user_id, project_id, message_id, title, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)",
               (user["id"], project_id, message_id, title, reason, int(time.time())))
    return {"reported": True}


@reporting.post("/api/public/{project_id}/report", status_code=201)
def report_project(project_id: InPath, body: Report, user: User):
    with connect(write=True) as db:
        row = published(db, project_id, user)
        if row["user_id"] == user["id"]:
            raise HTTPException(400, "This project is your own. You can unpublish it.")
        return add_report(db, user, project_id, None, row["title"], body.reason)


@reporting.post("/api/projects/{project_id}/chat/{message_id}/report", status_code=201)
def report_message(project_id: InPath, message_id: InPath, body: Report, user: User):
    with connect(write=True) as db:
        access(db, project_id, user)
        message = message_of(db, project_id, message_id)
        if message["user"] == user["id"]:
            raise HTTPException(400, "This message is your own. You can delete it.")
        if message["hidden"]:
            raise HTTPException(400, "An admin has already hidden this message.")
        return add_report(db, user, project_id, message_id, f"Message by {message['by']}", body.reason)


# ---- For admins ----

def an_admin(request: Request):
    user = signed_in(request)
    if not user or not user["admin"]:
        raise HTTPException(404)  # as for an address that does not exist
    return user


Admin = Annotated[dict, Depends(an_admin)]
admins = APIRouter(prefix="/api/admin", dependencies=[Depends(an_admin), Depends(same_origin), Depends(not_kept)])


def reported(db, project_id: int, message_id: int | None = None) -> None:
    """Admins reach only what someone has reported."""
    if not db.execute("SELECT 1 FROM reports WHERE project_id = ? AND message_id IS ?", (project_id, message_id)).fetchone():
        raise missing("report")


def around(db, project_id: int, message_id: int) -> list[dict]:
    """The message as it was written, with a few before and after it."""
    messages = ("SELECT messages.id, users.name AS by, text, messages.created_at, hidden_at IS NOT NULL AS hidden FROM messages "
                "JOIN users ON users.id = user_id WHERE project_id = ? AND messages.id ")
    before = db.execute(messages + "<= ? ORDER BY messages.id DESC LIMIT ?", (project_id, message_id, AROUND + 1)).fetchall()
    after = db.execute(messages + "> ? ORDER BY messages.id LIMIT ?", (project_id, message_id, AROUND)).fetchall()
    return [{**dict(row), "hidden": bool(row["hidden"])} for row in [*reversed(before), *after]]


@admins.get("")
def overview(admin: Admin):
    with connect() as db:
        db.execute("BEGIN")
        items: dict[tuple, dict] = {}
        for row in db.execute(
                "SELECT reports.*, users.name AS by, projects.hidden_at IS NOT NULL AS hidden, "
                "reports.project_id IN (SELECT project_id FROM publications) AS public FROM reports "
                "JOIN users ON users.id = reports.user_id JOIN projects ON projects.id = reports.project_id "
                "WHERE outcome IS NULL ORDER BY reports.id LIMIT ?", (SHOWN,)):
            key = row["project_id"], row["message_id"]
            if key not in items:
                items[key] = ({"kind": "message", "id": row["message_id"], "title": row["title"], "around": around(db, *key), "reports": []}
                              if row["message_id"] else
                              {"kind": "project", "id": row["project_id"], "title": row["title"], "public": bool(row["public"]),
                               "hidden": bool(row["hidden"]), "reports": []})
            items[key]["reports"].append({"by": row["by"], "reason": row["reason"], "at": row["created_at"]})
        hidden = [dict(row) for row in db.execute(
            "SELECT 'project' AS kind, projects.id, reports.title, hidden_at FROM projects "
            "JOIN reports ON reports.project_id = projects.id AND message_id IS NULL WHERE hidden_at IS NOT NULL GROUP BY projects.id "
            "UNION ALL SELECT 'message', messages.id, reports.title || ': ' || text, hidden_at FROM messages "
            "JOIN reports ON reports.message_id = messages.id WHERE hidden_at IS NOT NULL GROUP BY messages.id "
            "ORDER BY hidden_at DESC LIMIT ?", (SHOWN,))]
        log = [dict(row) for row in db.execute(
            "SELECT at, admin, action, kind, item, title FROM moderation ORDER BY id DESC LIMIT ?", (SHOWN,))]
    return {"reports": list(items.values()), "hidden": hidden, "log": log}


@admins.get("/projects/{project_id}")
def look(project_id: InPath, admin: Admin):
    """What was public of a reported project. What its author has unpublished is private again."""
    with connect() as db:
        db.execute("BEGIN")
        reported(db, project_id)
        row = db.execute(PUBLISHED + "WHERE publications.project_id = ?", (project_id,)).fetchone()
        if not row:
            raise missing("public project")
        return {**in_full(db, row), "yours": False}


def decide(db, admin, action: str, kind: str, item: int, project_id: int, message_id: int | None) -> None:
    """Does it, settles the open reports and writes down who did it. What changes nothing is not written down."""
    reported(db, project_id, message_id)
    table = "messages" if message_id else "projects"
    title = db.execute("SELECT title FROM reports WHERE project_id = ? AND message_id IS ? ORDER BY id DESC",
                       (project_id, message_id)).fetchone()[0]
    now = int(time.time())
    done = 0
    if action == "hide":
        done += db.execute(f"UPDATE {table} SET hidden_at = ? WHERE id = ? AND hidden_at IS NULL", (now, item)).rowcount
    if action == "unhide":
        done += db.execute(f"UPDATE {table} SET hidden_at = NULL WHERE id = ? AND hidden_at IS NOT NULL", (item,)).rowcount
    else:
        done += db.execute("UPDATE reports SET outcome = ? WHERE project_id = ? AND message_id IS ? AND outcome IS NULL",
                           ("hidden" if action == "hide" else "dismissed", project_id, message_id)).rowcount
    if done:
        db.execute("INSERT INTO moderation (at, admin_id, admin, action, kind, item, title) VALUES (?, ?, ?, ?, ?, ?, ?)",
                   (now, admin["id"], admin["name"], action, kind, item, title))


@admins.post("/projects/{project_id}")
def on_project(project_id: InPath, body: Decision, admin: Admin):
    with connect(write=True) as db:
        decide(db, admin, body.action, "project", project_id, project_id, None)
    notices.changed(project_id)
    return {"done": True}


@admins.post("/messages/{message_id}")
def on_message(message_id: InPath, body: Decision, admin: Admin):
    with connect(write=True) as db:
        row = db.execute("SELECT project_id FROM messages WHERE id = ?", (message_id,)).fetchone()
        if not row:
            raise missing("report")
        decide(db, admin, body.action, "message", message_id, row["project_id"], message_id)
        message = message_of(db, row["project_id"], message_id)
    notices.tell(row["project_id"], {"type": "rechat", "message": message})
    return {"done": True}


router.include_router(reporting)
router.include_router(admins)
