"""Classes: an instructor, the students who joined by a link, assignments and what is handed in.

Every route on a class goes through class_of(). To anyone who is not in it, a
class does not exist. A student gets their own work and nothing about the
others: not their names, not how many there are. The reference circuit of an
assignment goes to the instructor only.
"""

import json
import secrets
import time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import AfterValidator, Field

from .accounts import User, digest, not_kept, same_origin
from .db import connect
from .members import INVITE_SECONDS, Token, limit
from .projects import Id, InPath, Text, Title, access, missing, version_of
from .public import must_be_checkable
from .schema import Model

MAX_STUDENTS = 200
MAX_ASSIGNMENTS = 50
MAX_CLASSES = 50  # of one instructor. Not asked for: without it the other limits could be got round
LINK_OFF = "This link has expired or was switched off. Ask your instructor for a new one."
ONLY_INSTRUCTORS = "Only instructors can do that. Whoever runs this site gives accounts that role."


class NewClass(Model):
    name: Title


class Saved(Model):
    """A saved version of a project."""
    project: Id
    version: Id


class NewAssignment(Model):
    title: Title
    instructions: Annotated[Text, AfterValidator(str.strip)]
    due_at: Annotated[int, Field(ge=0, le=2**40)] | None = None
    reference: Saved | None = None


class Review(Model):
    revision: Id  # of the submission that was read
    feedback: Annotated[Text, AfterValidator(str.strip)]
    mark: Annotated[int, Field(ge=0, le=100)] | None = None


router = APIRouter(dependencies=[Depends(same_origin), Depends(not_kept)])


def class_of(db, class_id: int, user, needs: str = "student") -> dict:
    """The class, with this person's role in it, or 404. A student who asks for what is the instructor's gets 403."""
    row = db.execute("SELECT classes.*, users.name AS instructor FROM classes JOIN users ON users.id = user_id WHERE classes.id = ?",
                     (class_id,)).fetchone()
    if row and row["user_id"] == user["id"]:
        if not user["instructor"]:
            raise HTTPException(403, ONLY_INSTRUCTORS)  # the role was taken away
        return {**dict(row), "role": "instructor"}
    if not row or not db.execute("SELECT 1 FROM students WHERE class_id = ? AND user_id = ?", (class_id, user["id"])).fetchone():
        raise missing("class")
    if needs == "instructor":
        raise HTTPException(403, "Only the instructor of this class can do that.")
    return {**dict(row), "role": "student"}


def assignment_of(db, class_id: int, assignment_id: int):
    row = db.execute("SELECT * FROM assignments WHERE id = ? AND class_id = ?", (assignment_id, class_id)).fetchone()
    if not row:
        raise missing("assignment")
    return row


SUBMISSIONS = ("SELECT submissions.*, due_at, class_id, users.name AS by FROM submissions "
               "JOIN assignments ON assignments.id = assignment_id JOIN users ON users.id = submissions.user_id ")


def outline(row) -> dict | None:
    """A submission without its board."""
    return row and {
        "id": row["id"], "title": row["title"], "revision": row["revision"], "submitted_at": row["submitted_at"],
        "late": row["due_at"] is not None and row["submitted_at"] > row["due_at"],
        "reviewed_at": row["reviewed_at"], "feedback": row["feedback"], "mark": row["mark"]}


def described(row) -> dict:
    return {key: row[key] for key in ("id", "title", "instructions", "due_at")}


# ---- Classes ----

@router.get("/api/classes")
def list_classes(user: User):
    with connect() as db:
        teaching = db.execute(
            "SELECT id, name, (SELECT COUNT(*) FROM students WHERE class_id = classes.id) AS students, "
            "(SELECT COUNT(*) FROM submissions JOIN assignments ON assignments.id = assignment_id "
            "WHERE class_id = classes.id AND reviewed_at IS NULL) AS waiting FROM classes WHERE user_id = ? ORDER BY id DESC",
            (user["id"],)) if user["instructor"] else []
        attending = db.execute(
            "SELECT classes.id, classes.name, users.name AS instructor FROM students JOIN classes ON classes.id = class_id "
            "JOIN users ON users.id = classes.user_id WHERE students.user_id = ? ORDER BY classes.id DESC", (user["id"],))
        return {"teaching": [dict(row) for row in teaching], "attending": [dict(row) for row in attending]}


