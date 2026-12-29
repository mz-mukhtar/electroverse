"""Runs ngspice. All simulation results come from here."""

import os
import subprocess
import tempfile
from pathlib import Path

TIMEOUT_SECONDS = 10


class SimulationError(RuntimeError):
    pass


class SimulationTimeout(SimulationError):
    pass


def parse_raw(text: str) -> dict[str, float]:
    """Read node voltages from an ASCII rawfile holding one operating point."""
    lines = text.splitlines()
    start = lines.index("Variables:") + 1
    end = lines.index("Values:")
    names = [line.split()[1] for line in lines[start:end]]
    # The first value line is "<point index> <value>"; the rest hold one value.
    values = [float(line.split()[-1]) for line in lines[end + 1:] if line.strip()]
    if len(values) != len(names):
        raise SimulationError("Unexpected ngspice output")
    return {n[2:-1]: v for n, v in zip(names, values) if n.startswith("v(")}


def run_op(netlist: str) -> dict[str, float]:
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
        return {"0": 0.0, **parse_raw(raw.read_text())}
