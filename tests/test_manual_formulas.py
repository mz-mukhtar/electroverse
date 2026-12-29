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

from test_experiments import Result, average, band, interpolate, run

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


def near(value, share=2e-3, floor=1e-9):
    return pytest.approx(value, rel=share, abs=floor)


def par(*r):
    return 1 / sum(1 / x for x in r)


def ac(file, setup_id, hz, source="VS1", **values):
    """The phasor voltage across a part, per volt of the source, at one frequency."""
    analysis = {"type": "ac", "source": source, "start": hz, "stop": hz, "points": 1, "scale": "log"}
    p, result, data = bench(file, setup_id, analysis, **values)
    return p, lambda part, a="a", b="b": phasor(data, f"{part}.{a}", f"{part}.{b}")


def phasor(data, a, b):
    return data.voltage(a, b)[0]


def waveform(data, part, a="a", b="b"):
    return data.x, data.voltage(f"{part}.{a}", f"{part}.{b}")


# --- I-1 DC measurements ------------------------------------------------------
@needs_ngspice
@pytest.mark.parametrize("e", [7, 10])
def test_dc_measurement_formulas(e):
    p, _, data = bench("lab1/dc-measurements", "fig1", V1=e)
    i1 = e / (p["R1"] + par(p["R2"], p["R3"]))
    v2 = e - i1 * p["R1"]
    assert amps(data, "R1") == near(i1)
    assert amps(data, "A1", "+") == near(v2 / p["R2"])
    assert amps(data, "R3") == near(v2 / p["R3"])
    assert volts(data, "VM1", "+", "-") == near(v2)


@needs_ngspice
def test_dc_two_source_formulas_and_signs():
    p, _, data = bench("lab1/dc-measurements", "fig2")
    vn = (p["V1"] / p["R4"] + p["V2"] / p["R5"]) / (1 / p["R4"] + 1 / p["R5"] + 1 / p["R6"])
    assert amps(data, "R4") == near((p["V1"] - vn) / p["R4"])
    assert amps(data, "R5") == near((vn - p["V2"]) / p["R5"])
    assert amps(data, "R6") == near(vn / p["R6"])
    assert amps(data, "R4") == near(amps(data, "R5") + amps(data, "R6"))


# --- I-2 Thevenin and Norton --------------------------------------------------
@needs_ngspice
def test_thevenin_formulas():
    p, _, open_ = bench("lab1/kirchhoff-thevenin", "open")
    e, r1, r2, r3 = (p[k] for k in ("V1", "R1", "R2", "R3"))
    vth, rth = e * r2 / (r1 + r2), r3 + par(r1, r2)
    assert volts(open_, "VM1", "+", "-") == near(vth)
    _, _, short = bench("lab1/kirchhoff-thevenin", "short")
    assert amps(short, "A1", "+") == near(vth / rth)
    q, _, load = bench("lab1/kirchhoff-thevenin", "load")
    vl = volts(load, "VM1", "+", "-")
    assert amps(load, "A1", "+") == near(vth / (rth + q["RL"]))
    assert q["RL"] * (vth / vl - 1) == near(rth)


# --- I-4 Oscilloscope ---------------------------------------------------------
@needs_ngspice
@pytest.mark.parametrize("r, c", [(500, 1e-6), (2000, 1e-7), (1000, 1e-8)])
def test_rc_phase_lead(r, c):
    _, v = ac("lab1/oscilloscope", "phase", 1000, "VS1", R1=r, C1=c)
    w = 2 * math.pi * 1000 * r * c
    out = v("R1")
    assert abs(out) == near(w / math.sqrt(1 + w * w))
    assert math.degrees(math.atan2(out.imag, out.real)) == near(math.degrees(math.atan(1 / w)))


@needs_ngspice
def test_offset_sine_values():
    p, _, data = bench("lab1/oscilloscope", "offset")
    t, v = waveform(data, "R1")
    assert average(t, v) == near(5)
    assert math.sqrt(average(t, v, 2)) == near(math.sqrt(5**2 + 10**2 / 2))


