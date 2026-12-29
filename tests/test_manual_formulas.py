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


def degrees(z):
    return math.degrees(math.atan2(z.imag, z.real))


# --- II-1 Basic measurements --------------------------------------------------
@needs_ngspice
@pytest.mark.parametrize("setup, across", [("meter-r3", "R3"), ("meter-r2", "R2"), ("meter-r1", "R1")])
def test_voltmeter_loading(setup, across):
    p, _, data = bench("lab2/basic-measurements", setup)
    loop = p["R1"] + p["R2"] + p["R3"] + p["R4"]
    rth = p[across] * (loop - p[across]) / loop
    true = p["V1"] * p[across] / loop
    assert abs(volts(data, "RM")) == near(true * p["RM"] / (p["RM"] + rth))


# --- II-2 Diode ----------------------------------------------------------------
@needs_ngspice
def test_diode_slope_gives_eta():
    """Between two small forward currents, V = eta VT ln(I2/I1) with the model's eta of 1.984."""
    points = []
    for e in (0.67, 0.8):
        _, _, data = bench("lab2/diode-characteristics", "forward", V1=e)
        points.append((volts(data, "VM1", "+", "-"), amps(data, "A1", "+")))
    (v1, i1), (v2, i2) = points
    assert (v2 - v1) / (0.025865 * math.log(i2 / i1)) == near(1.984, 0.03)


@needs_ngspice
@pytest.mark.parametrize("setup, breakdown_side", [("oscillogram", -1), ("reversed", 1)])
def test_oscillogram_signs(setup, breakdown_side):
    """Y is the voltage across R4: forward current as drawn is positive, and so is breakdown when turned round."""
    _, _, data = bench("lab2/diode-characteristics", setup, VS=12)
    _, x = waveform(data, "R3")
    _, y = waveform(data, "R4")
    at_top, at_bottom = y[x.index(max(x))], y[x.index(min(x))]
    if breakdown_side < 0:
        assert at_top > 0.01  # forward conduction at positive X
        assert min(x) < -5 and at_bottom < 0  # breakdown needs a large negative X
    else:
        assert max(x) > 5 and at_top > 0.001  # breakdown at positive X
        assert at_bottom < -0.01  # forward conduction at negative X


# --- II-3 Power supply ----------------------------------------------------------
@needs_ngspice
def test_rectifier_and_filter_formulas():
    _, _, half = bench("lab2/power-supply", "half")
    t, v = waveform(half, "R3")
    peak = max(v)
    assert average(t, v) == near(peak / math.pi, 0.1)

    p, _, data = bench("lab2/power-supply", "bridge-c1")
    t, e1 = waveform(data, "VM1", "+", "-")
    load, c, period = p["R1"] + p["R3"], p["C1"], 0.02
    # The estimates assume the capacitor discharges for the whole half period, so they err high.
    ripple = max(e1) * period / (2 * load * c)
    assert 0.6 * ripple < max(e1) - min(e1) < ripple
    assert average(t, e1) == near(max(e1) * (1 - period / (4 * load * c)), 0.05)

    p, _, data = bench("lab2/power-supply", "bridge-pi")
    t, e1 = waveform(data, "VM1", "+", "-")
    _, e2 = waveform(data, "R3")
    assert average(t, e2) == near(average(t, e1) * p["R3"] / (p["R1"] + p["R3"]), 0.01)

    def factor(y):
        return math.sqrt(max(average(t, y, 2) - average(t, y) ** 2, 0)) / average(t, y)

    predicted = factor(e1) / (2 * (2 * math.pi * 50) * p["C2"] * par(p["R1"], p["R3"]))
    assert factor(e2) == near(predicted, 0.15)


# --- II-5 Biasing ---------------------------------------------------------------
@needs_ngspice
def test_bias_thevenin_equivalent():
    p, _, data = bench("lab2/biasing", "divider")
    ic, ie = amps(data, "RC"), amps(data, "RE")
    ib = ie - ic
    vbb = p["VCC"] * p["R2"] / (p["R1"] + p["R2"])
    vbe = volts(data, "Q1", "b", "e")
    assert vbb == near(ib * par(p["R1"], p["R2"]) + vbe + ie * p["RE"])


# --- II-6 h-parameters ----------------------------------------------------------
@needs_ngspice
def test_amplifier_gains_and_their_signs():
    p, v = ac("lab2/h-parameters", "gain", 1000, "VS")
    analysis = {"type": "ac", "source": "VS", "start": 1000, "stop": 1000, "points": 1, "scale": "log"}
    _, _, data = bench("lab2/h-parameters", "gain", analysis)
    i_in, i_load = data.signal("AI", "current")[0], data.signal("AL", "current")[0]
    av = v("RL") / v("VMI", "+", "-")
    rin = v("VMI", "+", "-") / i_in
    assert abs(degrees(av)) > 170 and abs(degrees(i_load / i_in)) > 170
    assert i_load / i_in == pytest.approx(av * rin / p["RL"], rel=2e-3)
    assert v("RL") / v("VS", "+", "-") == pytest.approx(av * rin / (p["RS"] + rin), rel=2e-3)