@router.post("/api/classes", status_code=201)
def create(body: NewClass, user: User):
    if not user["instructor"]:
        raise HTTPException(403, ONLY_INSTRUCTORS)
    with connect(write=True) as db:
        [count] = db.execute("SELECT COUNT(*) FROM classes WHERE user_id = ?", (user["id"],)).fetchone()
        if count >= MAX_CLASSES:
            raise HTTPException(400, f"You have {MAX_CLASSES} classes, the most there can be. Delete one first.")
        class_id = db.execute("INSERT INTO classes (user_id, name, created_at) VALUES (?, ?, ?)",
                              (user["id"], body.name, int(time.time()))).lastrowid
        return view(db, class_of(db, class_id, user), user)


def view(db, group: dict, user) -> dict:
    shown = {key: group[key] for key in ("id", "name", "instructor", "role")}
    assignments = db.execute("SELECT * FROM assignments WHERE class_id = ? ORDER BY id DESC", (group["id"],)).fetchall()
    if group["role"] == "student":
        mine = {row["assignment_id"]: outline(row) for row in db.execute(
            SUBMISSIONS + "WHERE class_id = ? AND submissions.user_id = ?", (group["id"], user["id"]))}
        return {**shown, "you": user["id"], "assignments": [{**described(a), "submission": mine.get(a["id"])} for a in assignments]}
    invite = db.execute("SELECT expires_at FROM class_invites WHERE class_id = ? AND expires_at > ?",
                        (group["id"], int(time.time()))).fetchone()
    counts = {row["id"]: dict(row) for row in db.execute(
        "SELECT assignment_id AS id, COUNT(*) AS submitted, COUNT(reviewed_at) AS reviewed FROM submissions "
        "JOIN assignments ON assignments.id = assignment_id WHERE class_id = ? GROUP BY assignment_id", (group["id"],))}
    return {**shown, "invite": dict(invite) if invite else None, "students": students_of(db, group["id"]),
            "assignments": [{**described(a), "reference": a["reference"] is not None,
                             "submitted": counts.get(a["id"], {}).get("submitted", 0),
                             "reviewed": counts.get(a["id"], {}).get("reviewed", 0)} for a in assignments]}


def students_of(db, class_id: int) -> list[dict]:
    """For the instructor: who is in the class, by name."""
    return [dict(row) for row in db.execute(
        "SELECT users.id, users.name, email, joined_at FROM students JOIN users ON users.id = user_id "
        "WHERE class_id = ? ORDER BY users.name COLLATE NOCASE, users.id", (class_id,))]


@router.get("/api/classes/{class_id}")
def read(class_id: InPath, user: User):
    with connect() as db:
        db.execute("BEGIN")
        return view(db, class_of(db, class_id, user), user)


@router.delete("/api/classes/{class_id}")
def delete(class_id: InPath, user: User):
    """With its assignments and everything handed in."""
    with connect(write=True) as db:
        class_of(db, class_id, user, "instructor")
        db.execute("DELETE FROM classes WHERE id = ?", (class_id,))
    return {"deleted": True}


# ---- Joining and leaving ----

@router.post("/api/classes/{class_id}/invite", status_code=201)
def invite(class_id: InPath, user: User):
    """A new link. It replaces the one there was."""
    token = secrets.token_urlsafe(32)
    with connect(write=True) as db:
        group = class_of(db, class_id, user, "instructor")
        db.execute("INSERT OR REPLACE INTO class_invites (class_id, token_hash, expires_at) VALUES (?, ?, ?)",
                   (class_id, digest(token), int(time.time()) + INVITE_SECONDS))
        return {**view(db, group, user), "token": token}


@router.delete("/api/classes/{class_id}/invite")
def switch_off(class_id: InPath, user: User):
    with connect(write=True) as db:
        group = class_of(db, class_id, user, "instructor")
        db.execute("DELETE FROM class_invites WHERE class_id = ?", (class_id,))
        return view(db, group, user)


