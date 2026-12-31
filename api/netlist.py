"""Turns a validated Circuit into a SPICE netlist.

No browser-supplied string reaches the netlist: element and node names are
generated here, and the only values written are validated floats.
"""

import math

from .library import MODELS, PART_MODELS
from .schema import DRIVEN, SOURCES, TERMINALS, Circuit, Refused

Terminal = tuple[str, str]  # (part id, terminal name)


class CircuitError(Refused):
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
    """Sources, inductors and ammeters have no resistance at DC, so they must not loop."""
    parent: dict[str, str] = {}

    def find(x: str) -> str:
        while parent.setdefault(x, x) != x:
            x = parent[x]
        return x

    for part, a, b in two_terminal(circuit, nodes, *SOURCES, "ammeter", "inductor"):
        if find(a) == find(b):
            raise CircuitError(
                f"Short circuit at {part.id}: there is a path around it with no resistance "
                "(only wires, sources, inductors or ammeters).", "short-circuit"
            )
        parent[find(a)] = find(b)


# Terminal pairs joined through the part.
CONDUCTS = {
    **{t: [("+", "-")] for t in (*SOURCES, "ammeter")},
    "resistor": [("a", "b")],
    "inductor": [("a", "b")],
    "capacitor": [("a", "b")],  # not at DC: see needs_shunt
    "diode": [("a", "k")],
    "zener": [("a", "k")],
    "bjt": [("c", "b"), ("b", "e")],
    "opamp": [("+", "-")],  # input resistance
    "timer555": [("vcc", "ctrl"), ("ctrl", "gnd"), ("out", "gnd")],  # its divider and output
    "oneshot": [("rint", "rcext"), ("rcext", "gnd"), ("cext", "gnd")],  # its timing pins
}
LETTERS = {"resistor": "R", "capacitor": "C", "inductor": "L", "ammeter": "V",
           **{t: "V" for t in SOURCES}, "diode": "D", "zener": "D", "bjt": "Q", "opamp": "X",
           "timer555": "X", "nand": "X", "oneshot": "X"}
# Most node voltages times points that one response may hold.
MAX_VALUES = 200_000


def reachable(circuit: Circuit, nodes: dict[Terminal, str], skip: str | None = None) -> set[str]:
    links = [(nodes[p.id, a], nodes[p.id, b]) for p in circuit.parts if p.type != skip
             for a, b in CONDUCTS.get(p.type, [])]
    reached = {"0"} | {nodes[p.id, t] for p in circuit.parts for t in DRIVEN.get(p.type, ())}
    while True:
        new = {n for link in links if set(link) & reached for n in link} - reached
        if not new:
            return reached
        reached |= new


def check_grounded(circuit: Circuit, nodes: dict[Terminal, str]) -> None:
    """Every node needs a path to ground, or its voltage is undefined."""
    reached = reachable(circuit, nodes)
    floating = [p.id for p in circuit.parts if p.type in LETTERS
                and any(nodes[p.id, t] not in reached for t in TERMINALS[p.type])]
    if floating:
        raise CircuitError(f"Floating: {', '.join(floating)} has no path to ground.", "floating")
    for part, a, b in two_terminal(circuit, nodes, "voltmeter"):
        if a not in reached or b not in reached:
            raise CircuitError(f"Floating: voltmeter {part.id} is not across the circuit.", "floating")


def needs_shunt(circuit: Circuit, nodes: dict[Terminal, str]) -> bool:
    """True if some node reaches ground only through capacitors."""
    used = {nodes[p.id, t] for p in circuit.parts if p.type in LETTERS for t in TERMINALS[p.type]}
    return bool(used - reachable(circuit, nodes, skip="capacitor"))


def number(value: float) -> str:
    return repr(float(value))