@needs_ngspice
def test_measuring_hie_and_hfe():
    """The approximate formulas against the same quantities from the signals themselves."""
    analysis = {"type": "ac", "source": "VS", "start": 1000, "stop": 1000, "points": 1, "scale": "log"}
    p, _, data = bench("lab2/h-parameters", "part1", analysis, Rv=353000)
    es, ei, eo = (phasor(data, a, b) for a, b in (("VS.+", "VS.-"), ("VMI.+", "VMI.-"), ("VMO.+", "VMO.-")))
    ib = (es - ei) / p["RS"] - ei / (p["Rv"] + p["Rb"])
    ic = data.signal("AC", "current")[0]
    assert abs(ei / es * p["RS"]) == near(abs(ei / ib), 0.05)
    assert abs(eo / es * p["RS"] / p["RC"]) == near(abs(ic / ib), 0.05)
    assert abs(degrees(eo / es)) > 170


# --- II-7 Frequency response -----------------------------------------------------
@needs_ngspice
def test_mid_band_and_cut_offs():
    p, v = ac("lab2/frequency-response", "without", 2000, "VS")
    mid = v("RL")
    assert abs(degrees(mid)) > 170
    # Mid-band gain from the simulated transistor's own input resistance.
    base = v("Q1", "b", "e")
    ic_over_vb = abs(mid / base) / par(p["R3"], p["RL"])
    assert 0.06 < ic_over_vb < 0.09  # gm = q Ic / kT, about 0.078 S at 2 mA
    _, with_c = ac("lab2/frequency-response", "with", 2000, "VS")
    assert abs(with_c("RL")) == near(abs(mid), 0.01)


def sweep(file, setup_id, hz, source, **values):
    analysis = {"type": "ac", "source": source, "start": hz, "stop": hz, "points": 1, "scale": "log"}
    p, _, data = bench(file, setup_id, analysis, **values)
    return p, data


# --- III-1 push-pull ------------------------------------------------------------
@needs_ngspice
def test_push_pull_bias_drop_and_phase():
    p, _, data = bench("lab3/push-pull", "dc")
    drop = volts(data, "Rcd")
    assert drop == near(data.voltage("T2.b") - data.voltage("T3.b"))
    assert 0 < drop < 1.0  # 70 ohms is not enough for two base-emitter drops
    _, _, signal = bench("lab3/push-pull", "signal", Rcd=390)
    t, v = waveform(signal, "R6")
    _, vin = waveform(signal, "VS", "+", "-")
    peak = vin.index(max(vin))
    assert v[peak] < 0  # the output is inverted


# --- III-2 feedback ---------------------------------------------------------------
@needs_ngspice
def test_series_feedback_gain():
    p, data = sweep("lab3/feedback", "none", 1000, "VS")
    gain = phasor(data, "VMO.+", "VMO.-") / phasor(data, "VMI.+", "VMI.-")
    _, _, dc = bench("lab3/feedback", "dc")
    re = 0.025865 / amps(dc, "R7")
    assert abs(degrees(gain)) > 170
    assert abs(gain) == near(p["R5"] / (re + p["R6"] + p["R7"]), 0.05)


# --- III-3 differential -----------------------------------------------------------
@needs_ngspice
def test_differential_gain_signs():
    p, data = sweep("lab3/differential", "gain", 1000, "VA")
    drive = phasor(data, "VA.+", "VA.-")
    o1, o2 = (data.voltage(pin)[0] / drive for pin in ("T1.c", "T2.c"))
    od = phasor(data, "VOD.+", "VOD.-") / drive
    assert abs(degrees(o1)) > 160 and abs(degrees(o2)) < 20 and abs(degrees(od)) > 160
    assert abs(o1) == near(abs(od) / 2, 0.02) and abs(o2) == near(abs(od) / 2, 0.02)


# --- III-4 op-amps ----------------------------------------------------------------
@needs_ngspice
def test_op_amp_formulas():
    p, _, data = bench("lab3/op-amp", "inverting")
    assert volts(data, "RL") == near(-p["Rf"] / p["R1"] * p["V1"], 0.01)
    p, _, data = bench("lab3/op-amp", "summer")
    assert volts(data, "RL") == near(-p["Rf"] * (p["V1"] / p["R1"] + p["V2"] / p["R2"]), 0.01)
    p, _, data = bench("lab3/op-amp", "noninverting")
    assert volts(data, "RL") == near((1 + p["Rf"] / p["R1"]) * p["V1"], 0.01)


