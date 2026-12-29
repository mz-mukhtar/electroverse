"""Every expected reading in every experiment file, compared with ngspice.

A reading whose entry has a "mismatch" note is known to disagree; the test
checks that it still does, so the note cannot outlive the difference.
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
CASES = [
    pytest.param(setup, id=f"{path.stem}-{setup['id']}")
    for path in sorted(LABS.glob("*/*.json"))
    for setup in json.loads(path.read_text())["setups"]
    if setup["expected"]
]


@functools.cache
def simulate(circuit: str) -> dict:
    response = client.post("/api/simulate", json=json.loads(circuit))
    assert response.status_code == 200, response.text
    return response.json()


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


def measure(circuit: dict, result: dict, spec: dict) -> float:
    parts = {p["id"]: p for p in circuit["parts"]}
    stat = spec.get("stat")

    def signal(part_id, quantity):
        first, second = (f"{part_id}.{t}" for t in TERMINALS[parts[part_id]["type"]][:2])
        if result["type"] == "op":
            if quantity == "current":
                return result["currents"][first]
            return result["terminals"][first] - result["terminals"][second]
        if quantity == "current":
            found = result["currents"][first]
            values = found if result["type"] == "tran" else list(map(complex, found["re"], found["im"]))
        else:
            high, low = (result["nodes"][result["pins"][pin]] for pin in (first, second))
            if result["type"] == "tran":
                values = [a - b for a, b in zip(high, low)]
            else:
                values = [complex(a, b) - complex(c, d)
                          for a, b, c, d in zip(high["re"], high["im"], low["re"], low["im"])]
        return values

    y = signal(spec["part"], spec["quantity"])
    if result["type"] == "op":
        return y
    x = result["x"]
    if result["type"] == "tran":
        if stat == "at":
            return interpolate(x, y, spec["at"])
        if stat in ("rise", "fall"):
            return edge_time(x, y, signal(spec["over"], "voltage"), stat == "rise")
        return {
            "peak": lambda: max(map(abs, y)),
            "mean": lambda: average(x, y),
            "rms": lambda: math.sqrt(average(x, y, 2)),
            "acrms": lambda: math.sqrt(average(x, y, 2) - average(x, y) ** 2),
            "rectmean": lambda: rectified_average(x, y),
        }[stat]()

    # AC: everything is relative to the swept source.
    reference = signal(circuit["analysis"]["source"], "voltage")
    ratio = [v / r for v, r in zip(y, reference)]
    size = list(map(abs, ratio))
    if stat in ("peakfreq", "peakgain", "peakpp", "bandwidth", "q"):
        frequency, gain, width = band(x, size) if stat in ("bandwidth", "q") else (
            x[size.index(max(size))], max(size), None)
        return {"peakfreq": frequency, "peakgain": gain, "bandwidth": width,
                "peakpp": gain * spec.get("input", 1),
                "q": frequency / width if width else None}[stat]
    at = spec["at"]
    value = complex(interpolate(x, [r.real for r in ratio], at), interpolate(x, [r.imag for r in ratio], at))
    if stat == "ratio":  # |V(part) / I(over)|
        through = signal(spec["over"], "current")
        value /= complex(*(interpolate(x, [(i / r).real if k == 0 else (i / r).imag
                                           for i, r in zip(through, reference)], at) for k in (0, 1)))
        return abs(value)
    return {
        "gain": lambda: abs(value),
        "db": lambda: 20 * math.log10(abs(value)),
        "pp": lambda: abs(value) * spec["input"],
        "phase": lambda: math.degrees(cmath.phase(value)),
        "delay": lambda: math.degrees(cmath.phase(value)) / 360 / at,
        "impedance": lambda: 1 / abs(value),
    }[stat]()


def read(setup: dict, expected: dict) -> float:
    circuit = copy.deepcopy(setup["circuit"])
    parts = {p["id"]: p for p in circuit["parts"]}
    for part_id, value in expected.get("set", {}).items():
        parts[part_id]["value"] = value
    if "analysis" in expected:
        circuit["analysis"] = expected["analysis"]
    result = simulate(json.dumps(circuit))
    return measure(circuit, result, expected["measure"])


@needs_ngspice
@pytest.mark.parametrize("setup", CASES)
def test_expected_readings(setup):
    wrong = []
    for expected in setup["expected"]:
        actual = read(setup, expected)
        # Without its own tolerance: hand values rounded to three or four figures.
        tolerance = expected.get("tolerance", max(5e-3 * abs(expected["value"]), 1e-9))
        agrees = abs(actual - expected["value"]) <= tolerance + 1e-12
        if agrees == ("mismatch" in expected):
            wrong.append((expected["label"], expected["measure"].get("at"), expected.get("set"),
                          "hand", expected["value"], "ngspice", float(f"{actual:.5g}")))
    assert not wrong, "\n".join(map(str, wrong))
