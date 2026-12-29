"""Turns a validated Circuit into a SPICE netlist.

No browser-supplied string reaches the netlist: element and node names are
generated here, and the only values written are validated floats.
"""

from .models import TERMINALS, Circuit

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


def check_grounded(circuit: Circuit, nodes: dict[Terminal, str]) -> None:
    """Every node needs a path to ground, or its voltage is undefined."""
    conducting = list(two_terminal(circuit, nodes, "resistor", "vsource", "ammeter"))
    reached = {"0"}
    while True:
        new = {n for _, a, b in conducting if {a, b} & reached for n in (a, b)} - reached
        if not new:
            break
        reached |= new
    floating = [part.id for part, a, _ in conducting if a not in reached]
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
    counts = {"R": 0, "V": 0}
    for part in circuit.parts:
        # A voltmeter is ideal (draws no current), so it is not in the netlist.
        if part.type in ("ground", "voltmeter"):
            continue
        letter = "R" if part.type == "resistor" else "V"
        counts[letter] += 1
        elements[part.id] = name = f"{letter}{counts[letter]}"
        a, b = (nodes[part.id, t] for t in TERMINALS[part.type])
        if part.type == "resistor":
            value = repr(float(part.value))
        else:
            # An ammeter is a 0 V source: ngspice reports the current through it.
            value = f"DC {float(part.value) if part.type == 'vsource' else 0.0!r}"
        lines.append(f"{name} {a} {b} {value}")
    if not elements:
        raise CircuitError("The circuit has nothing to simulate")
    lines += [".options savecurrents", ".op", ".end", ""]
    return "\n".join(lines), nodes, elements
