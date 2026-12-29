"""Formulas and signs printed in the manual pages, checked against the bench.

Each test runs the experiment's own circuit in ngspice and compares it with the
formula as the page gives it, sign included.
"""

import copy
import json
import math
import shutil
from pathlib import Path

import pytest

from test_experiments import Result, run

needs_ngspice = pytest.mark.skipif(shutil.which("ngspice") is None, reason="ngspice not installed")
LABS = Path(__file__).parent.parent / "src/labs"


def bench(file, setup_id, analysis=None, **values):
    """Run one circuit, with some part values changed. Returns (parts, result, signals)."""
    data = json.loads((LABS / f"{file}.json").read_text())
    circuit = copy.deepcopy(next(s for s in data["setups"] if s["id"] == setup_id)["circuit"])
    parts = {p["id"]: p for p in circuit["parts"]}
    for part_id, value in values.items():
        parts[part_id]["model" if isinstance(value, str) else "value"] = value
    if analysis:
        circuit["analysis"] = analysis
    result = run(circuit)
    return {k: v.get("value") for k, v in parts.items()}, result, Result(circuit, result)


def volts(data, part, a="a", b="b"):
    return data.voltage(f"{part}.{a}", f"{part}.{b}")


def amps(data, part, pin="a"):
    return data.result["currents"][f"{part}.{pin}"]


# --- I-3 Wheatstone bridge ----------------------------------------------------
@needs_ngspice
@pytest.mark.parametrize("r4", [199, 200, 200.5, 201])
def test_bridge_formulas_and_signs(r4):
    p, _, data = bench("lab1/wheatstone-bridge", "galvanometer", R4=r4)
    e, r1, r2, r3, rg = (p[k] for k in ("V1", "R1", "R2", "R3", "RG"))
    voc = e * (r4 / (r2 + r4) - r3 / (r1 + r3))
    rth = r1 * r3 / (r1 + r3) + r2 * r4 / (r2 + r4)
    current = voc / (rth + rg)
    assert amps(data, "A1", "+") == pytest.approx(current, abs=1e-9)
    # RG is read from c to d, so V_G = I_G R_G appears with the opposite sign.
    assert volts(data, "RG") == pytest.approx(-current * rg, abs=1e-7)

    _, _, meter = bench("lab1/wheatstone-bridge", "open", R4=r4)
    assert volts(meter, "VM1", "+", "-") == pytest.approx(voc, abs=1e-7)