def invited(db, body: Token, user) -> tuple[dict, bool]:
    """The class of a link, and whether this person is in it already."""
    row = db.execute(
        "SELECT classes.id, classes.name, classes.user_id, users.name AS instructor FROM class_invites JOIN classes ON classes.id = class_id "
        "JOIN users ON users.id = classes.user_id WHERE token_hash = ? AND expires_at > ?", (digest(body.token), int(time.time()))).fetchone()
    if not row:
        raise HTTPException(404, LINK_OFF)
    inside = row["user_id"] == user["id"] or db.execute(
        "SELECT 1 FROM students WHERE class_id = ? AND user_id = ?", (row["id"], user["id"])).fetchone()
    return dict(row), bool(inside)


@router.post("/api/class-invites/look")
def look(body: Token, user: User, request: Request):
    """What a link leads to. Nothing is joined by looking."""
    limit(request, user)
    with connect() as db:
        group, inside = invited(db, body, user)
        return {"class": group["name"], "instructor": group["instructor"], "member": group["id"] if inside else None}


@router.post("/api/class-invites/join")
def join(body: Token, user: User, request: Request):
    limit(request, user)
    with connect(write=True) as db:
        group, inside = invited(db, body, user)
        if not inside:
            [count] = db.execute("SELECT COUNT(*) FROM students WHERE class_id = ?", (group["id"],)).fetchone()
            if count >= MAX_STUDENTS:
                raise HTTPException(400, f"This class has {MAX_STUDENTS} students, the most it can have.")
            db.execute("INSERT INTO students (class_id, user_id, joined_at) VALUES (?, ?, ?)", (group["id"], user["id"], int(time.time())))
    return {"id": group["id"]}


@router.delete("/api/classes/{class_id}/students/{student_id}")
def remove(class_id: InPath, student_id: InPath, user: User):
    """A student leaves, or the instructor removes one. What was handed in stays with the class."""
    with connect(write=True) as db:
        leaving = student_id == user["id"]
        group = class_of(db, class_id, user, "student" if leaving else "instructor")
        if not db.execute("DELETE FROM students WHERE class_id = ? AND user_id = ?", (class_id, student_id)).rowcount:
            raise missing("student")
        if leaving:
            return {"left": True}
        # Otherwise the link that let them in would let them straight back.
        db.execute("DELETE FROM class_invites WHERE class_id = ?", (class_id,))
        return view(db, group, user)


# ---- Assignments ----

