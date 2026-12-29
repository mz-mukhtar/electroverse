"""Turns ngspice vectors into the response sent to the browser.

An operating point gives one number per terminal. Transient and AC runs give
one array per node, with `pins` naming each terminal's node; AC values are
complex, sent as {"re": [...], "im": [...]}.
"""

from .schema import TERMINALS, Circuit
from .spice import SimulationError

# Parts whose current ngspice still reports in an AC sweep.
AC_CURRENTS = ("vsource", "step", "sine", "square", "triangle", "ammeter", "inductor")


def current_vectors(part, name: str, analysis: str) -> dict[str, tuple[str, int]]:
    """{terminal: (vector, sign)} for the current flowing into the part there."""
    if part.type in ("opamp", "timer555", "nand"):
        return {}  # not reported; put an ammeter in series to measure one
    if analysis == "ac" and part.type not in AC_CURRENTS:
        return {}
    if part.type == "bjt":
        return {t: (f"i(@{name}[i{t}])", 1) for t in TERMINALS["bjt"]}
    device = {"resistor": "i", "capacitor": "i", "diode": "id", "zener": "id"}.get(part.type)
    vector = f"i(@{name}[{device}])" if device else f"i({name})"
    a, b = TERMINALS[part.type]
    return {a: (vector, 1), b: (vector, -1)}


def results(circuit: Circuit, nodes: dict, elements: dict[str, str], vectors: dict[str, list]):
    analysis = circuit.analysis.type
    try:
        used = {node for (part, _), node in nodes.items() if part in elements}
        voltages = {n: vectors[f"v({n})"] for n in used - {"0"}}
        currents = {}
        for part in circuit.parts:
            if part.id not in elements:
                continue
            found = current_vectors(part, elements[part.id].lower(), analysis)
            for terminal, (vector, sign) in found.items():
                currents[f"{part.id}.{terminal}"] = [sign * v for v in vectors[vector]]
        x = [] if analysis == "op" else vectors["time" if analysis == "tran" else "frequency"]
    except KeyError as error:
        raise SimulationError("Unexpected ngspice output") from error

    pins = {f"{part}.{t}": node for (part, t), node in nodes.items()}
    if analysis == "op":
        voltages = {"0": 0.0, **{n: v[0] for n, v in voltages.items()}}
        return {
            "type": "op",
            "nodes": voltages,
            "terminals": {pin: voltages[node] for pin, node in pins.items() if node in voltages},
            "currents": {pin: v[0] for pin, v in currents.items()},
        }

    def series(values):
        if analysis == "tran":
            return [float(f"{v:.9g}") for v in values]
        return {"re": [float(f"{v.real:.9g}") for v in values],
                "im": [float(f"{v.imag:.9g}") for v in values]}

    voltages["0"] = [0j if analysis == "ac" else 0.0] * len(x)
    return {
        "type": analysis,
        "x": [float(f"{v.real:.9g}") for v in x],
        "nodes": {n: series(v) for n, v in voltages.items()},
        "pins": {pin: node for pin, node in pins.items() if node in voltages},
        "currents": {pin: series(v) for pin, v in currents.items()},
    }
