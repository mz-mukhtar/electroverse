"""The simplified NAND gate and the Schmitt trigger made from two of them."""

import copy
import json
import shutil
from pathlib import Path

import pytest

from test_experiments import Result, run, trip_level
from test_timer import refused

pytestmark = pytest.mark.skipif(shutil.which("ngspice") is None, reason="ngspice not installed")
SCHMITT = json.loads((Path(__file__).parent.parent / "src/labs/digital/schmitt.json").read_text())["setups"][0]["circuit"]


def wire(start, end):
    return {key: dict(zip(("part", "terminal"), pin.split("."))) for key, pin in (("from", start), ("to", end))}


def trigger(rd):
    circuit = copy.deepcopy(SCHMITT)
    next(p for p in circuit["parts"] if p["id"] == "RD")["value"] = rd
    data = Result(circuit, run(circuit))
    return data.voltage("U2.out"), data.signal("VIN", "voltage")


@pytest.mark.parametrize("a, b, out", [(0, 0, 3.4), (0, 5, 3.4), (5, 0, 3.4), (5, 5, 0.2), (1.35, 5, 3.4), (1.45, 1.45, 0.2)])
def test_truth_table(a, b, out):
    circuit = {
        "parts": [{"id": "VA", "type": "vsource", "value": a}, {"id": "VB", "type": "vsource", "value": b},
                  {"id": "U1", "type": "nand", "model": "SN7400"}, {"id": "G", "type": "ground"}],
        "wires": [wire("VA.+", "U1.a"), wire("VB.+", "U1.b"), wire("VA.-", "G.gnd"), wire("VB.-", "G.gnd")],
        "analysis": {"type": "op"}}
    # The output has to go somewhere, as every terminal must be wired.
    circuit["parts"].append({"id": "R", "type": "resistor", "value": 10e3})
    circuit["wires"] += [wire("U1.out", "R.a"), wire("R.b", "G.gnd")]
    assert Result(circuit, run(circuit)).voltage("U1.out") == pytest.approx(out, abs=0.001)


@pytest.mark.parametrize("rd", [700, 1000, 2200, 10e3, 1e6])
def test_schmitt_trigger_switches_where_the_divider_says(rd):
    out, given = trigger(rd)
    # The solver must not make the edges overshoot the gate's two levels.
    assert (min(out), max(out)) == (pytest.approx(0.2, abs=0.01), pytest.approx(3.4, abs=0.01))
    assert trip_level(out, given, True) == pytest.approx(1.4 + 470 / rd * (1.4 - 0.2), abs=0.02)
    assert trip_level(out, given, False) == pytest.approx(1.4 - 470 / rd * (3.4 - 1.4), abs=0.02)


def test_schmitt_trigger_stays_high_if_rd_is_too_small():
    out, _ = trigger(560)
    assert min(out[1000:]) > 3.3


def test_an_open_input_is_refused():
    circuit = copy.deepcopy(SCHMITT)
    circuit["wires"] = [w for w in circuit["wires"] if w["to"] != {"part": "U1", "terminal": "b"}]
    assert refused(circuit) == "U1 is not fully connected: wire its b terminal"
