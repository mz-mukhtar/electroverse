"""The 555 timer: its circuits, its pins and the duty cycle of the square source."""

import copy
import json
import shutil
from pathlib import Path

import pytest

from api.netlist import build_netlist
from api.schema import Circuit
from test_experiments import Result, client, pulse_widths, run

needs_ngspice = pytest.mark.skipif(shutil.which("ngspice") is None, reason="ngspice not installed")
SETUPS = {s["id"]: s for s in json.loads(
    (Path(__file__).parent.parent / "src/labs/digital/timer.json").read_text())["setups"]}


def circuit_of(sid, **values):
    circuit = copy.deepcopy(SETUPS[sid]["circuit"])
    for part in circuit["parts"]:
        part.update(values.get(part["id"], {}))
    return circuit


def simulate(sid, **values):
    circuit = circuit_of(sid, **values)
    result = run(circuit)
    return result["x"], Result(circuit, result)


def refused(circuit):
    response = client.post("/api/simulate", json=circuit)
    assert response.status_code == 422
    detail = response.json()["detail"]
    return detail if isinstance(detail, str) else detail[0]["msg"]


@needs_ngspice
@pytest.mark.parametrize("rd, c", [(11e6, 1e-7), (5.5e6, 1e-7), (1e6, 4.7e-7), (100e3, 4.7e-6)])
def test_one_shot(rd, c):
    x, data = simulate("one-shot", RD={"value": rd}, C1={"value": c})
    widths = pulse_widths(x, data.voltage("U1.out"))
    assert len(widths) == 3  # one for each trigger in 10 s
    assert widths == pytest.approx([1.1 * rd * c] * 3, rel=0.02)


@needs_ngspice
@pytest.mark.parametrize("supply", [5, 9, 15])
def test_astable_keeps_its_frequency_at_any_supply(supply):
    x, data = simulate("astable", VCC={"value": supply})
    widths = pulse_widths(x, data.voltage("U1.out"))
    assert widths == pytest.approx([0.693 * 16.6e6 * 1e-7] * len(widths), rel=0.02)
    capacitor = data.voltage("C1.a")
    assert min(capacitor) == pytest.approx(supply / 3, rel=0.01)
    assert max(capacitor) == pytest.approx(2 * supply / 3, rel=0.01)


@needs_ngspice
def test_low_reset_holds_the_output_low():
    circuit = circuit_of("astable")
    for wire in circuit["wires"]:
        if wire["to"] == {"part": "U1", "terminal": "reset"}:
            wire["from"] = {"part": "GND", "terminal": "gnd"}
    assert max(Result(circuit, run(circuit)).voltage("U1.out")) < 0.5


def test_only_the_control_pin_may_stay_open():
    for terminal in ("gnd", "trig", "out", "reset", "thr", "dis", "vcc"):
        circuit = circuit_of("one-shot")
        circuit["wires"] = [w for w in circuit["wires"] if {"part": "U1", "terminal": terminal} not in (w["from"], w["to"])]
        assert refused(circuit) == f"U1 is not fully connected: wire its {terminal} terminal"
    assert not any("ctrl" in (w["from"]["terminal"], w["to"]["terminal"]) for w in SETUPS["one-shot"]["circuit"]["wires"])


@pytest.mark.parametrize("duty, high", [(None, 0.4990), (50, 0.4990), (95, 0.9490), (1, 0.0090)])
def test_duty_cycle_of_the_square_source(duty, high):
    square = {"id": "V1", "type": "square", "value": 1, "frequency": 1, **({} if duty is None else {"duty": duty})}
    end = lambda part, terminal: {"part": part, "terminal": terminal}
    circuit = Circuit.model_validate({
        "parts": [square, {"id": "R1", "type": "resistor", "value": 1}, {"id": "G", "type": "ground"}],
        "wires": [{"from": end("V1", "+"), "to": end("R1", "a")}, {"from": end("V1", "-"), "to": end("R1", "b")},
                  {"from": end("G", "gnd"), "to": end("R1", "b")}],
        "analysis": {"type": "tran", "stop": 1, "step": 0.001}})
    pulse = build_netlist(circuit)[0].split("PULSE(")[1].split(")")[0].split()
    assert float(pulse[5]) == pytest.approx(high)


@pytest.mark.parametrize("duty", [0, 0.5, 99.5, 100, -5])
def test_duty_cycle_outside_1_to_99_is_refused(duty):
    assert "should be" in refused(circuit_of("one-shot", VIN={"duty": duty}))
