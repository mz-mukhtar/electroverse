"""V-1, the discrete digital circuits, run by ngspice.

The manual gives almost no hand calculations for these, so the tests check
behaviour, and compare times with the manual's own 0.7RC estimate to within 30%.
"""

import copy
import json
import shutil
from pathlib import Path

import pytest

from test_experiments import FILES, Result, crossings, run

needs_ngspice = pytest.mark.skipif(shutil.which("ngspice") is None, reason="ngspice not installed")
SETUPS = {s["id"]: s for s in json.loads(
    (Path(__file__).parent.parent / "src/labs/digital/discrete.json").read_text())["setups"]}


def simulate(sid, **values):
    circuit = copy.deepcopy(SETUPS[sid]["circuit"])
    for part in circuit["parts"]:
        if part["id"] in values:
            part["value"] = values[part["id"]]
    result = run(circuit)
    return result, Result(circuit, result)


def switches(x, y):
    """(time, new level) each time y crosses the middle of its swing."""
    middle = (max(y) + min(y)) / 2
    return [(x[i], y[i] > middle) for i in range(1, len(y)) if (y[i] > middle) != (y[i - 1] > middle)]


@needs_ngspice
@pytest.mark.parametrize("vin, low, high", [(0, 4.9, 5.01), (5, 0, 0.2)])
def test_inverter_both_inputs(vin, low, high):
    _, data = simulate("inverter", VIN=vin)
    assert low <= data.voltage("Q1.c") <= high


@needs_ngspice
def test_schmitt_trigger_has_hysteresis():
    _, data = simulate("schmitt")
    vin, out = data.voltage("VIN.+"), data.voltage("T2.c")
    middle = (max(out) + min(out)) / 2
    at = [(vin[i], out[i] > middle) for i in range(1, len(out)) if (out[i] > middle) != (out[i - 1] > middle)]
    rising = {round(v, 1) for v, up in at if up}
    falling = {round(v, 1) for v, up in at[1:] if not up}
    assert len(rising) == 1 and len(falling) == 1, at
    assert rising.pop() - falling.pop() > 0.5


@needs_ngspice
def test_monostable_gives_one_pulse_per_trigger():
    result, data = simulate("monostable")
    found = switches(result["x"], data.voltage("T2.c"))
    widths = [b[0] - a[0] for a, b in zip(found, found[1:]) if not a[1] and b[1]]
    assert len([1 for _, up in found if not up]) == 3  # three triggers in 3 ms
    assert widths == pytest.approx([0.7 * 10e3 * 47e-9] * len(widths), rel=0.3)


@needs_ngspice
def test_astable_runs_with_both_half_periods():
    result, data = simulate("astable-fast")
    x = result["x"]

    def off_times(base):
        """How long a transistor is held off. Read on its base: the collector
        rises slowly while its capacitor recharges, which would hide the edge."""
        y = data.voltage(base)
        off = [y[i] < 0.5 for i in range(len(y))]
        starts = [i for i in range(1, len(y)) if off[i] and not off[i - 1]]
        ends = [next((k for k in range(i, len(y)) if not off[k]), None) for i in starts]
        return [x[k] - x[i] for i, k in zip(starts, ends) if k is not None and x[i] > 2e-4]  # after start-up

    for base, capacitor in (("T1.b", 10e-9), ("T2.b", 47e-9)):
        times = off_times(base)
        assert len(times) >= 3
        assert times == pytest.approx([0.7 * 10e3 * capacitor] * len(times), rel=0.3), base


@needs_ngspice
def test_slow_astable_keeps_time():
    """Every period after the first, which is start-up, is within 5% of 0.693(RB1 C4 + RB2 C3)."""
    result, data = simulate("astable-slow")
    times = crossings(result["x"], data.voltage("T1.c"))
    periods = [b - a for a, b in zip(times, times[1:])][1:]
    assert len(periods) >= 6
    assert periods == pytest.approx([0.693 * 10e3 * (150e-6 + 470e-6)] * len(periods), rel=0.05)
    # Without the tighter tolerance ngspice breaks a cycle now and then.
    assert max(periods) - min(periods) < 0.01


def test_only_the_slow_astable_asks_for_the_tighter_tolerance():
    found = [(path.name, setup["id"]) for path in FILES for setup in json.loads(path.read_text())["setups"]
             if "accurate" in setup["circuit"]["analysis"]]
    assert found == [("discrete.json", "astable-slow")]
