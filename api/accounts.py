"""Accounts: sign up, sign in, sign out, the current user and changing the password.

A session is a random token in a cookie. Only the token's SHA-256 is stored, so
the database does not hold anything that signs a person in.
"""

import hashlib
import hmac
import os
import re
import secrets
import sqlite3
import threading
import time
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import AfterValidator, BaseModel

from .db import connect
from .limits import RateLimit, client_of, take_turn

COOKIE = "session"
SESSION_SECONDS = 30 * 24 * 3600
# scrypt with 16 MiB of memory, five times over (an OWASP-listed setting).
N, R, P = 2**14, 8, 5
MIN_PASSWORD, MAX_PASSWORD = 8, 256
WRONG = "Wrong email or password."
TOO_MANY = "Too many attempts. Wait a few minutes and try again."
EMAIL = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")

# Bounds the memory that many sign-ins at once can take.
_hashing = threading.BoundedSemaphore(4)


def scrypt(password: str, salt: bytes, n: int, r: int, p: int) -> str:
    with _hashing:
        return hashlib.scrypt(password.encode(), salt=salt, n=n, r=r, p=p, dklen=32).hex()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    return f"scrypt${N}${R}${P}${salt.hex()}${scrypt(password, salt, N, R, P)}"


def password_matches(password: str, stored: str | None) -> bool:
    if not stored:
        # No such account, or one with no password: take as long as a real check.
        scrypt(password, bytes(16), N, R, P)
        return False
    _, n, r, p, salt, expected = stored.split("$")
    return hmac.compare_digest(scrypt(password, bytes.fromhex(salt), int(n), int(r), int(p)), expected)


def new_limits():
    """(per address, per email) for each action. A whole class may share one address."""
    return {
        "signin": (RateLimit(100, 900), RateLimit(10, 900)),
        "signup": (RateLimit(100, 3600), RateLimit(5, 3600)),
        "password": (RateLimit(100, 900), RateLimit(10, 900)),
    }


_limits = new_limits()


def limit(action: str, request: Request, email: str) -> None:
    per_address, per_email = _limits[action]
    take_turn([(per_address, client_of(request)), (per_email, email)], TOO_MANY)


def same_origin(request: Request) -> None:
    """Refuses what another site's page sends. Browsers set both headers themselves."""
    site = request.headers.get("sec-fetch-site")
    if site == "same-origin":
        return
    origin = request.headers.get("origin")
    host = request.headers.get("host", "").lower()
    if site not in (None, "none") or (origin is not None and urlsplit(origin).netloc.lower() != host):
        raise HTTPException(403, "This request came from another site.")


def printable(value: str) -> str:
    if not value.isprintable():
        raise ValueError("Remove the characters that cannot be shown.")
    return value


def a_name(value: str) -> str:
    value = " ".join(value.split())
    if not 1 <= len(value) <= 80:
        raise ValueError("Enter your name, in at most 80 characters.")
    return printable(value)


def typed_email(value: str) -> str:
    """As typed at sign-in: whatever matches no account is simply wrong."""
    value = value.strip().lower()
    if len(value) > 254:
        raise ValueError("Enter a valid email address.")
    return printable(value)


def an_email(value: str) -> str:
    value = typed_email(value)
    if not EMAIL.fullmatch(value):
        raise ValueError("Enter a valid email address.")
    return value


def typed_password(value: str) -> str:
    if len(value) > MAX_PASSWORD:
        raise ValueError(f"Use at most {MAX_PASSWORD} characters.")
    value.encode()  # half a surrogate pair cannot be hashed
    return value


def a_password(value: str) -> str:
    if len(value) < MIN_PASSWORD:
        raise ValueError(f"Use a password of at least {MIN_PASSWORD} characters.")
    return typed_password(value)


class SignUp(BaseModel):
    name: Annotated[str, AfterValidator(a_name)]
    email: Annotated[str, AfterValidator(an_email)]
    password: Annotated[str, AfterValidator(a_password)]


class SignIn(BaseModel):
    email: Annotated[str, AfterValidator(typed_email)]
    password: Annotated[str, AfterValidator(typed_password)]


