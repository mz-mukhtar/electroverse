"""Every expected reading in every experiment file, compared with ngspice.

A reading whose entry has a "mismatch" note is known to disagree; the test
checks that it still does, so the note cannot outlive the difference. An
experiment with any such reading is either marked "coming", or has a "note" for
students that quotes what ngspice gives ("quoted"), which is checked too.

Tolerances were fixed before comparing: passive circuits, half the last printed
digit or 0.5%; readings a semiconductor sets, half the last digit or 10%;
decibels 0.9 dB; phase 10 degrees.
"""

import cmath
import copy
import functools
import json
import math
import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from api.main import app
from api.schema import TERMINALS

client = TestClient(app)
needs_ngspice = pytest.mark.skipif(shutil.which("ngspice") is None, reason="ngspice not installed")

LABS = Path(__file__).parent.parent / "src/labs"
FILES = sorted(LABS.glob("*/*.json"))
CASES = [
    pytest.param(setup, id=f"{path.stem}-{setup['id']}")
    for path in FILES
    for setup in json.loads(path.read_text())["setups"]
    if setup["expected"]
]


@functools.cache
def simulate(circuit: str) -> dict:
    response = client.post("/api/simulate", json=json.loads(circuit))
    if response.status_code != 200:
        raise SimulationFailed(response.json()["detail"])
    return response.json()


class SimulationFailed(Exception):
    pass


def interpolate(x, y, at):
    for i in range(1, len(x)):
        if x[i] >= at - abs(at) * 1e-9:
            share = (at - x[i - 1]) / (x[i] - x[i - 1])
            return y[i - 1] + share * (y[i] - y[i - 1])
    assert at == pytest.approx(x[-1]), f"{at} is outside the recording"
    return y[-1]


def average(x, y, power=1):
    """Time average of y (or y squared), exact for straight lines between samples."""
    total = 0
    for i in range(1, len(x)):
        a, b = y[i - 1], y[i]
        total += (x[i] - x[i - 1]) * ((a + b) / 2 if power == 1 else (a * a + a * b + b * b) / 3)
    return total / (x[-1] - x[0])


def trip_level(y, given, rising):
    """What the input is when y rises, or falls, through the middle of its swing."""
    assert max(y) - min(y) > 0.1, "The output does not switch"
    middle, levels = (max(y) + min(y)) / 2, []
    for i in range(1, len(y)):
        if (y[i - 1] < middle) != (y[i] < middle) and (y[i] >= middle) == rising:
            levels.append(given[i - 1] + (middle - y[i - 1]) / (y[i] - y[i - 1]) * (given[i] - given[i - 1]))
    return sum(levels) / len(levels)


def pulse_widths(x, y):
    """How long y stays above the middle of its swing, for each complete pulse."""
    middle, start, widths = (max(y) + min(y)) / 2, None, []
    for i in range(1, len(x)):
        if (y[i - 1] < middle) == (y[i] < middle):
            continue
        at = x[i - 1] + (middle - y[i - 1]) / (y[i] - y[i - 1]) * (x[i] - x[i - 1])
        if y[i] >= middle:
            start = at
        elif start is not None:
            widths.append(at - start)
    assert widths, "No complete pulse in the recording"
    return widths


def rectified_average(x, y):
    fine = [(x[i - 1] + (x[i] - x[i - 1]) * k / 8, abs(y[i - 1] + (y[i] - y[i - 1]) * k / 8))
            for i in range(1, len(x)) for k in range(8)] + [(x[-1], abs(y[-1]))]
    return average(*zip(*fine))


def edge_time(x, y, source, rising):
    """10% to 90% of the output's step at the first matching edge of the source.

    The step runs from the output just before the source switches to the
    furthest it gets before the source switches back.
    """
    middle = (max(source) + min(source)) / 2
    high = [v > middle for v in source]
    switches = [i for i in range(1, len(x)) if high[i] != high[i - 1]]
    at = next(i for i in switches if high[i] == rising)
    end = next((i for i in switches if i > at), len(x))
    before = y[at - 1]
    after = (max if rising else min)(y[at:end])

    def crossing(share):
        level = before + share * (after - before)
        for i in range(at, end):
            if (y[i] >= level) if rising else (y[i] <= level):
                return x[i - 1] + (level - y[i - 1]) / (y[i] - y[i - 1]) * (x[i] - x[i - 1])
        raise AssertionError("No edge in the recording")

    return crossing(0.9) - crossing(0.1)


def band(x, size):
    """The peak and the width of the region within 3 dB of it."""
    top = max(range(len(x)), key=size.__getitem__)
    level = size[top] / math.sqrt(2)
    edges = []
    for step in (-1, 1):
        i = top
        while size[i] >= level:
            i += step
            assert 0 <= i < len(x), "The sweep is too narrow to find the bandwidth"
        share = (size[i - step] - level) / (size[i - step] - size[i])
        edges.append(x[i - step] + share * (x[i] - x[i - step]))
    return x[top], size[top], edges[1] - edges[0]


