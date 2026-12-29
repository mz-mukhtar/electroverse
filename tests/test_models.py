"""One circuit per SPICE model, compared with the hand calculations.

The hand calculations used generic diode and transistor models and allow a 10
to 30% difference where a device sets the value, so these use 15%.
"""

import shutil

import pytest
from fastapi.testclient import TestClient

from api.library import MODELS, ModelFileError, parse
from api.main import app

client = TestClient(app)
needs_ngspice = pytest.mark.skipif(shutil.which("ngspice") is None, reason="ngspice not installed")


def part(pid, type_, **fields):
    return {"id": pid, "type": type_, **fields}


def simulate(parts, nets):
    """nets: groups of "part.terminal" joined together."""
    end = lambda t: dict(zip(("part", "terminal"), t.split(".")))
    wires = [{"from": end(net.split()[0]), "to": end(other)}
             for net in nets for other in net.split()[1:]]
    circuit = {"parts": [*parts, part("GND", "ground")], "wires": wires, "analysis": {"type": "op"}}
    response = client.post("/api/simulate", json=circuit)
    assert response.status_code == 200, response.text
    body = response.json()
    return body["terminals"], body["currents"]


@needs_ngspice
# Lab II-2 static curve, fed through 100 ohm: (E, IF, VF).
@pytest.mark.parametrize("e, current, vf", [
    pytest.param(0.67, 1e-3, 0.57, marks=pytest.mark.xfail(strict=True, reason=(
        "Known mismatch: the model gives 0.52 V and 1.5 mA. The datasheet curve starts "
        "at 10 mA, so this point is extrapolated."))),
    (1.69, 10e-3, 0.69), (10.8, 100e-3, 0.82), (81.0, 800e-3, 0.95),
])
def test_1n4001(e, current, vf):
    volts, amps = simulate(
        [part("V1", "vsource", value=e), part("R1", "resistor", value=100),
         part("D1", "diode", model="1N4001")],
        ["V1.+ R1.a", "R1.b D1.a", "D1.k V1.- GND.gnd"])
    assert volts["D1.a"] == pytest.approx(vf, rel=0.15)
    assert amps["D1.a"] == pytest.approx(current, rel=0.15)


@needs_ngspice
# The hand calculations have no DC zener point, so this uses the Lab II rating.
def test_zener_rating():
    volts, amps = simulate(
        [part("V1", "vsource", value=7.2), part("R1", "resistor", value=1000),
         part("D1", "zener", model="ZENER6V2")],
        ["V1.+ R1.a", "R1.b D1.k", "D1.a V1.- GND.gnd"])
    assert volts["D1.k"] == pytest.approx(6.2, rel=0.05)
    assert amps["D1.k"] == pytest.approx(1e-3, rel=0.05)


@needs_ngspice
# Lab II-5, figure 5: divider bias. Hand: IC 1.93 mA, VCE 3.60 V.
def test_bc107_bias():
    volts, amps = simulate(
        [part("V1", "vsource", value=9), part("R1", "resistor", value=120e3),
         part("R2", "resistor", value=56e3), part("RC", "resistor", value=1800),
         part("RE", "resistor", value=1000), part("Q1", "bjt", model="BC107")],
        ["V1.+ R1.a RC.a", "R1.b R2.a Q1.b", "RC.b Q1.c", "Q1.e RE.a",
         "V1.- R2.b RE.b GND.gnd"])
    assert amps["Q1.c"] == pytest.approx(1.93e-3, rel=0.15)
    assert volts["Q1.c"] - volts["Q1.e"] == pytest.approx(3.60, rel=0.15)
    assert amps["Q1.c"] + amps["Q1.b"] + amps["Q1.e"] == pytest.approx(0, abs=1e-9)


