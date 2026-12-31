"""The SQLite database in DATA_DIR: accounts, sessions and projects.

PRAGMA user_version counts the MIGRATIONS a database has had. A Phase 1 database
says 0 but already holds the first one's tables, so that one only creates what
is missing. Add to the end of the list; never change what is in it.
"""

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

MIGRATIONS = [
    # 1: accounts and their sessions.
    [
        """CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,  -- lowercased
            password_hash TEXT,          -- empty for an account that signs in another way, such as Google later
            created_at INTEGER NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS sessions (
            token_hash TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
            expires_at INTEGER NOT NULL
        )""",
    ],
    # 2: the open lab's projects. AUTOINCREMENT, so that a deleted id is never given out again.
    [
        """CREATE TABLE projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            branch_id INTEGER,           -- the one last opened
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )""",
        "CREATE INDEX projects_of_user ON projects (user_id)",
        """CREATE TABLE branches (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            draft TEXT NOT NULL,         -- the board as JSON
            revision INTEGER NOT NULL DEFAULT 1,
            UNIQUE (project_id, name)
        )""",
        """CREATE TABLE versions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
            branch_id INTEGER NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            note TEXT NOT NULL,
            board TEXT NOT NULL,
            created_at INTEGER NOT NULL
        )""",
        "CREATE INDEX versions_of_project ON versions (project_id)",
    ],
    # 3: the attempt log for the study, off for everyone until they switch it on.
    [
        "ALTER TABLE users ADD COLUMN record_attempts INTEGER NOT NULL DEFAULT 0",
        """CREATE TABLE attempts (
            user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
            at INTEGER NOT NULL,
            place TEXT NOT NULL,         -- the experiment or project
            action TEXT NOT NULL,        -- check or run
            codes TEXT NOT NULL          -- error codes, with commas between
        )""",
    ],
]


def path() -> Path:
    return Path(os.environ.get("DATA_DIR") or "/data") / "electroverse.db"


def version(db: sqlite3.Connection) -> int:
    return db.execute("PRAGMA user_version").fetchone()[0]


def upgrade(db: sqlite3.Connection) -> None:
    if version(db) >= len(MIGRATIONS):
        return
    # The write lock first, so that two requests cannot both upgrade.
    db.execute("BEGIN IMMEDIATE")
    try:
        for statements in MIGRATIONS[version(db):]:
            for statement in statements:
                db.execute(statement)
        db.execute(f"PRAGMA user_version = {len(MIGRATIONS)}")
        db.commit()
    except BaseException:
        db.rollback()
        raise


@contextmanager
def connect(write: bool = False):
    """A connection that commits when the block ends well, and is then closed.

    With `write` it takes the write lock at once, so that what the block reads
    is still true when it writes.
    """
    file = path()
    file.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(file, timeout=10)
    try:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        if db.execute("PRAGMA journal_mode").fetchone()[0] != "wal":
            db.execute("PRAGMA journal_mode = WAL")  # readers do not wait for a writer
        upgrade(db)
        with db:
            if write:
                db.execute("BEGIN IMMEDIATE")
            yield db
    finally:
        db.close()
