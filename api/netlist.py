"""Turns a validated Circuit into a SPICE netlist.

No browser-supplied string reaches the netlist: element and node names are
generated here, and the only values written are validated floats.
"""

from .library import MODELS
from .schema import TERMINALS, Circuit

Terminal = tuple[str, str]  # (part id, terminal name)


class CircuitError(ValueError):
    """The circuit is well formed but cannot be simulated."""


def assign_nodes(circuit: Circuit) -> dict[Terminal, str]:
    """Merge wired terminals into nodes. Grounded nodes are "0"."""
    parent: dict[Terminal, Terminal] = {
        (p.id, t): (p.id, t) for p in circuit.parts for t in TERMINALS[p.type]
    }

    def find(x: Terminal) -> Terminal:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for wire in circuit.wires:
        a = find((wire.from_.part, wire.from_.terminal))
        parent[a] = find((wire.to.part, wire.to.terminal))

    names = {find((p.id, "gnd")): "0" for p in circuit.parts if p.type == "ground"}
    count = 0
    for terminal in parent:
        root = find(terminal)
        if root not in names:
            count += 1
            names[root] = f"n{count}"
    return {terminal: names[find(terminal)] for terminal in parent}


def two_terminal(circuit: Circuit, nodes: dict[Terminal, str], *types: str):
    """Yield (part, first node, second node) for parts of the given types."""
    for part in circuit.parts:
        if part.type in types:
            a, b = TERMINALS[part.type]
            yield part, nodes[part.id, a], nodes[part.id, b]


def check_shorts(circuit: Circuit, nodes: dict[Terminal, str]) -> None:
    """Sources and ammeters have no resistance, so they must not form a loop."""
    parent: dict[str, str] = {}

    def find(x: str) -> str:
        while parent.setdefault(x, x) != x:
            x = parent[x]
        return x

    for part, a, b in two_terminal(circuit, nodes, "vsource", "ammeter"):
        if find(a) == find(b):
            raise CircuitError(
                f"Short circuit at {part.id}: there is a path around it with no resistance "
                "(only wires, sources or ammeters)."
            )
        parent[find(a)] = find(b)


# Terminal pairs with a DC path through the part.
CONDUCTS = {
    "resistor": [("a", "b")],
    "vsource": [("+", "-")],
    "ammeter": [("+", "-")],
    "diode": [("a", "k")],
    "zener": [("a", "k")],
    "bjt": [("c", "b"), ("b", "e")],
    "opamp": [("+", "-")],  # input resistance
}
LETTERS = {"resistor": "R", "vsource": "V", "ammeter": "V", "diode": "D",
           "zener": "D", "bjt": "Q", "opamp": "X"}


def check_grounded(circuit: Circuit, nodes: dict[Terminal, str]) -> None:
    """Every node needs a path to ground, or its voltage is undefined."""
    links = [(nodes[p.id, a], nodes[p.id, b])
             for p in circuit.parts for a, b in CONDUCTS.get(p.type, [])]
    # An op-amp drives its output, so that node is defined by itself.
    reached = {"0"} | {nodes[p.id, "out"] for p in circuit.parts if p.type == "opamp"}
    while True:
        new = {n for link in links if set(link) & reached for n in link} - reached
        if not new:
            break
        reached |= new
    floating = [p.id for p in circuit.parts if p.type in LETTERS
                and any(nodes[p.id, t] not in reached for t in TERMINALS[p.type])]
    if floating:
        raise CircuitError(f"Floating: {', '.join(floating)} has no path to ground.")
    for part, a, b in two_terminal(circuit, nodes, "voltmeter"):
        if a not in reached or b not in reached:
            raise CircuitError(f"Floating: voltmeter {part.id} is not across the circuit.")


def build_netlist(circuit: Circuit) -> tuple[str, dict[Terminal, str], dict[str, str]]:
    """Return the netlist, each terminal's node and each part's element name."""
    nodes = assign_nodes(circuit)
    check_grounded(circuit, nodes)
    check_shorts(circuit, nodes)

    lines = ["ElectroVerse circuit"]
    elements: dict[str, str] = {}
    counts: dict[str, int] = {}
    models: set[str] = set()
    for part in circuit.parts:
        # A voltmeter is ideal (draws no current), so it is not in the netlist.
        if part.type not in LETTERS:
            continue
        letter = LETTERS[part.type]
        counts[letter] = counts.get(letter, 0) + 1
        elements[part.id] = name = f"{letter}{counts[letter]}"
        pins = [nodes[part.id, t] for t in TERMINALS[part.type]]
        if part.type == "resistor":
            value = repr(float(part.value))
        elif part.type in ("vsource", "ammeter"):
            # An ammeter is a 0 V source: ngspice reports the current through it.
            value = f"DC {float(part.value) if part.type == 'vsource' else 0.0!r}"
        else:
            value = part.model
            models.add(part.model)
        lines.append(" ".join([name, *pins, value]))
    if not elements:
        raise CircuitError("The circuit has nothing to simulate")
    lines += [MODELS[m] for m in sorted(models)]
    lines += [".options savecurrents", ".op", ".end", ""]
    return "\n".join(lines), nodes, elements
