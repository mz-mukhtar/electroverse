"""python -m api.reset_password <email>

Gives the account a random temporary password, prints it once and signs the
user out everywhere.
"""

import secrets
import sys

from .accounts import hash_password
from .db import connect


def reset(email: str) -> str | None:
    """The temporary password, or None if there is no such account."""
    temporary = secrets.token_urlsafe(12)
    password_hash = hash_password(temporary)
    with connect() as db:
        user = db.execute("SELECT id FROM users WHERE email = ?", (email.strip().lower(),)).fetchone()
        if not user:
            return None
        db.execute("UPDATE users SET password_hash = ? WHERE id = ?", (password_hash, user["id"]))
        db.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
    return temporary


def main(arguments: list[str]) -> None:
    if len(arguments) != 1:
        sys.exit("Usage: python -m api.reset_password <email>")
    temporary = reset(arguments[0])
    if temporary is None:
        sys.exit("There is no account with that email.")
    print(f"Temporary password: {temporary}")
    print("It is shown only once. Sign in with it, then change it on your account page.")


if __name__ == "__main__":
    main(sys.argv[1:])