class NewPassword(BaseModel):
    current: Annotated[str, AfterValidator(typed_password)]
    new: Annotated[str, AfterValidator(a_password)]


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def cookie_secure() -> bool:
    return os.environ.get("COOKIE_SECURE") == "1"


def start_session(db: sqlite3.Connection, user: sqlite3.Row, request: Request, response: Response) -> None:
    """Signs this browser in, if the password has not changed since `user` was read."""
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    old = request.cookies.get(COOKIE, "")
    db.execute("DELETE FROM sessions WHERE expires_at <= ? OR token_hash = ?", (now, digest(old)))
    added = db.execute(
        "INSERT INTO sessions (token_hash, user_id, expires_at) "
        "SELECT ?, id, ? FROM users WHERE id = ? AND password_hash = ?",
        (digest(token), now + SESSION_SECONDS, user["id"], user["password_hash"]))
    if not added.rowcount:
        raise HTTPException(401, WRONG)
    response.set_cookie(COOKIE, token, max_age=SESSION_SECONDS, path="/", httponly=True, samesite="lax",
                        secure=cookie_secure())


def signed_in(request: Request) -> sqlite3.Row | None:
    token = request.cookies.get(COOKIE)
    if not token:
        return None
    with connect() as db:
        return db.execute(
            "SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id "
            "WHERE token_hash = ? AND expires_at > ?", (digest(token), int(time.time()))).fetchone()


def current_user(request: Request) -> sqlite3.Row:
    """For routes that need someone signed in."""
    user = signed_in(request)
    if not user:
        raise HTTPException(401, "Sign in first.")
    return user


User = Annotated[sqlite3.Row, Depends(current_user)]


ROLES = ("admin", "instructor")  # columns of users, set only by roles.py


def shown(user: sqlite3.Row | None) -> dict:
    """The account, for its own owner. A role is named only by those who have it."""
    if not user:
        return {"user": None}
    return {"user": {"name": user["name"], "email": user["email"], **{role: True for role in ROLES if user[role]}}}


def not_kept(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(prefix="/api/account", dependencies=[Depends(same_origin), Depends(not_kept)])


@router.get("/me")
def me(request: Request):
    return shown(signed_in(request))


@router.post("/signup", status_code=201)
def sign_up(body: SignUp, request: Request, response: Response):
    limit("signup", request, body.email)
    password_hash = hash_password(body.password)
    with connect() as db:
        try:
            db.execute("INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
                       (body.name, body.email, password_hash, int(time.time())))
        except sqlite3.IntegrityError:
            raise HTTPException(409, "There is already an account with this email.") from None
        user = db.execute("SELECT * FROM users WHERE email = ?", (body.email,)).fetchone()
        start_session(db, user, request, response)
    return shown(user)


@router.post("/signin")
def sign_in(body: SignIn, request: Request, response: Response):
    limit("signin", request, body.email)
    with connect() as db:
        user = db.execute("SELECT * FROM users WHERE email = ?", (body.email,)).fetchone()
    # Checked outside the database block, which would otherwise hold it for the whole hash.
    if not password_matches(body.password, user["password_hash"] if user else None):
        raise HTTPException(401, WRONG)
    with connect() as db:
        start_session(db, user, request, response)
    return shown(user)


@router.post("/signout")
def sign_out(request: Request, response: Response):
    token = request.cookies.get(COOKIE)
    if token:
        with connect() as db:
            db.execute("DELETE FROM sessions WHERE token_hash = ?", (digest(token),))
    response.delete_cookie(COOKIE, path="/", httponly=True, samesite="lax", secure=cookie_secure())
    return shown(None)


@router.post("/password")
def change_password(body: NewPassword, user: User, request: Request, response: Response):
    limit("password", request, user["email"])
    if not password_matches(body.current, user["password_hash"]):
        raise HTTPException(400, "The current password is wrong.")
    new_hash = hash_password(body.new)
    with connect() as db:
        changed = db.execute("UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?",
                             (new_hash, user["id"], user["password_hash"]))
        if not changed.rowcount:  # reset or changed meanwhile
            raise HTTPException(400, "The current password is wrong.")
        # Every other browser is signed out; this one gets a new session.
        db.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
        user = db.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        start_session(db, user, request, response)
    return shown(user)
