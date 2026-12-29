import json
import shutil
import subprocess
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from api import spice
from api.main import app
from api.models import Circuit
from api.netlist import build_netlist

client = TestClient(app)
needs_ngspice = pytest.mark.skipif(shutil.which("ngspice") is None, reason="ngspice not installed")

EXPERIMENT = Path(__file__).parent.parent / "src/labs/divider/voltage-divider.json"


def divider():
    return json.loads(EXPERIMENT.read_text())["circuit"]


def wire(a, b):
    return {"from": dict(zip(("part", "terminal"), a.split("."))),
            "to": dict(zip(("part", "terminal"), b.split(".")))}


def test_netlist_uses_generated_names():
    netlist, _ = build_netlist(Circuit.model_validate(divider()))
    assert netlist.splitlines()[1:4] == [
        "V1 n1 0 DC 5.0", "R1 n1 n2 1000.0", "R2 n2 0 1000.0"]


@needs_ngspice
def test_divider_output_is_2v5():
    response = client.post("/api/simulate", json=divider())
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["terminals"]["R2.a"] == pytest.approx(2.5)
    assert body["terminals"]["R1.a"] == pytest.approx(5.0)
    assert body["nodes"]["0"] == 0


@needs_ngspice
def test_conflicting_sources_are_rejected():
    circuit = divider()
    circuit["parts"].append({"id": "V2", "type": "vsource", "value": 9})
    circuit["wires"] += [wire("V2.+", "V1.+"), wire("V2.-", "V1.-")]
    assert client.post("/api/simulate", json=circuit).status_code == 422


@pytest.mark.parametrize("value", ["1k", "1000\n.control\nshell id\n.endc", -1, 0, None])
def test_bad_values_are_rejected(value):
    circuit = divider()
    circuit["parts"][1]["value"] = value
    assert client.post("/api/simulate", json=circuit).status_code == 422


@pytest.mark.parametrize("value", ["NaN", "Infinity"])
def test_non_finite_values_are_rejected(value):
    body = json.dumps(divider()).replace('"value": 5', f'"value": {value}')
    response = client.post("/api/simulate", content=body,
                           headers={"Content-Type": "application/json"})
    assert response.status_code == 422


@pytest.mark.parametrize("change", [
    lambda c: c.update(netlist=".end"),
    lambda c: c["parts"].append({"id": "X1", "type": "subckt", "value": 1}),
    lambda c: c["parts"][0].update(id="V1\n.end"),
    lambda c: c["parts"].append(dict(c["parts"][1])),
    lambda c: c["wires"].pop(),
    lambda c: c["wires"].append(wire("R9.a", "R1.a")),
    lambda c: c.update(analysis={"type": "tran"}),
])
def test_bad_circuits_are_rejected(change):
    circuit = divider()
    change(circuit)
    assert client.post("/api/simulate", json=circuit).status_code == 422


def test_floating_section_is_rejected():
    circuit = divider()
    circuit["parts"].append({"id": "R3", "type": "resistor", "value": 10})
    circuit["wires"].append(wire("R3.a", "R3.b"))
    response = client.post("/api/simulate", json=circuit)
    assert response.status_code == 422
    assert "ground" in response.json()["detail"]


def test_timeout_returns_504(monkeypatch):
    def slow(*args, **kwargs):
        assert kwargs["timeout"] == 10
        raise subprocess.TimeoutExpired("ngspice", kwargs["timeout"])

    monkeypatch.setattr(spice.subprocess, "run", slow)
    assert client.post("/api/simulate", json=divider()).status_code == 504
