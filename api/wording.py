"""Plain words for a part value or an analysis setting that is out of range."""

PERIODIC = {"value": ("amplitude", "V"), "frequency": ("frequency", "Hz"), "offset": ("offset", "V")}
# What each number is called and measured in, by part type or analysis type.
NUMBERS = {
    "resistor": {"value": ("resistance", "Ω")},
    "capacitor": {"value": ("capacitance", "F")},
    "inductor": {"value": ("inductance", "H")},
    "vsource": {"value": ("voltage", "V")},
    "step": {"value": ("final voltage", "V"), "initial": ("initial voltage", "V"), "delay": ("delay", "s")},
    "sine": PERIODIC,
    "square": {**PERIODIC, "duty": ("duty cycle", "%")},
    "triangle": PERIODIC,
    "tran": {"stop": ("stop time", "s"), "step": ("time step", "s"), "start": ("start of the recording", "s")},
    "ac": {"start": ("start frequency", "Hz"), "stop": ("stop frequency", "Hz"), "points": ("number of points", "")},
}
BOUNDS = {"greater_than_equal": ("ge", "at least"), "less_than_equal": ("le", "at most")}
PREFIXES = ((1e9, "G"), (1e6, "M"), (1e3, "k"), (1, ""), (1e-3, "m"), (1e-6, "µ"), (1e-9, "n"), (1e-12, "p"), (1e-15, "f"))


def amount(value: float, unit: str) -> str:
    """0.001, "Ω" -> "1 mΩ"."""
    if unit not in ("", "%"):
        for scale, prefix in PREFIXES:
            if abs(value) >= scale:
                return f"{value / scale:g} {prefix}{unit}"
    return f"{value:g} {unit}".strip()


def out_of_range(error: dict, part: str | None) -> str | None:
    """"R1: the resistance should be at least 1 mΩ", or None for any other refusal."""
    loc = error["loc"]
    bound = BOUNDS.get(error["type"])
    if not bound or len(loc) < 3:
        return None
    number = NUMBERS.get(loc[-2], {}).get(loc[-1])
    if not number:
        return None
    key, words = bound
    name, unit = number
    said = f"the {name} should be {words} {amount(error['ctx'][key], unit)}"
    return f"{part}: {said}" if part else said[0].upper() + said[1:]
