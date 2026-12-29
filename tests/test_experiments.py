"""Every expected reading in every experiment file must agree with ngspice."""

import copy
import json
import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from api.main import app
from api.models import TERMINALS

client = TestClient(app)
needs_ngspice = pytest.mark.skipif(shutil.which("ngspice") is None, reason="ngspice not installed")

LABS = Path(__file__).parent.parent / "src/labs"
CASES = [
    pytest.param(setup, id=f"{path.stem}-{setup['id']}")
    for path in sorted(LABS.glob("*/*.json"))
    for setup in json.loads(path.read_text())["setups"]
]


@needs_ngspice
@pytest.mark.parametrize("setup", CASES)
def test_expected_readings(setup):
    mismatches = []
    for expected in setup["expected"]:
        circuit = copy.deepcopy(setup["circuit"])
        parts = {p["id"]: p for p in circuit["parts"]}
        for part_id, value in expected.get("set", {}).items():
            parts[part_id]["value"] = value
        response = client.post("/api/simulate", json=circuit)
        assert response.status_code == 200, response.text
        body = response.json()

        part = expected["measure"]["part"]
        first, second = (f"{part}.{t}" for t in TERMINALS[parts[part]["type"]])
        if expected["measure"]["quantity"] == "current":
            actual = body["currents"][first]
        else:
            actual = body["terminals"][first] - body["terminals"][second]
        # Hand values are rounded to three or four figures.
        if actual != pytest.approx(expected["value"], rel=5e-3, abs=1e-9):
            mismatches.append((expected["label"], expected.get("set"), expected["value"], actual))
    assert not mismatches
