"""Every error from /api/simulate has a code, and every code has a help page. No ngspice needed."""

import json
import re
import subprocess
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from api import main, netlist, spice
from api.codes import CODES
from api.main import app
from api.spice import SimulationError, SimulationTimeout, SimulatorBusy

client = TestClient(app)
ROOT = Path(__file__).resolve().parent.parent


def part(name, kind, **more):
    return {"id": name, "type": kind, **more}


V1 = part("V1", "vsource", value=5)
R1 = part("R1", "resistor", value=1000)
GND = part("GND", "ground")


def wire(a, b):
    return {"from": dict(zip(("part", "terminal"), a.split("."))), "to": dict(zip(("part", "terminal"), b.split(".")))}


LOOP = [wire("V1.+", "R1.a"), wire("R1.b", "V1.-"), wire("V1.-", "GND.gnd")]


def circuit(parts=(V1, R1, GND), wires=LOOP, analysis=None):
    return {"parts": list(parts), "wires": list(wires), "analysis": analysis or {"type": "op"}}


def tran(stop, step, **more):
    return {"type": "tran", "stop": stop, "step": step, **more}


def sweep(source):
    return {"type": "ac", "source": source, "start": 10, "stop": 1000, "points": 11}


SINE = part("V1", "sine", value=1, frequency=1e6)
REFUSED = {
    "an empty board": (circuit([], []), "nothing-to-simulate"),
    "only a ground": (circuit([GND], [wire("GND.gnd", "GND.gnd")]), "nothing-to-simulate"),
    "a loose end": (circuit(wires=LOOP[1:]), "unconnected"),
    "no ground": (circuit([V1, R1], LOOP[:2]), "no-ground"),
    "a shorted source": (circuit(wires=[*LOOP, wire("V1.+", "V1.-")]), "short-circuit"),
    "a loop of its own": (circuit([V1, R1, GND, part("R2", "resistor", value=1)],
                                  [*LOOP, wire("R2.a", "R2.b")]), "floating"),
    "a sweep with no source": (circuit(analysis=sweep("")), "sweep-no-source"),
    "a sweep of a resistor": (circuit(analysis=sweep("R1")), "sweep-no-source"),
    "a rectified sweep": (circuit([{**SINE, "rectify": True}, R1, GND], analysis=sweep("V1")), "sweep-no-source"),
    "too many points": (circuit(analysis=tran(1, 1e-6)), "too-large"),
    "too many steps": (circuit(analysis=tran(1, 1e-5, start=0.999)), "too-large"),
    "too many cycles": (circuit([SINE, R1, GND], analysis=tran(1, 1e-3)), "too-large"),
    "too many parts": (circuit([part(f"G{i}", "ground") for i in range(101)], []), "too-large"),
    "too large a body": (circuit([part("R" * 70_000, "ground")], []), "too-large"),
    "no resistance at all": (circuit([V1, part("R1", "resistor", value=0), GND]), "invalid-setting"),
    "two parts of one name": (circuit([V1, R1, R1, GND]), "invalid-setting"),
    "a record that starts late": (circuit(analysis=tran(1, 0.01, start=2)), "invalid-setting"),
    "not a circuit": ({"netlist": ".control"}, "invalid-setting"),
}


@pytest.mark.parametrize("body, code", REFUSED.values(), ids=REFUSED)
def test_a_refused_circuit_has_a_code(body, code):
    response = client.post("/api/simulate", json=body)
    assert response.status_code in (413, 422), response.text
    assert response.json()["code"] == code
    assert response.json()["detail"]
    assert code in CODES


def test_a_body_that_is_not_json_has_a_code():
    response = client.post("/api/simulate", content=b"{", headers={"Content-Type": "application/json"})
    assert response.status_code == 422
    assert response.json()["code"] == "invalid-setting"