@router.post("/api/classes/{class_id}/assignments", status_code=201)
def assign(class_id: InPath, body: NewAssignment, user: User):
    reference = None
    if body.reference:
        with connect() as db:
            class_of(db, class_id, user, "instructor")
            access(db, body.reference.project, user, "owner")
            board = version_of(db, body.reference.project, body.reference.version)["board"]
        must_be_checkable(board, "A reference circuit")  # outside the transaction: it is simulated
        reference = json.dumps({key: value for key, value in json.loads(board).items() if key != "docs"}, ensure_ascii=False)
    with connect(write=True) as db:
        group = class_of(db, class_id, user, "instructor")
        [count] = db.execute("SELECT COUNT(*) FROM assignments WHERE class_id = ?", (class_id,)).fetchone()
        if count >= MAX_ASSIGNMENTS:
            raise HTTPException(400, f"This class has {MAX_ASSIGNMENTS} assignments, the most it can have. Delete one first.")
        db.execute("INSERT INTO assignments (class_id, title, instructions, due_at, reference, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                   (class_id, body.title, body.instructions, body.due_at, reference, int(time.time())))
        return view(db, group, user)


@router.get("/api/classes/{class_id}/assignments/{assignment_id}")
def read_assignment(class_id: InPath, assignment_id: InPath, user: User):
    """For the instructor: every student, and what each has handed in. Those who left are there if they had."""
    with connect() as db:
        db.execute("BEGIN")
        group = class_of(db, class_id, user, "instructor")
        assignment = assignment_of(db, class_id, assignment_id)
        done = {row["user_id"]: row for row in db.execute(SUBMISSIONS + "WHERE assignment_id = ?", (assignment_id,))}
        here = students_of(db, class_id)
        gone = db.execute("SELECT users.id, users.name, email FROM submissions JOIN users ON users.id = user_id WHERE assignment_id = ? "
                          "AND user_id NOT IN (SELECT user_id FROM students WHERE class_id = ?) ORDER BY users.name COLLATE NOCASE",
                          (assignment_id, class_id))
        people = [*({**s, "left": False} for s in here), *({**dict(s), "left": True} for s in gone)]
        return {**described(assignment), "reference": assignment["reference"] is not None, "class": {"id": class_id, "name": group["name"]},
                "students": [{"id": p["id"], "name": p["name"], "email": p["email"], "left": p["left"],
                              "submission": outline(done.get(p["id"]))} for p in people]}


@router.delete("/api/classes/{class_id}/assignments/{assignment_id}")
def delete_assignment(class_id: InPath, assignment_id: InPath, user: User):
    with connect(write=True) as db:
        group = class_of(db, class_id, user, "instructor")
        assignment_of(db, class_id, assignment_id)
        db.execute("DELETE FROM assignments WHERE id = ?", (assignment_id,))
        return view(db, group, user)


@router.get("/api/classes/{class_id}/assignments/{assignment_id}/circuits")
def circuits(class_id: InPath, assignment_id: InPath, user: User):
    """The circuits that were handed in and the reference, for the instructor's browser to look for common errors."""
    with connect() as db:
        db.execute("BEGIN")
        class_of(db, class_id, user, "instructor")
        reference = assignment_of(db, class_id, assignment_id)["reference"]
        boards = [json.loads(row["board"]) for row in db.execute("SELECT board FROM submissions WHERE assignment_id = ?", (assignment_id,))]
    return {"reference": json.loads(reference) if reference else None,
            "circuits": [{key: value for key, value in board.items() if key != "docs"} for board in boards]}


# ---- Handing in and reviewing ----

@router.put("/api/classes/{class_id}/assignments/{assignment_id}/submission")
def submit(class_id: InPath, assignment_id: InPath, body: Saved, user: User):
    """Keeps a copy of a saved version, in place of an earlier one that nobody has reviewed yet."""
    with connect(write=True) as db:
        group = class_of(db, class_id, user)
        if group["role"] != "student":
            raise HTTPException(403, "Only the students of this class hand in work.")
        assignment_of(db, class_id, assignment_id)
        project = access(db, body.project, user, "editor")
        board = version_of(db, body.project, body.version)["board"]
        done = db.execute(
            "INSERT INTO submissions (assignment_id, user_id, title, board, revision, submitted_at) VALUES (?, ?, ?, ?, 1, ?) "
            "ON CONFLICT (assignment_id, user_id) DO UPDATE SET title = excluded.title, board = excluded.board, "
            "revision = revision + 1, submitted_at = excluded.submitted_at WHERE reviewed_at IS NULL",
            (assignment_id, user["id"], project["name"], board, int(time.time())))
        if not done.rowcount:
            raise HTTPException(400, "Your work has been reviewed, so it can no longer be replaced.")
        return view(db, group, user)


def submission_of(db, group: dict, submission_id: int, user):
    """Anyone's for the instructor, and their own for a student."""
    row = db.execute(SUBMISSIONS + "WHERE submissions.id = ? AND class_id = ?", (submission_id, group["id"])).fetchone()
    if not row or (group["role"] == "student" and row["user_id"] != user["id"]):
        raise missing("submission")
    return row


def in_full(db, group: dict, row) -> dict:
    assignment = described(assignment_of(db, group["id"], row["assignment_id"]))
    return {**outline(row), "by": row["by"], "role": group["role"], "board": json.loads(row["board"]),
            "assignment": assignment, "class": {"id": group["id"], "name": group["name"]}}


@router.get("/api/classes/{class_id}/submissions/{submission_id}")
def read_submission(class_id: InPath, submission_id: InPath, user: User):
    with connect() as db:
        db.execute("BEGIN")
        group = class_of(db, class_id, user)
        return in_full(db, group, submission_of(db, group, submission_id, user))


@router.put("/api/classes/{class_id}/submissions/{submission_id}/review")
def review(class_id: InPath, submission_id: InPath, body: Review, user: User):
    """Feedback, and a mark if there is one. Both can be changed later."""
    with connect(write=True) as db:
        group = class_of(db, class_id, user, "instructor")
        row = submission_of(db, group, submission_id, user)
        if row["revision"] != body.revision:
            raise HTTPException(409, "The student has handed in a newer version meanwhile. Load it before you review.")
        db.execute("UPDATE submissions SET feedback = ?, mark = ?, reviewed_at = ? WHERE id = ?",
                   (body.feedback, body.mark, int(time.time()), submission_id))
        return in_full(db, group, submission_of(db, group, submission_id, user))