# --- I-5 Transients -----------------------------------------------------------
@needs_ngspice
def test_rc_charging_with_and_without_a_voltmeter():
    for setup, rm in (("rc", None), ("rc-meter", 1e7)):
        p, _, data = bench("lab1/rc-rl-transients", setup)
        e, r, c = p["VST1"], p["R1"], p["C1"]
        final, tau = (e, r * c) if rm is None else (e * rm / (r + rm), par(r, rm) * c)
        t, v = waveform(data, "C1")
        current = data.result["currents"]["A1.+"]
        for at in (3, 9, 30):
            vc = final * (1 - math.exp(-at / tau))
            assert interpolate(t, v, at) == near(vc)
            assert interpolate(t, current, at) == near((e - vc) / r)


@needs_ngspice
def test_rl_on_a_square_wave():
    p, _, data = bench("lab1/rc-rl-transients", "rl")
    tau = p["L1"] / p["R1"]
    t, v = waveform(data, "L1")
    # The source takes a few microseconds to switch, so look at the decay after it has.
    edge = next(i for i in range(1, len(v)) if v[i] - v[i - 1] < -0.1 and v[i] < 0)
    start = t[edge] + tau / 2
    assert interpolate(t, v, start) < -5
    assert interpolate(t, v, start + tau) / interpolate(t, v, start) == near(math.exp(-1), 0.01)


# --- I-6 Resonance ------------------------------------------------------------
@needs_ngspice
@pytest.mark.parametrize("setup", ["parallel", "parallel-10k"])
def test_parallel_resonance_formulas(setup):
    p, result, data = bench("lab1/resonance", setup)
    w0 = 1 / math.sqrt(p["L1"] * p["C1"])
    rp = (w0 * p["L1"]) ** 2 / p["RL"]
    across = par(rp, p["R2"]) if "R2" in p else rp
    q = par(p["R1"] + p["RG"], across) / (w0 * p["L1"])
    f0, gain, width = band(data.x, list(map(abs, data.voltage("C1.a", "C1.b"))))
    assert f0 == near(w0 / (2 * math.pi), 0.005)
    assert gain == near(across / (p["RG"] + p["R1"] + across), 0.01)
    assert f0 / width == near(q, 0.03)


@needs_ngspice
def test_series_resonance_formulas():
    hz = 1 / (2 * math.pi * math.sqrt(1e-3 * 680e-12))
    p, v = ac("lab1/resonance", "series", hz)
    i = 1 / (p["RG"] + p["R1"] + p["RL"])
    assert abs(v("R1")) == near(i * p["R1"])
    assert abs(v("VM1", "+", "-")) == near(i * p["RL"], 0.01)
    # Capacitor and coil are a quarter turn from the resistor and opposite each other.
    assert v("C1") / v("R1") == pytest.approx(-1j / (2 * math.pi * hz * p["C1"] * p["R1"]), rel=2e-3)
    assert (v("L1") / v("R1")).imag > 0
    # There is no 3 dB point anywhere in the manual's range.
    for f in (0.5 * hz, 1.5 * hz):
        _, away = ac("lab1/resonance", "series", f)
        assert abs(away("R1")) > 0.99 * abs(v("R1"))


@needs_ngspice
def test_radio_question():
    """628 kΩ across a 500 uH, Q = 200 coil gives 10 kHz at 1 MHz; 150 kΩ allows no more than Q = 38.5."""
    w0 = 2 * math.pi * 1e6
    rp = 200 * w0 * 500e-6
    assert rp == near(628319, 0.001)
    assert par(rp, 150e3) / (w0 * 500e-6) == near(38.5, 0.01)


# --- I-7 Periodic waveforms ---------------------------------------------------
@needs_ngspice
@pytest.mark.parametrize("setup, mean, rms", [
    ("sine", 0, 1 / math.sqrt(2)), ("triangle", 0, 1 / math.sqrt(3)),
    ("square", 0, 1), ("rectified", 2 / math.pi, 1 / math.sqrt(2)),
])
def test_waveform_averages(setup, mean, rms):
    p, _, data = bench("lab1/periodic-waveforms", setup)
    peak = 5 * p["R2"] / (p["R1"] + p["R2"])
    t, v = waveform(data, "R2")
    assert average(t, v) == pytest.approx(mean * peak, abs=0.01 * peak)
    assert math.sqrt(average(t, v, 2)) == near(rms * peak, 0.01)