@pytest.mark.parametrize("body, words", [
    (circuit([V1, part("R1", "resistor", value=0), GND]), "R1: the resistance should be at least 1 mΩ"),
    (circuit([V1, part("C1", "capacitor", value=0), GND]), "C1: the capacitance should be at least 1 fF"),
    (circuit([V1, part("R1", "resistor", value=1e13), GND]), "R1: the resistance should be at most 1000 GΩ"),
    (circuit([part("V1", "square", value=1, frequency=1, duty=0), R1, GND]), "V1: the duty cycle should be at least 1 %"),
    (circuit(analysis=tran(0, 1e-6)), "The stop time should be at least 1 ns"),
    (circuit(analysis={**sweep("V1"), "points": 0}), "The number of points should be at least 1"),
])
def test_a_value_out_of_range_is_said_in_plain_words(body, words):
    response = client.post("/api/simulate", json=body)
    assert response.json()["detail"][0]["msg"] == words
    assert response.json()["code"] == "invalid-setting"


@pytest.mark.parametrize("name, words", [
    ("a sweep with no source", "Choose a voltage source for the AC sweep"),
    ("too many parts", "Too many parts: at most 100"),
])
def test_refusals_are_in_plain_words(name, words):
    body, _ = REFUSED[name]
    assert client.post("/api/simulate", json=body).json()["detail"][0]["msg"] == words


def test_too_many_values_for_one_reply(monkeypatch):
    monkeypatch.setattr(netlist, "MAX_VALUES", 1)
    assert client.post("/api/simulate", json=circuit()).json()["code"] == "too-large"


@pytest.mark.parametrize("error, status, code", [
    (SimulatorBusy("The simulator is busy."), 503, "busy"),
    (SimulationTimeout("Simulation took too long"), 504, "timeout"),
    (SimulationError("ngspice could not solve this circuit"), 422, "cannot-solve"),
    (SimulationError("The result is too large; use fewer points", "too-large"), 422, "too-large"),
])
def test_a_failed_run_has_a_code(monkeypatch, error, status, code):
    def run(_):
        raise error

    monkeypatch.setattr(main, "run", run)
    response = client.post("/api/simulate", json=circuit())
    assert (response.status_code, response.json()) == (status, {"detail": str(error), "code": code})


def test_no_message_names_the_simulator_program(monkeypatch):
    def fails(*_, **__):
        return subprocess.CompletedProcess([], 1, b"", b"Error: raw ngspice text")

    monkeypatch.setattr(spice.subprocess, "run", fails)
    response = client.post("/api/simulate", json=circuit())
    assert response.json() == {"detail": "The simulator could not solve this circuit", "code": "cannot-solve"}

    with pytest.raises(SimulationError, match="^Unexpected output from the simulator$"):
        spice.parse_raw("Variables:\n\t0 v(n1) voltage\nValues:\n")
    monkeypatch.setattr(main, "run", lambda _: {})
    assert client.post("/api/simulate", json=circuit()).json()["detail"] == "Unexpected output from the simulator"


def test_every_code_the_server_gives_is_in_the_list():
    given = set()
    for file in (ROOT / "api").glob("*.py"):
        text = file.read_text()
        given |= set(re.findall(r'(?:Refused|CircuitError|SimulationError)\([^\n]*?, "([a-z][a-z-]+)"\)', text))
        given |= set(re.findall(r'^\s*code = "([a-z-]+)"', text, re.MULTILINE))
    given |= {code for _, code in REFUSED.values()}
    assert {"short-circuit", "floating", "nothing-to-simulate", "too-large", "cannot-solve", "busy", "timeout"} <= given
    assert given <= CODES


def test_every_code_has_a_help_page():
    entries = json.loads((ROOT / "src/core/errors.json").read_text())
    assert len({e["code"] for e in entries}) == len(entries) == len(CODES)
    for entry in entries:
        assert all(entry[key].strip() for key in ("title", "cause", "fix", "example")), entry["code"]
