"""python -m api.roles <email> admin|instructor on|off

Gives an account a role or takes it away. This is the only way: no web request
can. It takes effect at once, and the person need not sign in again.
"""

import sys

from .accounts import ROLES
from .db import connect


def set_role(email: str, role: str, on: bool) -> bool:
    """False if there is no such account."""
    if role not in ROLES:
        raise ValueError(role)
    with connect() as db:
        return bool(db.execute(f"UPDATE users SET {role} = ? WHERE email = ?", (int(on), email.strip().lower())).rowcount)


def main(arguments: list[str]) -> None:
    if len(arguments) != 3 or arguments[1] not in ROLES or arguments[2] not in ("on", "off"):
        sys.exit("Usage: python -m api.roles <email> admin|instructor on|off")
    email, role, state = arguments
    if not set_role(email, role, state == "on"):
        sys.exit("There is no account with that email.")
    print(f"{email.strip().lower()} is {'now' if state == 'on' else 'no longer'} an {role}.")


if __name__ == "__main__":
    main(sys.argv[1:])
