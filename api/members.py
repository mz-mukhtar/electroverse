"""Who shares a project: the invite links, joining by one, roles and leaving.

Emails are not verified, so a link is the invitation. Only its token's SHA-256
is stored. The token travels in request bodies, never in an address that a
server log would keep.
"""

import secrets
import time
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import Field

from . import notices
from .accounts import TOO_MANY, User, digest, not_kept, same_origin
from .db import connect
from .limits import RateLimit, client_of, take_turn
from .projects import InPath, access, invites_of, members_of, missing
from .schema import Model

MAX_MEMBERS = 20  # besides the owner
INVITE_SECONDS = 7 * 24 * 3600
LINK_OFF = "This link has expired or was switched off. Ask the project's owner for a new one."


def new_limits():
    """(per address, per account) for looking at a link or joining. A whole class may share one address."""
    return RateLimit(300, 900), RateLimit(30, 900)


_limits = new_limits()

Role = Literal["editor", "viewer"]


class Invite(Model):
    role: Role


class Token(Model):
    token: Annotated[str, Field(min_length=1, max_length=100)]


router = APIRouter(dependencies=[Depends(same_origin), Depends(not_kept)])


def sharing(db, project: dict) -> dict:
    return {"members": members_of(db, project["id"]), "invites": invites_of(db, project)}


@router.get("/api/projects/{project_id}/members")
def list_members(project_id: InPath, user: User):
    with connect() as db:
        return sharing(db, access(db, project_id, user))


@router.post("/api/projects/{project_id}/invites", status_code=201)
def invite(project_id: InPath, body: Invite, user: User):
    """A new link for a role. It replaces the one there was."""
    token = secrets.token_urlsafe(32)
    with connect(write=True) as db:
        project = access(db, project_id, user, "owner")
        db.execute("INSERT OR REPLACE INTO invites (project_id, role, token_hash, expires_at) VALUES (?, ?, ?, ?)",
                   (project_id, body.role, digest(token), int(time.time()) + INVITE_SECONDS))
        return {**sharing(db, project), "token": token}


@router.delete("/api/projects/{project_id}/invites/{role}")
def switch_off(project_id: InPath, role: Role, user: User):
    with connect(write=True) as db:
        project = access(db, project_id, user, "owner")
        db.execute("DELETE FROM invites WHERE project_id = ? AND role = ?", (project_id, role))
        return sharing(db, project)


@router.patch("/api/projects/{project_id}/members/{member_id}")
def change_role(project_id: InPath, member_id: InPath, body: Invite, user: User):
    with connect(write=True) as db:
        project = access(db, project_id, user, "owner")
        changed = db.execute("UPDATE members SET role = ? WHERE project_id = ? AND user_id = ?",
                             (body.role, project_id, member_id))
        if not changed.rowcount:
            raise missing("member")
        now = sharing(db, project)
    notices.changed(project_id)
    return now


@router.delete("/api/projects/{project_id}/members/{member_id}")
def remove(project_id: InPath, member_id: InPath, user: User):
    """The owner removes a member, or a member leaves. Their branch and what they wrote stay."""
    with connect(write=True) as db:
        leaving = member_id == user["id"]
        project = access(db, project_id, user, "viewer" if leaving else "owner")
        if not db.execute("DELETE FROM members WHERE project_id = ? AND user_id = ?", (project_id, member_id)).rowcount:
            raise missing("member") if not leaving else HTTPException(400, "The owner cannot leave. Delete the project instead.")
        if not leaving:
            # Otherwise the link that let them in would let them straight back.
            db.execute("DELETE FROM invites WHERE project_id = ?", (project_id,))
        now = {"left": True} if leaving else sharing(db, project)
    notices.changed(project_id)
    return now


def invited(db, body: Token):
    invite = db.execute(
        "SELECT invites.role, projects.id, projects.name, projects.user_id, users.name AS owner FROM invites "
        "JOIN projects ON projects.id = invites.project_id JOIN users ON users.id = projects.user_id "
        "WHERE token_hash = ? AND expires_at > ?", (digest(body.token), int(time.time()))).fetchone()
    if not invite:
        raise HTTPException(404, LINK_OFF)
    return invite


def role_in(db, invite, user) -> str | None:
    if invite["user_id"] == user["id"]:
        return "owner"
    row = db.execute("SELECT role FROM members WHERE project_id = ? AND user_id = ?", (invite["id"], user["id"])).fetchone()
    return row and row["role"]


def limit(request: Request, user) -> None:
    per_address, per_account = _limits
    take_turn([(per_address, client_of(request)), (per_account, str(user["id"]))], TOO_MANY)


@router.post("/api/invites/look")
def look(body: Token, user: User, request: Request):
    """What a link leads to. Nothing is joined by looking."""
    limit(request, user)
    with connect() as db:
        invite = invited(db, body)
        already = role_in(db, invite, user)
        return {"project": invite["name"], "owner": invite["owner"], "role": already or invite["role"],
                "member": invite["id"] if already else None}


@router.post("/api/invites/join")
def join(body: Token, user: User, request: Request):
    limit(request, user)
    with connect(write=True) as db:
        invite = invited(db, body)
        role = role_in(db, invite, user)  # an existing member keeps the role they have
        if not role:
            [count] = db.execute("SELECT COUNT(*) FROM members WHERE project_id = ?", (invite["id"],)).fetchone()
            if count >= MAX_MEMBERS:
                raise HTTPException(400, f"This project has {MAX_MEMBERS} members, the most it can have.")
            role = invite["role"]
            db.execute("INSERT INTO members (project_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)",
                       (invite["id"], user["id"], role, int(time.time())))
    notices.changed(invite["id"])
    return {"id": invite["id"], "role": role}
