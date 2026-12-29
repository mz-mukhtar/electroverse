import json
import shutil
import subprocess
import threading
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from api import spice
from api.main import app
from api.schema import Circuit
from api.netlist import build_netlist

client = TestClient(app)
needs_ngspice = pytest.mark.skipif(shutil.which("ngspice") is None, reason="ngspice not installed")

EXPERIMENT = Path(__file__).parent.parent / "src/labs/divider/voltage-divider.json"


def divider():
    return json.loads(EXPERIMENT.read_text())["setups"][0]["circuit"]


def wire(a, b):
    return {"from": dict(zip(("part", "terminal"), a.split("."))),
            "to": dict(zip(("part", "terminal"), b.split(".")))}


def test_netlist_uses_generated_names():
    netlist, _, _ = build_netlist(Circuit.model_validate(divider()))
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
    assert body["currents"]["R1.a"] == pytest.approx(2.5e-3)
    assert body["currents"]["R1.b"] == pytest.approx(-2.5e-3)
    # The source delivers current, so current flows out of its + terminal.
    assert body["currents"]["V1.+"] == pytest.approx(-2.5e-3)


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
    lambda c: c.update(analysis={"type": "noise"}),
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
    assert "Floating: R3" in response.json()["detail"]


def test_timeout_returns_504(monkeypatch):
    def slow(*args, **kwargs):
        assert kwargs["timeout"] == 10
        raise subprocess.TimeoutExpired("ngspice", kwargs["timeout"])

    monkeypatch.setattr(spice.subprocess, "run", slow)
    assert client.post("/api/simulate", json=divider()).status_code == 504


@needs_ngspice
def test_ammeter_reads_series_current():
    circuit = divider()
    circuit["parts"].append({"id": "A1", "type": "ammeter"})
    circuit["wires"][1] = wire("R1.b", "A1.+")
    circuit["wires"].append(wire("A1.-", "R2.a"))
    body = client.post("/api/simulate", json=circuit).json()
    assert body["currents"]["A1.+"] == pytest.approx(2.5e-3)
    assert body["terminals"]["A1.+"] == pytest.approx(body["terminals"]["A1.-"])


@pytest.mark.parametrize("count, status", [(101, 422), (5000, 413)])
def test_oversized_circuits_are_rejected(count, status):
    circuit = divider()
    circuit["parts"] = [{"id": f"R{i}", "type": "resistor", "value": 1} for i in range(count)]
    assert client.post("/api/simulate", json=circuit).status_code == status


def test_busy_simulator_returns_503(monkeypatch):
    slots = threading.BoundedSemaphore(1)
    slots.acquire()
    monkeypatch.setattr(spice, "_slots", slots)
    monkeypatch.setattr(spice, "QUEUE_SECONDS", 0.01)
    response = client.post("/api/simulate", json=divider())
    assert response.status_code == 503
    assert response.headers["Retry-After"] == "5"


def test_runs_are_limited(monkeypatch):
    lock, running, peak = threading.Lock(), [0], [0]

    def fake(netlist):
        with lock:
            running[0] += 1
            peak[0] = max(peak[0], running[0])
        time.sleep(0.05)
        with lock:
            running[0] -= 1
        return {}

    monkeypatch.setattr(spice, "_run", fake)
    threads = [threading.Thread(target=spice.run, args=("",)) for _ in range(6)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert peak[0] == spice.MAX_RUNS


def message(circuit):
    response = client.post("/api/simulate", json=circuit)
    assert response.status_code == 422, response.text
    detail = response.json()["detail"]
    return detail if isinstance(detail, str) else detail[0]["msg"]


def test_empty_board_message():
    assert message({"parts": [], "wires": [], "analysis": {"type": "op"}}).startswith("The board is empty")


def test_missing_ground_message():
    circuit = divider()
    circuit["parts"].pop()
    circuit["wires"].pop()
    assert message(circuit).startswith("There is no ground")


@pytest.mark.parametrize("extra", [
    [wire("V1.+", "V1.-")],
    [wire("R1.a", "R2.b")],
])
def test_shorted_source_message(extra):
    circuit = divider()
    circuit["wires"] += extra
    assert message(circuit).startswith("Short circuit at V1")


def test_ammeter_across_source_is_a_short():
    circuit = divider()
    circuit["parts"].append({"id": "A1", "type": "ammeter"})
    circuit["wires"] += [wire("A1.+", "V1.+"), wire("A1.-", "V1.-")]
    assert message(circuit).startswith("Short circuit at A1")


def test_dangling_voltmeter_message():
    circuit = divider()
    circuit["parts"].append({"id": "VM1", "type": "voltmeter"})
    circuit["wires"].append(wire("VM1.+", "VM1.-"))
    assert "voltmeter VM1" in message(circuit)


@needs_ngspice
def test_voltmeter_does_not_load_the_circuit():
    circuit = divider()
    circuit["parts"].append({"id": "VM1", "type": "voltmeter"})
    circuit["wires"] += [wire("VM1.+", "R2.a"), wire("VM1.-", "R2.b")]
    body = client.post("/api/simulate", json=circuit).json()
    assert body["terminals"]["VM1.+"] - body["terminals"]["VM1.-"] == pytest.approx(2.5)