def crossings(x, y):
    """The times at which y rises through the middle of its swing."""
    low, high = min(y), max(y)
    assert high - low > 0.1, f"It does not oscillate (swing {high - low:.3g} V)"
    middle, margin = (high + low) / 2, (high - low) / 10
    times, armed = [], False
    for i in range(1, len(x)):
        armed = armed or y[i] < middle - margin
        if armed and y[i - 1] < middle <= y[i]:
            times.append(x[i - 1] + (middle - y[i - 1]) / (y[i] - y[i - 1]) * (x[i] - x[i - 1]))
            armed = False
    assert len(times) > 2, "Too few cycles to measure the frequency"
    return times


def crossing_frequency(x, y):
    times = crossings(x, y)
    return (len(times) - 1) / (times[-1] - times[0])


def steady_period(x, y):
    """The mean period, leaving out the first, which is start-up."""
    times = crossings(x, y)
    return (times[-1] - times[1]) / (len(times) - 2)


def cutoff(x, size, middle, direction):
    """Where the gain first falls 3 dB below its value at `middle` hertz."""
    level = interpolate(x, size, middle) / math.sqrt(2)
    i = min(range(len(x)), key=lambda k: abs(math.log(x[k] / middle)))
    while size[i] >= level:
        i += direction
        assert 0 <= i < len(x), "The sweep is too narrow to find the cut-off"
    share = (size[i - direction] - level) / (size[i - direction] - size[i])
    return x[i - direction] * (x[i] / x[i - direction]) ** share


class Result:
    """Signals of one simulation, by part."""

    def __init__(self, circuit, result):
        self.parts = {p["id"]: p for p in circuit["parts"]}
        self.result = result
        self.x = result.get("x")

    def node(self, pin):
        r = self.result
        if r["type"] == "op":
            return r["terminals"][pin]
        values = r["nodes"][r["pins"][pin]]
        return values if r["type"] == "tran" else list(map(complex, values["re"], values["im"]))

    def voltage(self, high, low=None):
        if self.result["type"] == "op":
            return self.node(high) - (self.node(low) if low else 0)
        if low is None:
            return self.node(high)
        return [a - b for a, b in zip(self.node(high), self.node(low))]

    def signal(self, part_id, quantity, stat=None):
        type_ = self.parts[part_id]["type"]
        pins = [f"{part_id}.{t}" for t in TERMINALS[type_]]
        if quantity == "current":
            found = self.result["currents"][pins[0]]
            if self.result["type"] == "ac":
                return list(map(complex, found["re"], found["im"]))
            return found
        if type_ == "bjt":  # c, b, e
            if stat == "toground" or stat == "colgain":
                return self.voltage(pins[0])
            if stat == "base":
                return self.voltage(pins[1])
            if stat == "emitter":
                return self.voltage(pins[2])
            return self.voltage(pins[0], pins[2])
        if type_ in ("timer555", "nand", "oneshot"):
            return self.voltage(f"{part_id}.{'q' if type_ == 'oneshot' else 'out'}")
        return self.voltage(pins[0], pins[1])


def measure(circuit: dict, result: dict, spec: dict) -> float:
    data = Result(circuit, result)
    stat = spec.get("stat")
    y = data.signal(spec["part"], spec["quantity"], stat)
    if result["type"] == "op":
        return y
    x = data.x
    if result["type"] == "tran":
        if stat == "at":
            return interpolate(x, y, spec["at"])
        if stat in ("rise", "fall"):
            return edge_time(x, y, data.signal(spec["over"], "voltage"), stat == "rise")
        if stat in ("triprise", "tripfall"):
            return trip_level(y, data.signal(spec["over"], "voltage"), stat == "triprise")
        return {
            "peak": lambda: max(map(abs, y)),
            "max": lambda: max(y),
            "min": lambda: min(y),
            "negmin": lambda: max(0, -min(y)),
            "negmean": lambda: -average(x, y),
            "pp": lambda: max(y) - min(y),
            "oscfreq": lambda: crossing_frequency(x, y),
            "pulse": lambda: sum(pulse_widths(x, y)) / len(pulse_widths(x, y)),
            "oscperiod": lambda: steady_period(x, y),
            "mean": lambda: average(x, y),
            "rms": lambda: math.sqrt(average(x, y, 2)),
            "acrms": lambda: math.sqrt(average(x, y, 2) - average(x, y) ** 2),
            "rectmean": lambda: rectified_average(x, y),
        }[stat]()

    # AC: relative to the swept source, or to the part named by "over".
    source = data.signal(circuit["analysis"]["source"], "voltage")
    over = spec.get("over")
    at = spec.get("at")

    def at_point(values):
        return complex(interpolate(x, [v.real for v in values], at), interpolate(x, [v.imag for v in values], at))

    if stat == "ratio":  # |V(part) / I(over)|
        return abs(at_point(y) / at_point(data.signal(over, "current")))
    if stat == "resistance":  # |V(over) / I(part)|
        return abs(at_point(data.signal(over, "voltage")) / at_point(y))
    reference = data.signal(over, spec.get("overQuantity", "voltage")) if over else source
    ratio = [v / r for v, r in zip(y, reference)]
    size = list(map(abs, ratio))
    if stat in ("peakfreq", "peakgain", "peakpp", "bandwidth", "q"):
        frequency, gain, width = band(x, size) if stat in ("bandwidth", "q") else (
            x[size.index(max(size))], max(size), None)
        return {"peakfreq": frequency, "peakgain": gain, "bandwidth": width,
                "peakpp": gain * spec.get("input", 1),
                "q": frequency / width if width else None}[stat]
    if stat in ("lowcut", "highcut"):
        return cutoff(x, size, at, -1 if stat == "lowcut" else 1)
    value = at_point(ratio)
    return {
        "gain": lambda: abs(value) * spec.get("input", 1),
        "colgain": lambda: abs(value),
        "cmrr": lambda: abs(value),  # the other gain is divided in by read()
        "db": lambda: 20 * math.log10(abs(value)),
        "pp": lambda: abs(value) * spec["input"],
        "phase": lambda: math.degrees(cmath.phase(value)),
        "delay": lambda: math.degrees(cmath.phase(value)) / 360 / at,
        "impedance": lambda: 1 / abs(value),
    }[stat]()


