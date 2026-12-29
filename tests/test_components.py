"""Every circuit behind "Try it on the bench" simulates."""

import json
from pathlib import Path

import pytest

from test_experiments import needs_ngspice, run

SETUPS = json.loads((Path(__file__).parent.parent / "src/labs/components/try.json").read_text())["setups"]


@needs_ngspice
@pytest.mark.parametrize("setup", SETUPS, ids=[s["id"] for s in SETUPS])
def test_try_circuit(setup):
    assert run(setup["circuit"])["type"] == setup["circuit"]["analysis"]["type"]
