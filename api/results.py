"""Turns ngspice vectors into the response sent to the browser."""

from .models import TERMINALS, Circuit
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
            a, b = TERMINALS[part.type]
            current = vectors[f"i(@{name}[i])" if part.type == "resistor" else f"i({name})"]
            currents[f"{part.id}.{a}"] = current
            currents[f"{part.id}.{b}"] = -current
    except KeyError as error:
        raise SimulationError("Unexpected ngspice output") from error
    return {
        "nodes": voltages,
        "terminals": {f"{part}.{t}": voltages[node] for (part, t), node in nodes.items()},
        "currents": currents,
    }
