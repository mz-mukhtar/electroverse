"""The SQLite database in DATA_DIR: accounts, sessions, projects and their members.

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
    # 4: groups. A project's owner is projects.user_id and is not in members.
    [
        """CREATE TABLE members (
            project_id INTEGER NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
            role TEXT NOT NULL,          -- editor or viewer
            branch_id INTEGER,           -- the one this member last opened; projects.branch_id is the owner's
            joined_at INTEGER NOT NULL,
            PRIMARY KEY (project_id, user_id)
        )""",
        "CREATE INDEX members_of_user ON members (user_id)",
        """CREATE TABLE invites (
            project_id INTEGER NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
            role TEXT NOT NULL,
            token_hash TEXT NOT NULL UNIQUE,
            expires_at INTEGER NOT NULL,
            PRIMARY KEY (project_id, role)
        )""",
        """CREATE TABLE comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            version_id INTEGER NOT NULL REFERENCES versions (id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
            text TEXT NOT NULL,
            created_at INTEGER NOT NULL
        )""",
        "CREATE INDEX comments_of_version ON comments (version_id)",
        # Who saved it. Until now only the owner could.
        "ALTER TABLE versions ADD COLUMN user_id INTEGER REFERENCES users (id) ON DELETE SET NULL",
        "UPDATE versions SET user_id = (SELECT user_id FROM projects WHERE projects.id = versions.project_id)",
        # The last board a branch had in common with main, for merging: the one it started from, or the one it had
        # when it was last merged. Not known for main, nor for a branch made before this.
        "ALTER TABLE branches ADD COLUMN base TEXT",
        # The version saved by its last merge: versions of the branch older than it are in main.
        "ALTER TABLE branches ADD COLUMN merged INTEGER",
    ],
    # 5: the live board and the chat.
    [
        # The last change of each open page that was applied, so that one sent twice is applied once.
        """CREATE TABLE live_clients (
            client TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
            branch_id INTEGER NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
            seq INTEGER NOT NULL,
            reply TEXT NOT NULL,         -- what it was told about that change, as JSON
            at INTEGER NOT NULL
        )""",
        "CREATE INDEX live_clients_by_age ON live_clients (at)",
        """CREATE TABLE messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_id INTEGER NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
            text TEXT NOT NULL,
            created_at INTEGER NOT NULL
        )""",
        "CREATE INDEX messages_of_project ON messages (project_id, id)",
        # How far each person has read a project's chat.
        """CREATE TABLE chat_read (
            project_id INTEGER NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
            message_id INTEGER NOT NULL,
            PRIMARY KEY (project_id, user_id)
        )""",
    ],
    # 6: account roles. Set only by python -m api.roles.
    [
        "ALTER TABLE users ADD COLUMN admin INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE users ADD COLUMN instructor INTEGER NOT NULL DEFAULT 0",
    ],
    # 7: public projects, and what a copy of one is based on: kept as words, for when the original is gone.
    [
        """CREATE TABLE publications (
            project_id INTEGER PRIMARY KEY REFERENCES projects (id) ON DELETE CASCADE,
            version_id INTEGER NOT NULL REFERENCES versions (id) ON DELETE CASCADE,
            title TEXT NOT NULL,         -- the project's name when it was published
            published_at INTEGER NOT NULL
        )""",
        "CREATE INDEX publications_by_age ON publications (published_at)",
        "ALTER TABLE projects ADD COLUMN based_on_title TEXT",
        "ALTER TABLE projects ADD COLUMN based_on_author TEXT",
    ],
    # 8: "Rebuild this" on a public project.
    ["ALTER TABLE publications ADD COLUMN rebuild INTEGER NOT NULL DEFAULT 0"],
    # 9: reports, and what admins do about them.
    [
        # On the project, not its publication: publishing again does not undo it.
        "ALTER TABLE projects ADD COLUMN hidden_at INTEGER",
        "ALTER TABLE messages ADD COLUMN hidden_at INTEGER",
        """CREATE TABLE reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
            project_id INTEGER NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
            message_id INTEGER REFERENCES messages (id) ON DELETE CASCADE,  -- NULL: the public project itself
            title TEXT NOT NULL,         -- what was reported, in a few words
            reason TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            outcome TEXT                 -- 'hidden' or 'dismissed'; NULL while it is open
        )""",
        "CREATE UNIQUE INDEX one_report_each ON reports (user_id, project_id, COALESCE(message_id, 0))",
        "CREATE INDEX reports_of_message ON reports (message_id)",
        "CREATE INDEX reports_of_project ON reports (project_id)",
        # Kept when the item, or the admin's account, is gone.
        """CREATE TABLE moderation (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            at INTEGER NOT NULL,
            admin_id INTEGER NOT NULL,
            admin TEXT NOT NULL,
            action TEXT NOT NULL,        -- 'hide', 'unhide' or 'dismiss'
            kind TEXT NOT NULL,          -- 'project' or 'message'
            item INTEGER NOT NULL,
            title TEXT NOT NULL
        )""",
    ],
    # 10: classes. What is submitted is a copy, so nothing here points at a project.
    [
        """CREATE TABLE classes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,  -- its instructor
            name TEXT NOT NULL,
            created_at INTEGER NOT NULL
        )""",
        "CREATE INDEX classes_of_instructor ON classes (user_id)",
        """CREATE TABLE class_invites (
            class_id INTEGER PRIMARY KEY REFERENCES classes (id) ON DELETE CASCADE,
            token_hash TEXT NOT NULL UNIQUE,
            expires_at INTEGER NOT NULL
        )""",
        """CREATE TABLE students (
            class_id INTEGER NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
            joined_at INTEGER NOT NULL,
            PRIMARY KEY (class_id, user_id)
        )""",
        "CREATE INDEX classes_of_student ON students (user_id)",
        """CREATE TABLE assignments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            class_id INTEGER NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            instructions TEXT NOT NULL,
            due_at INTEGER,
            reference TEXT,              -- a circuit as JSON, for the instructor only
            created_at INTEGER NOT NULL
        )""",
        "CREATE INDEX assignments_of_class ON assignments (class_id)",
        """CREATE TABLE submissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            assignment_id INTEGER NOT NULL REFERENCES assignments (id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            board TEXT NOT NULL,         -- with its documentation
            revision INTEGER NOT NULL,   -- counts the times it was handed in
            submitted_at INTEGER NOT NULL,
            feedback TEXT,
            mark INTEGER,
            reviewed_at INTEGER,
            UNIQUE (assignment_id, user_id)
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
