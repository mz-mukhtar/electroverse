"""python -m api.backup [file]

Copies the database while the app is running. Without a file name the copy goes
to DATA_DIR/backups/. It holds names, emails and password hashes: keep it private.
"""

import os
import sqlite3
import sys
import time
from contextlib import closing
from pathlib import Path

from . import db


def backup(destination: Path | None = None) -> Path:
    source = db.path()
    if not source.is_file():
        sys.exit(f"There is no database at {source}.")
    destination = destination or source.parent / "backups" / f"electroverse-{time.strftime('%Y%m%d-%H%M%S')}.db"
    destination.parent.mkdir(parents=True, exist_ok=True)
    try:
        # Readable by its owner only, and never written over an existing file.
        os.close(os.open(destination, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600))
    except FileExistsError:
        sys.exit(f"{destination} already exists.")
    with closing(sqlite3.connect(source)) as original, closing(sqlite3.connect(destination)) as copy:
        original.backup(copy)
        copy.execute("PRAGMA journal_mode = DELETE")  # one file, with nothing beside it to bring along
    return destination


if __name__ == "__main__":
    if len(sys.argv) > 2:
        sys.exit("Usage: python -m api.backup [file]")
    print(backup(Path(sys.argv[1]) if len(sys.argv) == 2 else None))