@needs_ngspice
@pytest.mark.parametrize("hz", [100, 1000, 10000])
def test_open_loop_gain_formula(hz):
    _, data = sweep("lab3/op-amp", "open-loop", hz, "V1")
    v1, vo = phasor(data, "V1.+", "V1.-"), phasor(data, "VMO.+", "VMO.-")
    vn = phasor(data, "VMN.+", "VMN.-")
    assert -300 * vo / (v1 + vo) == pytest.approx(-vo / vn, rel=0.02)


# --- III-5 RC oscillators ----------------------------------------------------------
@needs_ngspice
@pytest.mark.parametrize("x", [0.1, 1 / math.sqrt(6), 1, 10])
def test_rc_network_formulas(x):
    hz = x / (2 * math.pi * 3900 * 1e-8)
    _, data = sweep("lab3/rc-oscillators", "shift", hz, "VS")
    got = phasor(data, "R3.a", "R3.b") / phasor(data, "VS.+", "VS.-")
    assert got == pytest.approx(1 / complex(1 - 5 / x**2, -(6 / x - 1 / x**3)), rel=2e-3)
    assert abs(got) == near(1 / math.sqrt(1 + 26 / x**2 + 13 / x**4 + 1 / x**6))

    _, data = sweep("lab3/rc-oscillators", "wien-net", hz, "VS")
    got = phasor(data, "C2.a", "C2.b") / phasor(data, "VS.+", "VS.-")
    assert abs(got) == near(1 / math.sqrt(9 + (1 / x - x) ** 2))
    assert degrees(got) == pytest.approx(math.degrees(math.atan((1 / x - x) / 3)), abs=0.1)


# --- III-6 LC oscillators ------------------------------------------------------------
@needs_ngspice
def test_lc_feedback_is_inverted_and_in_the_stated_ratio():
    """In the running Colpitts circuit the two tank ends are opposite, and CA/CB apart."""
    _, _, data = bench("lab3/lc-oscillators", "colpitts", R1=120000, R2=39000)
    t, out = waveform(data, "CA")
    _, back = waveform(data, "CB2", "b", "a")
    mean_out, mean_back = average(t, out), average(t, back)
    product = [(a - mean_out) * (b - mean_back) for a, b in zip(out, back)]
    assert average(t, product) < 0
    ratio = math.sqrt((average(t, back, 2) - mean_back**2) / (average(t, out, 2) - mean_out**2))
    # The base loads the tank, so the running circuit feeds back less than CA/CB, as the page says.
    assert 0.6 * 680e-12 / 10e-9 < ratio < 680e-12 / 10e-9


# --- Voltage divider -----------------------------------------------------------
@needs_ngspice
def test_voltage_divider():
    p, _, data = bench("divider/voltage-divider", "divider", R2=3300)
    assert volts(data, "R2") == near(p["V1"] * p["R2"] / (p["R1"] + p["R2"]))


# --- V-1 discrete circuits -----------------------------------------------------
def rising(t, v, level):
    return [t[i] for i in range(1, len(v)) if v[i - 1] < level <= v[i]]


@needs_ngspice
def test_inverter_and_astable():
    for vin, check in ((0, lambda v: v > 4.9), (5, lambda v: v < 0.3)):
        _, _, data = bench("digital/discrete", "inverter", VIN=vin)
        assert check(volts(data, "VMO", "+", "-"))
    p, _, data = bench("digital/discrete", "astable-fast")
    t, v = data.x, data.voltage("T2.c")
    edges = rising(t, v, 6)
    period = (edges[-1] - edges[-4]) / 3
    ideal = 0.7 * (p["RB1"] * p["C2"] + p["RB2"] * p["C1"])
    assert period == near(ideal, 0.2)


@needs_ngspice
def test_monostable_width():
    p, _, data = bench("digital/discrete", "monostable")
    t, v = data.x, data.voltage("T2.c")
    low = [i for i in range(1, len(v)) if v[i] < 6 <= v[i - 1]][-2]
    end = next(i for i in range(low, len(v)) if v[i] >= 6)
    assert t[end] - t[low] == near(0.7 * p["RB1"] * p["C1"], 0.25)


# --- V-3 D/A converter ----------------------------------------------------------
@needs_ngspice
@pytest.mark.parametrize("setup", ["weighted", "ladder"])
@pytest.mark.parametrize("code", [1, 8, 15])
def test_converter_output(setup, code):
    bits = {f"B{i}": -8 if code >> i & 1 else 0 for i in range(4)}
    _, _, data = bench("digital/dac", setup, **bits)
    assert volts(data, "RL") == pytest.approx(8 * code / 16, abs=0.02)