def source_line(part, name: str, pins: list[str], analysis) -> str:
    """One voltage source. An ammeter is a 0 V source that reports its current."""
    head = [name, *pins]
    if part.type == "ammeter":
        return " ".join([*head, "DC 0"])
    if part.type == "vsource":
        spec = f"DC {number(part.value)}"
    elif part.type == "step":
        rise = max(analysis.step / 100, 1e-12) if analysis.type == "tran" else 1e-9
        points = [0, part.initial]
        if part.delay > 0:
            points += [part.delay, part.initial]
        points += [part.delay + rise, part.value]
        spec = f"DC {number(part.initial)} PWL({' '.join(map(number, points))})"
    else:
        period = 1 / part.frequency
        low, high = part.offset - part.value, part.offset + part.value
        if part.type == "sine":
            args = [part.offset, part.value, part.frequency]
            spec = f"DC {number(part.offset)} SIN({' '.join(map(number, args))})"
        elif part.type == "square":
            edge = period / 1000
            args = [low, high, 0, edge, edge, period * part.duty / 100 - edge, period]
            spec = f"DC {number(low)} PULSE({' '.join(map(number, args))})"
        else:  # triangle: starts at the offset and rises, like the sine
            args = [0, part.offset, period / 4, high, 3 * period / 4, low, period, part.offset]
            spec = f"DC {number(part.offset)} PWL({' '.join(map(number, args))}) r=0"
    if analysis.type == "ac" and analysis.source == part.id:
        spec += " AC 1"
    return " ".join([*head, spec])


def analysis_lines(analysis) -> list[str]:
    if analysis.type == "op":
        return [".options savecurrents", ".op"]
    if analysis.type == "tran":
        # interp: return points `step` apart however finely ngspice had to solve.
        args = [analysis.step, analysis.stop, analysis.start, analysis.step / 4]
        options = ".options savecurrents interp" + (" reltol=1e-4 method=gear" if analysis.accurate else "")
        return [options, ".tran " + " ".join(map(number, args))]
    start, stop = number(analysis.start), number(analysis.stop)
    if analysis.start == analysis.stop:
        return [f".ac lin 1 {start} {stop}"]
    if analysis.scale == "linear":
        return [f".ac lin {max(analysis.points, 2)} {start} {stop}"]
    decades = math.log10(analysis.stop / analysis.start)
    per_decade = max(1, math.floor((analysis.points - 1) / decades))
    return [f".ac dec {per_decade} {start} {stop}"]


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
        rectified = getattr(part, "rectify", False)
        if rectified:
            letter = "B"
        counts[letter] = counts.get(letter, 0) + 1
        elements[part.id] = name = f"{letter}{counts[letter]}"
        pins = [nodes[part.id, t] for t in TERMINALS[part.type]]
        if rectified:
            wave = f"abs({number(part.value)}*sin({number(2 * math.pi * part.frequency)}*time))"
            lines.append(" ".join([name, *pins, f"V={number(part.offset)}+{wave}"]))
        elif part.type == "ammeter" or part.type in SOURCES:
            lines.append(source_line(part, name, pins, circuit.analysis))
        elif part.type in ("resistor", "capacitor", "inductor"):
            lines.append(" ".join([name, *pins, number(part.value)]))
        else:
            definition = PART_MODELS[part.model]
            lines.append(" ".join([name, *pins, definition]))
            models.add(definition)
    if not elements:
        raise CircuitError("The circuit has nothing to simulate", "nothing-to-simulate")
    points = {"op": 1, "tran": 0, "ac": 0}[circuit.analysis.type]
    if circuit.analysis.type == "tran":
        points = (circuit.analysis.stop - circuit.analysis.start) / circuit.analysis.step
    elif circuit.analysis.type == "ac":
        points = circuit.analysis.points
    if points * len(set(nodes.values())) > MAX_VALUES:
        raise CircuitError("The circuit is too large for this many points; use fewer points.", "too-large")
    lines += [MODELS[m] for m in sorted(models)]
    if needs_shunt(circuit, nodes):
        lines.append(".options rshunt=1e12")
    lines += [*analysis_lines(circuit.analysis), ".end", ""]
    return "\n".join(lines), nodes, elements
