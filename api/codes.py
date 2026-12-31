"""The error codes, from the list that also makes the help pages."""

import json
from pathlib import Path

CODES = frozenset(entry["code"] for entry in
                  json.loads((Path(__file__).resolve().parent.parent / "src/core/errors.json").read_text()))
