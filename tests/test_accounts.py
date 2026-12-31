"""Accounts, sessions, the limits on them, and the reset and backup commands."""

import os
import sqlite3
import subprocess
import sys
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from api import accounts, db
from api.main import app

ROOT = Path(__file__).resolve().parent.parent
PASSWORD = "correct horse"
ABEBE = {"name": "Abebe Bikila", "email": "abebe@example.com", "password": PASSWORD}


@pytest.fixture(autouse=True)
def fresh(monkeypatch, tmp_path):
    """An empty database, untouched limits and none of the settings."""
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    for name in ("COOKIE_SECURE", "TRUST_PROXY"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(accounts, "_limits", accounts.new_limits())
    return tmp_path


def browser() -> TestClient:
    return TestClient(app)


def sign_up(client, **changes):
    return client.post("/api/account/signup", json={**ABEBE, **changes})


def sign_in(client, email=ABEBE["email"], password=PASSWORD, **headers):
    return client.post("/api/account/signin", json={"email": email, "password": password}, headers=headers)


def who(client):
    return client.get("/api/account/me").json()["user"]


def rows(sql):
    with db.connect() as connection:
        return [tuple(row) for row in connection.execute(sql)]


def test_sign_up_out_and_in():
    client = browser()
    assert who(client) is None
    response = sign_up(client)
    assert response.status_code == 201, response.text
    user = {"name": "Abebe Bikila", "email": "abebe@example.com"}
    assert response.json() == {"user": user}
    assert who(client) == user
    assert client.post("/api/account/signout").json() == {"user": None}
    assert who(client) is None
    assert rows("SELECT * FROM sessions") == []
    assert sign_in(client).json() == {"user": user}
    assert who(client) == user


def test_signed_out_needs_no_database(monkeypatch, tmp_path):
    (tmp_path / "file").write_text("")
    monkeypatch.setenv("DATA_DIR", str(tmp_path / "file"))  # not a folder
    assert who(browser()) is None
    assert browser().get("/api/health").status_code == 200


def test_emails_are_lowercased_and_unique():
    assert sign_up(browser(), email="  Abebe@Example.COM ").json()["user"]["email"] == "abebe@example.com"
    response = sign_up(browser(), email="ABEBE@example.com", name="Someone else")
    assert response.status_code == 409
    assert "already" in response.json()["detail"]
    assert rows("SELECT email FROM users") == [("abebe@example.com",)]
    assert sign_in(browser(), email="AbEbE@example.com").status_code == 200


@pytest.mark.parametrize("changes, words", [
    ({"password": "seven77"}, "at least 8"),
    ({"password": "x" * 257}, "at most 256"),
    ({"email": "abebe"}, "valid email"),
    ({"email": "a b@example.com"}, "valid email"),
    ({"name": "   "}, "your name"),
    ({"name": "x" * 81}, "your name"),
    ({"name": "Abebe\u0000"}, "cannot be shown"),
])
def test_sign_up_is_checked(changes, words):
    response = sign_up(browser(), **changes)
    assert response.status_code == 422
    assert words in response.json()["detail"][0]["msg"]
    assert PASSWORD not in response.text


def test_half_a_surrogate_pair_is_refused():
    body = '{"email": "abebe@example.com", "password": "\\ud800 and more"}'
    response = browser().post("/api/account/signin", content=body, headers={"Content-Type": "application/json"})
    assert response.status_code == 422


def test_a_form_from_another_site_cannot_be_read_as_json():
    response = browser().post("/api/account/signup", content=b'{"name": "a"}', headers={"Content-Type": "text/plain"})
    assert response.status_code == 422


def test_passwords_are_salted_scrypt(fresh):
    sign_up(browser())
    sign_up(browser(), email="tirunesh@example.com")
    first, second = [stored for (stored,) in rows("SELECT password_hash FROM users ORDER BY id")]
    assert first.startswith("scrypt$16384$8$5$")
    assert first.split("$")[4] != second.split("$")[4] and first != second
    assert PASSWORD.encode() not in db.path().read_bytes()


def test_an_account_without_a_password_cannot_sign_in_with_one():
    with db.connect() as connection:
        connection.execute("INSERT INTO users (name, email, created_at) VALUES ('G', 'g@example.com', 0)")
    for password in ("", "anything at all"):
        response = sign_in(browser(), email="g@example.com", password=password)
        assert (response.status_code, response.json()["detail"]) == (401, accounts.WRONG)


def test_wrong_email_and_wrong_password_say_the_same():
    sign_up(browser())
    wrong_password = sign_in(browser(), password="not the password")
    wrong_email = sign_in(browser(), email="nobody@example.com")
    assert wrong_password.status_code == wrong_email.status_code == 401
    assert wrong_password.json() == wrong_email.json() == {"detail": "Wrong email or password."}
    assert "set-cookie" not in wrong_password.headers


def test_the_cookie_is_http_only_and_only_its_hash_is_kept():
    client = browser()
    response = sign_up(client)
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie and "path=/" in cookie
    assert f"max-age={accounts.SESSION_SECONDS}" in cookie
    assert "secure" not in cookie
    assert response.headers["cache-control"] == "no-store"
    token = client.cookies["session"]
    assert rows("SELECT token_hash FROM sessions") == [(accounts.digest(token),)]
    assert token.encode() not in db.path().read_bytes()


def test_cookie_secure(monkeypatch):
    monkeypatch.setenv("COOKIE_SECURE", "1")
    assert "; secure" in sign_up(browser()).headers["set-cookie"].lower()


def test_sessions_expire(monkeypatch):
    client = browser()
    sign_up(client)
    later = time.time() + accounts.SESSION_SECONDS + 1
    monkeypatch.setattr(accounts.time, "time", lambda: later)
    assert who(client) is None
    sign_in(browser())  # clears out what has expired
    assert len(rows("SELECT * FROM sessions")) == 1


def test_signing_in_again_replaces_the_browsers_session():
    client = browser()
    sign_up(client)
    first = client.cookies["session"]
    sign_in(client)
    assert client.cookies["session"] != first
    assert len(rows("SELECT * FROM sessions")) == 1


def test_sign_in_is_limited_per_email():
    sign_up(browser())
    for _ in range(10):
        assert sign_in(browser(), password="not the password").status_code == 401
    response = sign_in(browser())  # even the right one now
    assert response.status_code == 429
    assert 0 < int(response.headers["Retry-After"]) <= 900
    assert sign_in(browser(), email="nobody@example.com").status_code == 401


@pytest.mark.parametrize("action, path, body", [
    ("signin", "/api/account/signin", {"password": "not the password"}),
    ("signup", "/api/account/signup", {"name": "A", "password": "short but fine"}),
])
def test_attempts_are_limited_per_address(monkeypatch, action, path, body):
    limits = accounts.new_limits()
    limits[action][0].calls = 3
    monkeypatch.setattr(accounts, "_limits", limits)

    def attempt(i, **headers):
        return browser().post(path, json={**body, "email": f"s{i}@example.com"}, headers=headers).status_code

    for i in range(3):
        assert attempt(i) != 429
    assert attempt(3) == 429
    # The header is the client's own word, unless a proxy is trusted to have added to it.
    assert attempt(4, **{"X-Forwarded-For": "203.0.113.9"}) == 429
    monkeypatch.setenv("TRUST_PROXY", "1")
    assert attempt(5, **{"X-Forwarded-For": "203.0.113.9"}) != 429
    for i in (6, 7):
        assert attempt(i, **{"X-Forwarded-For": f"{i}.0.0.1, 203.0.113.9"}) != 429
    # Only the proxy's own entry counts, the last one.
    assert attempt(8, **{"X-Forwarded-For": "8.0.0.1, 203.0.113.9"}) == 429


def test_sign_up_is_limited_per_email():
    assert sign_up(browser()).status_code == 201
    for _ in range(4):
        assert sign_up(browser()).status_code == 409
    assert sign_up(browser()).status_code == 429


OTHER_ORIGINS = [
    {"Origin": "http://evil.example"},
    {"Origin": "null"},
    {"Origin": "http://testserver.evil.example"},
    {"Origin": "http://testserver:8001"},
    {"Sec-Fetch-Site": "cross-site"},
    {"Sec-Fetch-Site": "same-site", "Origin": "http://testserver"},
]


@pytest.mark.parametrize("headers", OTHER_ORIGINS)
def test_account_requests_from_another_origin_are_refused(headers):
    client = browser()
    sign_up(client)
    assert sign_in(browser(), **headers).status_code == 403
    assert client.post("/api/account/signup", json={**ABEBE, "email": "b@example.com"}, headers=headers).status_code == 403
    assert client.get("/api/account/me", headers=headers).status_code == 403
    assert client.post("/api/account/signout", headers=headers).status_code == 403
    change = {"current": PASSWORD, "new": "another password"}
    assert client.post("/api/account/password", json=change, headers=headers).status_code == 403
    assert who(client) is not None
    assert len(rows("SELECT * FROM users")) == 1


@pytest.mark.parametrize("headers", [
    {},
    {"Origin": "http://testserver"},
    {"Sec-Fetch-Site": "same-origin", "Origin": "https://behind.a.proxy"},
    {"Sec-Fetch-Site": "none"},
])
def test_requests_from_this_origin_are_accepted(headers):
    sign_up(browser())
    assert sign_in(browser(), **headers).status_code == 200


def change(client, current, new):
    return client.post("/api/account/password", json={"current": current, "new": new})


def test_change_password():
    here, there = browser(), browser()
    sign_up(here)
    sign_in(there)
    assert change(here, "not the password", "another password").status_code == 400
    assert change(here, PASSWORD, "short").status_code == 422
    assert who(there) is not None

    response = change(here, PASSWORD, "another password")
    assert response.status_code == 200, response.text
    assert who(here) is not None
    assert who(there) is None
    assert sign_in(browser()).status_code == 401
    assert sign_in(browser(), password="another password").status_code == 200


def test_change_password_needs_a_session():
    sign_up(browser())
    assert change(browser(), PASSWORD, "another password").status_code == 401
    assert sign_in(browser()).status_code == 200


def test_change_password_is_limited():
    client = browser()
    sign_up(client)
    for _ in range(10):
        assert change(client, "a wrong guess", "another password").status_code == 400
    assert change(client, PASSWORD, "another password").status_code == 429


def command(module, *arguments):
    return subprocess.run([sys.executable, "-m", module, *arguments], cwd=ROOT, env=os.environ.copy(),
                          capture_output=True, text=True, timeout=60)


def test_reset_password_command():
    here, there = browser(), browser()
    sign_up(here)
    sign_in(there)
    sign_up(browser(), email="tirunesh@example.com")

    done = command("api.reset_password", " Abebe@Example.com")
    assert done.returncode == 0, done.stderr
    [temporary] = [line.split(": ")[1] for line in done.stdout.splitlines() if line.startswith("Temporary password:")]
    assert len(temporary) >= 12
    assert done.stdout.count(temporary) == 1
    assert who(here) is None and who(there) is None
    assert sign_in(browser()).status_code == 401
    assert sign_in(browser(), password=temporary).status_code == 200
    # Nobody else is touched.
    assert sign_in(browser(), email="tirunesh@example.com").status_code == 200
    assert command("api.reset_password", ABEBE["email"]).stdout != done.stdout


def test_reset_password_for_nobody():
    done = command("api.reset_password", "nobody@example.com")
    assert done.returncode == 1
    assert "no account" in done.stderr
    assert "Temporary" not in done.stdout
    assert command("api.reset_password").returncode == 1


def test_backup_command(fresh):
    sign_up(browser())
    done = command("api.backup")
    assert done.returncode == 0, done.stderr
    copy = Path(done.stdout.strip())
    assert copy.parent == fresh / "backups"
    assert copy.stat().st_mode & 0o777 == 0o600
    with sqlite3.connect(copy) as connection:
        assert connection.execute("SELECT email FROM users").fetchall() == [(ABEBE["email"],)]

    again = command("api.backup", str(copy))
    assert again.returncode == 1 and "already exists" in again.stderr
    elsewhere = fresh / "copy.db"
    assert command("api.backup", str(elsewhere)).returncode == 0
    assert elsewhere.stat().st_size > 0


def test_backup_without_a_database():
    done = command("api.backup")
    assert done.returncode == 1
    assert "no database" in done.stderr