def run(circuit: dict) -> dict:
    return simulate(json.dumps(circuit))


def adjust(circuit: dict, goal: dict) -> float:
    """Vary one value, as a student would, until a meter reads the target."""
    part = next(p for p in circuit["parts"] if p["id"] == goal["part"])
    until = goal["until"]

    def reading(value):
        part["value"] = value
        trial = {**circuit, "analysis": {"type": "op"}}
        return measure(trial, run(trial), until) - until["value"]

    low, high = goal["low"], goal["high"]
    start, end = reading(low), reading(high)
    assert start * end <= 0, f"{goal['part']} cannot reach {until['value']} between {low} and {high}"
    for _ in range(40):
        middle = (low + high) / 2
        if (reading(middle) <= 0) == (start <= 0):
            low = middle
        else:
            high = middle
    part["value"] = (low + high) / 2
    return part["value"]


def read(setup: dict, expected: dict) -> float:
    circuit = copy.deepcopy(setup["circuit"])
    parts = {p["id"]: p for p in circuit["parts"]}
    for part_id, value in expected.get("set", {}).items():
        parts[part_id]["model" if isinstance(value, str) else "value"] = value
    setting = adjust(circuit, expected["adjust"]) if "adjust" in expected else None
    if "analysis" in expected:
        circuit["analysis"] = expected["analysis"]
    spec = expected["measure"]
    if spec.get("stat") == "setting":
        return setting
    value = measure(circuit, run(circuit), spec)
    if spec.get("stat") == "cmrr":
        other = {**circuit, "analysis": {**circuit["analysis"], "source": spec["against"]}}
        value = measure(other, run(other), spec) / value
    return value


def difference(expected: dict, actual: float) -> float:
    gap = actual - expected["value"]
    if expected.get("unit") == "°":
        gap = (gap + 180) % 360 - 180
    return abs(gap)


def compare(setup: dict, expected: dict):
    """Return (agrees, what ngspice gave or why it gave nothing)."""
    try:
        actual = read(setup, expected)
    except (SimulationFailed, AssertionError) as error:
        return False, str(error).splitlines()[0]
    # Without its own tolerance: hand values rounded to three or four figures.
    tolerance = expected.get("tolerance", max(5e-3 * abs(expected["value"]), 1e-9))
    return difference(expected, actual) <= tolerance + 1e-12, float(f"{actual:.5g}")


@needs_ngspice
@pytest.mark.parametrize("setup", CASES)
def test_expected_readings(setup):
    wrong = []
    for expected in setup["expected"]:
        agrees, actual = compare(setup, expected)
        stale = "quoted" in expected and (
            not isinstance(actual, float) or abs(actual - expected["quoted"]) > 5e-3 * abs(expected["quoted"]))
        if agrees == ("mismatch" in expected) or stale:
            wrong.append((expected["label"], expected["measure"].get("at"), expected.get("set"),
                          "hand", expected["value"], "ngspice", actual))
    assert not wrong, "\n".join(map(str, wrong))


@pytest.mark.parametrize("path", FILES, ids=lambda p: p.stem)
def test_experiments_with_mismatches_are_coming_or_explained(path):
    data = json.loads(path.read_text())
    differing = [e for s in data["setups"] for e in s["expected"] if "mismatch" in e]
    if differing and not data.get("coming"):
        note = data.get("note", "")
        for e in differing:
            hand = f"{e['value'] / 1000:g} kHz" if e["unit"] == "Hz" else f"{e['value']:g} dB"
            simulated = f"{e['quoted'] / 1000:g} kHz" if e["unit"] == "Hz" else f"{e['quoted']:g} dB"
            if not e["unit"]:
                assert e["measure"]["stat"] == "db"
            assert hand in note and simulated in note, (e["label"], hand, simulated)
