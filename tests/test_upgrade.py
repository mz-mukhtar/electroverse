"""A database made at tag phase-4 opens with the code of phase 5 and keeps everything."""

import sqlite3

from fastapi.testclient import TestClient

from api import accounts, db, projects
from api.main import app
from people import DOCS, board, fresh_limits, ok, part

OLD = ("users", "sessions", "projects", "branches", "versions", "attempts", "members", "invites", "comments",
       "live_clients", "messages", "chat_read")


def test_a_phase_4_database_keeps_everything(monkeypatch, tmp_path):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    fresh_limits(monkeypatch)
    # Made by the first five migrations, which are what the tag phase-4 has.
    with monkeypatch.context() as phase_4:
        phase_4.setattr(db, "MIGRATIONS", db.MIGRATIONS[:5])
        with db.connect() as old:
            assert db.version(old) == 5
            old.executemany("INSERT INTO users (name, email, password_hash, created_at, record_attempts) VALUES (?, ?, ?, 1, ?)",
                            [("Abebe", "a@example.com", accounts.hash_password("correct horse"), 1), ("Sara", "s@example.com", None, 0)])
            text = projects.stored(projects.Board.model_validate(board([part("R1")], aim="Kept")))
            old.execute("INSERT INTO sessions VALUES ('hash', 1, 99)")
            old.execute("INSERT INTO projects (user_id, name, branch_id, created_at, updated_at) VALUES (1, 'Shared', 1, 1, 2)")
            old.executemany("INSERT INTO branches (project_id, name, draft, revision, base, merged) VALUES (1, ?, ?, 7, ?, ?)",
                            [("main", text, None, None), ("side", text, text, 1)])
            old.execute("INSERT INTO versions (project_id, branch_id, name, note, board, created_at, user_id) VALUES (1, 1, 'v', 'n', ?, 5, 1)", (text,))
            old.execute("INSERT INTO attempts VALUES (1, 1, 'open', 'run', '')")
            old.execute("INSERT INTO members VALUES (1, 2, 'editor', 2, 3)")
            old.execute("INSERT INTO invites VALUES (1, 'viewer', 'token', 99)")
            old.execute("INSERT INTO comments (version_id, user_id, text, created_at) VALUES (1, 2, 'Good', 6)")
            old.execute("INSERT INTO live_clients VALUES ('page', 2, 2, 4, '{}', 7)")
            old.execute("INSERT INTO messages (project_id, user_id, text, created_at) VALUES (1, 2, 'Hello', 8)")
            old.execute("INSERT INTO chat_read VALUES (1, 1, 1)")
        plain = sqlite3.connect(db.path())
        before = {t: plain.execute(f"SELECT * FROM {t}").fetchall() for t in OLD}
        plain.close()
    assert all(before.values())

    with db.connect() as new:
        assert db.version(new) == len(db.MIGRATIONS) > 5
        for table, rows in before.items():
            assert [tuple(r)[:len(rows[0])] for r in new.execute(f"SELECT * FROM {table}")] == rows, table
        assert new.execute("PRAGMA foreign_key_check").fetchall() == []
        # Nobody has a role, and nothing is public or hidden, because of the upgrade.
        assert [tuple(r) for r in new.execute("SELECT admin, instructor FROM users")] == [(0, 0), (0, 0)]
        assert new.execute("SELECT COUNT(*) FROM publications").fetchone()[0] == 0
        assert new.execute("SELECT hidden_at FROM projects UNION ALL SELECT hidden_at FROM messages").fetchall()[0][0] is None

    # And it works: the owner signs in with the old password, opens the project and publishes the old version.
    with TestClient(app, base_url="http://testserver") as abebe:
        ok(abebe.post("/api/account/signin", json={"email": "a@example.com", "password": "correct horse"}))
        seen = ok(abebe.get("/api/projects/1"))
        assert seen["branch"]["board"]["docs"] == {**DOCS, "aim": "Kept"}
        assert [m["name"] for m in seen["members"]] == ["Sara"]
        assert abebe.get("/api/public/1").status_code == 404
        ok(abebe.put("/api/projects/1/publication", json={"version": 1}))
        assert ok(abebe.get("/api/public/1"))["title"] == "Shared"
