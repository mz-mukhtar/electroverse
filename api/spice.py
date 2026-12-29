"""Runs ngspice. All simulation results come from here."""

import os
import subprocess
import tempfile
import threading
from pathlib import Path

TIMEOUT_SECONDS = 10
# How many ngspice processes may run at once, and how long a request waits.
MAX_RUNS = max(1, int(os.environ.get("MAX_SIMULATIONS", "2")))
QUEUE_SECONDS = 5

_slots = threading.BoundedSemaphore(MAX_RUNS)


class SimulationError(RuntimeError):
    pass


class SimulationTimeout(SimulationError):
    pass


class SimulatorBusy(SimulationError):
    pass


def parse_raw(text: str) -> dict[str, float]:
    """Read every vector from an ASCII rawfile holding one operating point."""
    lines = text.splitlines()
    start = lines.index("Variables:") + 1
    end = lines.index("Values:")
    names = [line.split()[1] for line in lines[start:end]]
    # The first value line is "<point index> <value>"; the rest hold one value.
    values = [float(line.split()[-1]) for line in lines[end + 1:] if line.strip()]
    if len(values) != len(names):
        raise SimulationError("Unexpected ngspice output")
    return dict(zip(names, values))


def run_op(netlist: str) -> dict[str, float]:
    """Vectors such as v(n1), i(v1) and i(@r1[i])."""
    if not _slots.acquire(timeout=QUEUE_SECONDS):
        raise SimulatorBusy("The simulator is busy. Try again in a moment.")
    try:
        return _run(netlist)
    finally:
        _slots.release()


def _run(netlist: str) -> dict[str, float]:
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "circuit.cir").write_text(netlist)
        try:
            done = subprocess.run(
                ["ngspice", "-b", "-r", "out.raw", "circuit.cir"],
                cwd=folder,
                env={**os.environ, "SPICE_ASCIIRAWFILE": "1"},
                capture_output=True,
                timeout=TIMEOUT_SECONDS,
            )
        except subprocess.TimeoutExpired as error:
            raise SimulationTimeout("Simulation took too long") from error
        raw = Path(folder, "out.raw")
        if done.returncode != 0 or not raw.exists():
            raise SimulationError("ngspice could not solve this circuit")
        return parse_raw(raw.read_text())
