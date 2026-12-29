"""Turns ngspice vectors into the response sent to the browser."""

from .schema import TERMINALS, Circuit
from .spice import SimulationError


def results(circuit: Circuit, nodes: dict, elements: dict[str, str], vectors: dict[str, float]):
    try:
        voltages = {"0": 0.0}
        used = {node for (part, _), node in nodes.items() if part in elements}
        voltages.update({n: vectors[f"v({n})"] for n in used - {"0"}})
        currents = {}
        for part in circuit.parts:
            if part.id not in elements:
                continue
            name = elements[part.id].lower()
            if part.type == "bjt":
                for t in TERMINALS["bjt"]:
                    currents[f"{part.id}.{t}"] = vectors[f"i(@{name}[i{t}])"]
                continue
            if part.type == "opamp":
                continue  # not reported; put an ammeter in series to measure one
            a, b = TERMINALS[part.type]
            vector = {"resistor": f"i(@{name}[i])", "diode": f"i(@{name}[id])",
                      "zener": f"i(@{name}[id])"}.get(part.type, f"i({name})")
            currents[f"{part.id}.{a}"] = vectors[vector]
            currents[f"{part.id}.{b}"] = -vectors[vector]
    except KeyError as error:
        raise SimulationError("Unexpected ngspice output") from error
    return {
        "nodes": voltages,
        "terminals": {f"{part}.{t}": voltages[node] for (part, t), node in nodes.items()},
        "currents": currents,
    }
