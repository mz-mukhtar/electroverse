"""Runs ngspice. All simulation results come from here."""

import os
import subprocess
import tempfile
import threading
from pathlib import Path

TIMEOUT_SECONDS = 10
MAX_RAW_BYTES = 30_000_000
# How many ngspice processes may run at once, and how long a request waits.
MAX_RUNS = max(1, int(os.environ.get("MAX_SIMULATIONS", "2")))
QUEUE_SECONDS = 5

_slots = threading.BoundedSemaphore(MAX_RUNS)


class SimulationError(RuntimeError):
    code = "cannot-solve"  # of the help page

    def __init__(self, message: str, code: str | None = None):
        super().__init__(message)
        self.code = code or type(self).code


class SimulationTimeout(SimulationError):
    code = "timeout"


class SimulatorBusy(SimulationError):
    code = "busy"


def parse_raw(text: str) -> dict[str, list]:
    """Read an ASCII rawfile into {vector name: values}. AC values are complex.

    With `.options interp` ngspice may repeat the variable list, so the data is
    what follows the last "Values:" line.
    """
    lines = text.splitlines()
    start = lines.index("Variables:") + 1
    first = lines.index("Values:")
    names = []
    for line in lines[start:first]:
        names.append(line.split()[1])
    data = len(lines) - lines[::-1].index("Values:")
    tokens = " ".join(lines[data:]).split()
    width = len(names) + 1  # each point starts with its index
    if not tokens or len(tokens) % width:
        raise SimulationError("Unexpected output from the simulator")

    def value(token: str):
        if "," in token:
            return complex(*map(float, token.split(",")))
        return float(token)

    return {name: [value(t) for t in tokens[i + 1::width]] for i, name in enumerate(names)}


def run(netlist: str) -> dict[str, list]:
    """Vectors such as v(n1), i(v1) and i(@r1[i])."""
    if not _slots.acquire(timeout=QUEUE_SECONDS):
        raise SimulatorBusy("The simulator is busy. Try again in a moment.")
    try:
        return _run(netlist)
    finally:
        _slots.release()


def _run(netlist: str) -> dict[str, list]:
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
            raise SimulationError("The simulator could not solve this circuit")
        if raw.stat().st_size > MAX_RAW_BYTES:
            raise SimulationError("The result is too large; use fewer points", "too-large")
        return parse_raw(raw.read_text())
