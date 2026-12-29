"""Sources, transient and AC sweep, checked against textbook results."""

import math
import shutil

import pytest
from fastapi.testclient import TestClient

from api.main import app
from api.spice import parse_raw

client = TestClient(app)
needs_ngspice = pytest.mark.skipif(shutil.which("ngspice") is None, reason="ngspice not installed")


def circuit(source, second, analysis):
    """source -> R 1k -> `second` -> ground."""
    wire = lambda a, b: {"from": dict(zip(("part", "terminal"), a.split("."))),
                         "to": dict(zip(("part", "terminal"), b.split(".")))}
    return {
        "parts": [{"id": "V1", **source}, {"id": "R1", "type": "resistor", "value": 1000},
                  {"id": "X", **second}, {"id": "GND", "type": "ground"}],
        "wires": [wire("V1.+", "R1.a"), wire("R1.b", "X.a"), wire("X.b", "V1.-"),
                  wire("V1.-", "GND.gnd")],
        "analysis": analysis,
    }


RESISTOR = {"type": "resistor", "value": 1000}
CAPACITOR = {"type": "capacitor", "value": 1e-6}
INDUCTOR = {"type": "inductor", "value": 0.1}
SINE = {"type": "sine", "value": 5, "frequency": 100}
TRAN = {"type": "tran", "stop": 0.02, "step": 1e-4}


def run(body):
    response = client.post("/api/simulate", json=body)
    assert response.status_code == 200, response.text
    return response.json()


def signal(result, pin):
    return result["nodes"][result["pins"][pin]]


@needs_ngspice
def test_rc_step_response():
    body = run(circuit({"type": "step", "value": 10}, CAPACITOR,
                       {"type": "tran", "stop": 5e-3, "step": 1e-5}))
    assert len(body["x"]) == 501
    at_tau = body["x"].index(pytest.approx(1e-3))
    assert signal(body, "X.a")[at_tau] == pytest.approx(10 * (1 - math.exp(-1)), rel=2e-3)
    assert body["currents"]["X.a"][at_tau] == pytest.approx(0.01 * math.exp(-1), rel=2e-3)
    assert body["currents"]["R1.a"][at_tau] == pytest.approx(body["currents"]["X.a"][at_tau])


@needs_ngspice
def test_rl_step_response():
    body = run(circuit({"type": "step", "value": 10}, INDUCTOR,
                       {"type": "tran", "stop": 5e-4, "step": 1e-6}))
    at_tau = body["x"].index(pytest.approx(1e-4))
    assert body["currents"]["X.a"][at_tau] == pytest.approx(0.01 * (1 - math.exp(-1)), rel=2e-3)


@needs_ngspice
@pytest.mark.parametrize("kind, rms", [("sine", 5 / math.sqrt(2)), ("square", 5.0),
                                       ("triangle", 5 / math.sqrt(3))])
def test_waveforms(kind, rms):
    body = run(circuit({"type": kind, "value": 5, "frequency": 100}, RESISTOR, TRAN))
    values = signal(body, "V1.+")[:-1]  # two whole periods
    assert max(values) == pytest.approx(5, rel=1e-2)
    assert min(values) == pytest.approx(-5, rel=1e-2)
    assert math.sqrt(sum(v * v for v in values) / len(values)) == pytest.approx(rms, rel=1e-2)
    assert sum(values) / len(values) == pytest.approx(0, abs=0.06)


@needs_ngspice
def test_triangle_repeats():
    body = run(circuit({"type": "triangle", "value": 5, "frequency": 100}, RESISTOR, TRAN))
    at = lambda t: signal(body, "V1.+")[body["x"].index(pytest.approx(t))]
    for t, v in [(0, 0), (2.5e-3, 5), (7.5e-3, -5), (12.5e-3, 5), (17.5e-3, -5)]:
        assert at(t) == pytest.approx(v, abs=0.01)


@needs_ngspice
def test_rectified_sine_and_offset():
    body = run(circuit({**SINE, "rectify": True, "offset": 1}, RESISTOR, TRAN))
    values = signal(body, "V1.+")[:-1]
    assert min(values) == pytest.approx(1, abs=0.01)
    assert sum(values) / len(values) == pytest.approx(1 + 10 / math.pi, rel=1e-2)
    assert max(body["currents"]["V1.-"]) == pytest.approx(6 / 2000, rel=1e-2)


@needs_ngspice
def test_recording_can_start_later():
    body = run(circuit(SINE, RESISTOR, {**TRAN, "start": 0.01}))
    assert body["x"][0] == pytest.approx(0.01, abs=2e-4)
    assert body["x"][-1] == pytest.approx(0.02)
    assert len(body["x"]) <= 101


@needs_ngspice
@pytest.mark.parametrize("scale", ["log", "linear"])
def test_rc_low_pass_sweep(scale):
    corner = 1 / (2 * math.pi * 1000 * 1e-6)
    body = run(circuit(SINE, CAPACITOR, {"type": "ac", "source": "V1", "start": corner,
                                         "stop": corner * 100, "points": 21, "scale": scale}))
    assert 20 <= len(body["x"]) <= 21
    out = signal(body, "X.a")
    assert math.hypot(out["re"][0], out["im"][0]) == pytest.approx(1 / math.sqrt(2))
    assert math.degrees(math.atan2(out["im"][0], out["re"][0])) == pytest.approx(-45)
    assert "V1.+" in body["currents"]


@needs_ngspice
def test_single_frequency():
    body = run(circuit(SINE, RESISTOR, {"type": "ac", "source": "V1", "start": 50, "stop": 50,
                                        "points": 1}))
    assert body["x"] == [50]


@needs_ngspice
def test_series_capacitors_have_a_dc_path():
    body = circuit({"type": "vsource", "value": 10}, CAPACITOR, {"type": "op"})
    body["parts"][1] = {"id": "R1", "type": "capacitor", "value": 1e-6}
    assert run(body)["type"] == "op"


@pytest.mark.parametrize("analysis", [
    {"type": "tran", "stop": 1, "step": 1e-4},
    {"type": "tran", "stop": 100, "step": 1e-3, "start": 99},
    {"type": "tran", "stop": 1, "step": 1e-3, "start": 2},
    {"type": "tran", "stop": 10, "step": 0.01},  # 1000 cycles of the 100 Hz source
    {"type": "ac", "source": "V1", "start": 1, "stop": 10, "points": 2001},
    {"type": "ac", "source": "R1", "start": 1, "stop": 10, "points": 10},
    {"type": "ac", "source": "V1", "start": 10, "stop": 1, "points": 10},
    {"type": "tran", "stop": 1},
])
def test_limits(analysis):
    response = client.post("/api/simulate", json=circuit(SINE, RESISTOR, analysis))
    assert response.status_code == 422, response.text


def test_inductor_across_source_is_a_short():
    body = circuit(SINE, INDUCTOR, {"type": "op"})
    body["wires"].append({"from": {"part": "X", "terminal": "a"}, "to": {"part": "V1", "terminal": "+"}})
    response = client.post("/api/simulate", json=body)
    assert response.status_code == 422
    assert "Short circuit" in response.json()["detail"]


def test_parser_skips_repeated_headers():
    header = "Variables:\n\t0\ttime\ttime\n\t1\tv(a)\tvoltage\nValues:\n"
    text = "Title: t\n" + header + header + "0\t0.0\n\t1.0\n1\t0.5\n\t2.0\n"
    assert parse_raw(text) == {"time": [0.0, 0.5], "v(a)": [1.0, 2.0]}
