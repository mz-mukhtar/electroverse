"""The attempt log for the study. Off unless the server has ENABLE_ATTEMPT_LOG=1
and the signed-in student has switched it on as well.

One row is a user, a time, a lab or project, check or run, and error codes.
No circuit and nothing typed.
"""

import os
import time
from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import AfterValidator, Field

from .accounts import User, not_kept, same_origin
from .codes import CODES
from .db import connect
from .limits import RateLimit, take_turn
from .schema import Model


def enabled() -> bool:
    return os.environ.get("ENABLE_ATTEMPT_LOG") == "1"


def a_code(value: str) -> str:
    if value not in CODES:
        raise ValueError("Unknown error code")
    return value


class Setting(Model):
    record: bool


class Attempt(Model):
    place: str = Field(pattern=r"^[A-Za-z0-9-]{1,48}$")  # an experiment, "open" or "project-7": no free text
    action: Literal["check", "run"]
    codes: list[Annotated[str, AfterValidator(a_code)]] = Field(max_length=len(CODES))


# So that one account cannot fill the disk.
_limit = RateLimit(120, 60)

router = APIRouter(dependencies=[Depends(same_origin), Depends(not_kept)])


@router.get("/api/account/study")
def setting(user: User):
    return {"record": bool(user["record_attempts"])}


@router.put("/api/account/study")
def change_setting(body: Setting, user: User):
    with connect() as db:
        db.execute("UPDATE users SET record_attempts = ? WHERE id = ?", (int(body.record), user["id"]))
    return {"record": body.record}


@router.post("/api/attempts")
def record(body: Attempt, user: User):
    if not enabled():
        return {"recorded": False}
    take_turn([(_limit, str(user["id"]))], "Too many attempts to record.")
    with connect() as db:
        # The student's switch is read in the same statement, so that switching off takes effect at once.
        added = db.execute(
            "INSERT INTO attempts (user_id, at, place, action, codes) "
            "SELECT id, ?, ?, ?, ? FROM users WHERE id = ? AND record_attempts = 1",
            (int(time.time()), body.place, body.action, ",".join(body.codes), user["id"]))
        return {"recorded": bool(added.rowcount)}
