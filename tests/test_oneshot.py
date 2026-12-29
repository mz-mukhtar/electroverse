"""The simplified 74121 and its one-shot circuit."""

import copy
import json
import math
import shutil
from pathlib import Path

import pytest

from test_experiments import Result, pulse_widths, run
from test_timer import refused

needs_ngspice = pytest.mark.skipif(shutil.which("ngspice") is None, reason="ngspice not installed")
CIRCUIT = json.loads((Path(__file__).parent.parent / "src/labs/digital/oneshot.json").read_text())["setups"][0]["circuit"]


def end(pin):
    return dict(zip(("part", "terminal"), pin.split(".")))


def circuit_of(moved=None, analysis=None, **values):
    """The circuit with other values, and with some pins wired to other places."""
    circuit = copy.deepcopy(CIRCUIT)
    for part in circuit["parts"]:
        part.update(values.get(part["id"], {}))
    for pin, place in (moved or {}).items():
        circuit["wires"] = [w for w in circuit["wires"] if end(pin) not in (w["from"], w["to"])]
        circuit["wires"].append({"from": end(place), "to": end(pin)})
    circuit["analysis"].update(analysis or {})
    return circuit


def simulate(*args, **values):
    circuit = circuit_of(*args, **values)
    return Result(circuit, run(circuit))


def widths(data):
    return pulse_widths(data.x, data.voltage("U1.q"))


@needs_ngspice
@pytest.mark.parametrize("rd, c", [(2e3, 1e-7), (10e3, 1e-7), (40e3, 1e-7), (10e3, 1e-6), (10e3, 1e-8)])
def test_pulse_follows_the_datasheet(rd, c):
    t = rd * c * math.log(2)
    data = simulate(analysis={"stop": 4 * t, "step": t / 250}, RD={"value": rd}, C1={"value": c},
                    VIN={"frequency": 1 / (2 * t)})
    assert widths(data) == pytest.approx([t] * len(widths(data)), rel=0.01)


@needs_ngspice
def test_supply_and_input_length_do_not_matter():
    for values in ({"VCC": {"value": 4.75}}, {"VCC": {"value": 5.25}}, {"VIN": {"duty": 1}}, {"VIN": {"duty": 99}}):
        assert widths(simulate(**values)) == pytest.approx([6.93e-4] * 2, rel=0.01), values


@needs_ngspice
def test_triggers_during_a_pulse_are_ignored():
    # 2 kHz: an edge every 0.5 ms, so each pulse of 0.69 ms swallows one and the next starts at 1 ms.
    data = simulate(VIN={"frequency": 2000})
    assert widths(data) == pytest.approx([6.93e-4] * 10, rel=0.01)


@needs_ngspice
def test_outputs_are_opposite_and_at_ttl_levels():
    data = simulate()
    q, inverted = data.voltage("U1.q"), data.voltage("U1.qn")
    assert (min(q), max(q)) == (pytest.approx(0.2, abs=0.01), pytest.approx(3.4, abs=0.01))
    assert [a + b for a, b in zip(q, inverted)] == pytest.approx([3.6] * len(q), abs=0.02)


@needs_ngspice
def test_a_falling_edge_on_a1_triggers():
    # B high, A2 high, and the input on A1. The input falls 90% of the way through each period.
    data = simulate({"U1.b": "VCC.+", "U1.a2": "VCC.+", "U1.a1": "VIN.+"})
    q = data.voltage("U1.q")
    rises = [t for t, a, b in zip(data.x[1:], q, q[1:]) if a < 1.8 <= b]
    assert rises == pytest.approx([4.5e-3, 9.5e-3], abs=2e-5)


@needs_ngspice
@pytest.mark.parametrize("moved", [{"U1.a1": "VCC.+", "U1.a2": "VCC.+"}, {"U1.b": "GND.gnd"}])
def test_the_other_inputs_can_hold_it_back(moved):
    circuit = circuit_of(moved)
    if "U1.b" in moved:  # nothing else is on the source then
        circuit["parts"].append({"id": "RX", "type": "resistor", "value": 1000})
        circuit["wires"] += [{"from": end("VIN.+"), "to": end("RX.a")}, {"from": end("RX.b"), "to": end("GND.gnd")}]
    data = Result(circuit, run(circuit))
    assert max(data.voltage("U1.q")[100:]) < 0.3


@needs_ngspice
def test_internal_resistor():
    circuit = circuit_of(analysis={"stop": 0.002, "step": 1e-6})
    circuit["parts"] = [p for p in circuit["parts"] if p["id"] != "RD"]
    circuit["wires"] = [w for w in circuit["wires"] if "RD" not in (w["from"]["part"], w["to"]["part"])]
    circuit["wires"] += [{"from": end("VCC.+"), "to": end(p)} for p in ("U1.rint", "U1.vcc")]
    circuit["wires"] += [{"from": end("C1.b"), "to": end("U1.rcext")}]
    assert widths(Result(circuit, run(circuit))) == pytest.approx([2e3 * 1e-7 * math.log(2)], rel=0.02)


def test_the_triggers_supply_and_timing_pins_must_be_wired():
    for pin in ("a1", "a2", "b", "gnd", "vcc"):
        circuit = circuit_of()
        circuit["wires"] = [w for w in circuit["wires"] if end(f"U1.{pin}") not in (w["from"], w["to"])]
        assert refused(circuit) == f"U1 is not fully connected: wire its {pin} terminal"