def push_pull():
    """Lab III-1 at DC (capacitors left out), with Rcd = 0 and R7 = 1k."""
    resistors = {"R1": 18e3, "R2": 220, "R3": 1800, "R4": 4700, "R5": 1800, "R7": 1000}
    return simulate(
        [part("V1", "vsource", value=12),
         *(part(k, "resistor", value=v) for k, v in resistors.items()),
         part("T1", "bjt", model="BC107"), part("T2", "bjt", model="BD237"),
         part("T3", "bjt", model="BD234")],
        ["V1.+ R1.a R2.a R3.a T2.c", "R1.b R4.a T1.b", "R2.b T1.c", "T1.e R7.a",
         "R3.b T2.b T3.b R5.a", "T2.e T3.e", "V1.- R4.b R7.b R5.b T3.c GND.gnd"])


@needs_ngspice
def test_push_pull_bias():
    volts, amps = push_pull()
    assert volts["T1.b"] == pytest.approx(2.46, rel=0.15)
    assert volts["T1.e"] == pytest.approx(1.81, rel=0.15)
    assert volts["T1.c"] == pytest.approx(11.6, rel=0.05)
    # BD237 and BD234: bases and emitters all sit at half the supply.
    for terminal in ("T2.b", "T2.e", "T3.b", "T3.e"):
        assert volts[terminal] == pytest.approx(6.0, rel=0.05)
    assert -amps["V1.+"] == pytest.approx(5.7e-3, rel=0.15)


@needs_ngspice
# Lab III-4, +/-12 V supplies. Inverting: R1 50k, Rf 100k gives -2 V1.
@pytest.mark.parametrize("v1, expected", [(1.0, -2.0), (-4.0, 8.0)])
def test_lm741_inverting(v1, expected):
    volts, _ = simulate(
        [part("VP", "vsource", value=12), part("VN", "vsource", value=12),
         part("V1", "vsource", value=v1), part("R1", "resistor", value=50e3),
         part("RF", "resistor", value=100e3), part("RL", "resistor", value=10e3),
         part("U1", "opamp", model="LM741")],
        ["VP.+ U1.vcc", "VN.- U1.vee", "V1.+ R1.a", "R1.b RF.a U1.-", "RF.b U1.out RL.a",
         "U1.+ VP.- VN.+ V1.- RL.b GND.gnd"])
    # The 80 nA bias current adds a few millivolts.
    assert volts["U1.out"] == pytest.approx(expected, abs=0.02)


@needs_ngspice
# The same amplifier driven into the rails. Hand: about 10.5 V.
@pytest.mark.parametrize("v1, sign", [(8.0, -1), (-8.0, 1)])
def test_lm741_saturates(v1, sign):
    volts, _ = simulate(
        [part("VP", "vsource", value=12), part("VN", "vsource", value=12),
         part("V1", "vsource", value=v1), part("R1", "resistor", value=50e3),
         part("RF", "resistor", value=100e3), part("U1", "opamp", model="LM741")],
        ["VP.+ U1.vcc", "VN.- U1.vee", "V1.+ R1.a", "R1.b RF.a U1.-", "RF.b U1.out",
         "U1.+ VP.- VN.+ V1.- GND.gnd"])
    assert volts["U1.out"] == pytest.approx(sign * 10.5, rel=0.1)


def test_allowed_models_are_loaded():
    assert set(MODELS) == {"1N4001", "ZENER6V2", "BC107", "BD237", "BD234", "LM741"}


@pytest.mark.parametrize("type_, model", [
    ("diode", "1N4007"), ("bjt", "LM741"), ("diode", "1N4001\n.control\nshell id\n.endc"),
])
def test_other_model_names_are_rejected(type_, model):
    circuit = {"parts": [part("D1", type_, model=model)], "wires": [], "analysis": {"type": "op"}}
    assert client.post("/api/simulate", json=circuit).status_code == 422


@pytest.mark.parametrize("text", [
    ".control\nshell id\n.endc", ".include /etc/passwd", ".lib x.lib tt", "shell id",
    ".subckt a b c\n.include x\n.ends", "R1 1 0 1k", ".subckt a b c\nR1 b c 1",
    "*# shell id",
])
def test_unsafe_model_files_are_rejected(text):
    with pytest.raises(ModelFileError):
        parse(text)


