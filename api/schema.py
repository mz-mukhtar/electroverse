"""Circuit JSON accepted from the browser. Mirrors src/core/circuit.ts."""

from typing import Annotated, Literal, Union

from pydantic import BaseModel, ConfigDict, Field, model_validator

TERMINALS = {
    "resistor": ("a", "b"),
    "vsource": ("+", "-"),
    "ammeter": ("+", "-"),
    "voltmeter": ("+", "-"),
    "capacitor": ("a", "b"),
    "inductor": ("a", "b"),
    "step": ("+", "-"),
    "sine": ("+", "-"),
    "square": ("+", "-"),
    "triangle": ("+", "-"),
    "diode": ("a", "k"),
    "zener": ("a", "k"),
    "bjt": ("c", "b", "e"),
    "opamp": ("+", "-", "vcc", "vee", "out"),
    "timer555": ("gnd", "trig", "out", "reset", "ctrl", "thr", "dis", "vcc"),  # pins 1 to 8
    "nand": ("a", "b", "out"),
    # pins 1, 3, 4, 5, 6, 7, 9, 10, 11 and 14
    "oneshot": ("qn", "a1", "a2", "b", "q", "gnd", "rint", "cext", "rcext", "vcc"),
    "ground": ("gnd",),
}
# Terminals that may stay open, as the control pin of a 555 usually does.
MAY_BE_OPEN = {("timer555", "ctrl"), ("oneshot", "qn"), ("oneshot", "q"), ("oneshot", "rint")}
# Terminals whose voltage the part itself sets.
DRIVEN = {"opamp": ("out",), "timer555": ("out",), "nand": ("out",), "oneshot": ("q", "qn", "cext")}

PART_ID = r"^[A-Za-z0-9_-]{1,32}$"
PartId = Annotated[str, Field(pattern=PART_ID)]


class Refused(ValueError):
    """A circuit that is turned down, with the code of its help page."""

    def __init__(self, message: str, code: str = "invalid-setting"):
        super().__init__(message)
        self.code = code


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class Resistor(Model):
    id: PartId
    type: Literal["resistor"]
    value: float = Field(ge=1e-3, le=1e12)


class VSource(Model):
    id: PartId
    type: Literal["vsource"]
    value: float = Field(ge=-1e6, le=1e6)


class Ammeter(Model):
    id: PartId
    type: Literal["ammeter"]


class Voltmeter(Model):
    id: PartId
    type: Literal["voltmeter"]


class Capacitor(Model):
    id: PartId
    type: Literal["capacitor"]
    value: float = Field(ge=1e-15, le=10)  # farads


class Inductor(Model):
    id: PartId
    type: Literal["inductor"]
    value: float = Field(ge=1e-12, le=1e4)  # henries


Volts = Annotated[float, Field(ge=-1e6, le=1e6)]
Amplitude = Annotated[float, Field(ge=0, le=1e6)]  # peak volts
Hertz = Annotated[float, Field(ge=1e-3, le=1e9)]


class Step(Model):
    id: PartId
    type: Literal["step"]
    value: Volts  # after the step
    initial: Volts = 0
    delay: float = Field(default=0, ge=0, le=1e5)


class Sine(Model):
    id: PartId
    type: Literal["sine"]
    value: Amplitude
    frequency: Hertz
    offset: Volts = 0
    rectify: bool = False  # full-wave rectified: offset + |sine|


class Square(Model):
    id: PartId
    type: Literal["square"]
    value: Amplitude
    frequency: Hertz
    offset: Volts = 0
    duty: float = Field(default=50, ge=1, le=99)  # percent of each period at the high level


class Triangle(Model):
    id: PartId
    type: Literal["triangle"]
    value: Amplitude
    frequency: Hertz
    offset: Volts = 0


# For semiconductors the browser picks a name from these lists. The model text
# itself lives on the server, in api/models/.
class Diode(Model):
    id: PartId
    type: Literal["diode"]
    model: Literal["1N4001"]


class Zener(Model):
    id: PartId
    type: Literal["zener"]
    model: Literal["ZENER6V2"]


class Bjt(Model):
    id: PartId
    type: Literal["bjt"]
    model: Literal["BC107", "BC107-160", "BC107-300", "BC107-450", "BD237", "BD234"]


class OpAmp(Model):
    id: PartId
    type: Literal["opamp"]
    model: Literal["LM741"]


class Timer(Model):
    id: PartId
    type: Literal["timer555"]
    model: Literal["NE555"]


class Nand(Model):
    id: PartId
    type: Literal["nand"]
    model: Literal["SN7400"]


class OneShot(Model):
    id: PartId
    type: Literal["oneshot"]
    model: Literal["SN74121"]


class Ground(Model):
    id: PartId
    type: Literal["ground"]


Part = Annotated[
    Union[Resistor, Capacitor, Inductor, VSource, Step, Sine, Square, Triangle,
          Ammeter, Voltmeter, Diode, Zener, Bjt, OpAmp, Timer, Nand, OneShot, Ground],
    Field(discriminator="type"),
]


class Terminal(Model):
    part: PartId
    terminal: Literal["a", "b", "k", "c", "e", "+", "-", "out", "vcc", "vee", "gnd",
                      "trig", "reset", "ctrl", "thr", "dis",
                      "qn", "a1", "a2", "q", "rint", "cext", "rcext"]


class Wire(Model):
    from_: Terminal = Field(alias="from")
    to: Terminal


# Limits that keep one run small and quick.
MAX_POINTS = 2000  # points returned by a transient or AC run
MAX_STEPS = 20_000  # transient: simulated time / step, including before `start`
MAX_CYCLES = 500  # transient: periods of the fastest source in the simulated time
SOURCES = ("vsource", "step", "sine", "square", "triangle")


class OperatingPoint(Model):
    type: Literal["op"]


class Transient(Model):
    type: Literal["tran"]
    stop: float = Field(ge=1e-9, le=1e5)  # seconds
    step: float = Field(ge=1e-12, le=1e4)  # spacing of the returned points
    start: float = Field(default=0, ge=0, le=1e5)  # record from this time
    accurate: bool = False  # tighter tolerance and a steadier method, for slow circuits that switch fast

    @model_validator(mode="after")
    def check_size(self):
        if self.start >= self.stop:
            raise ValueError("The recording must start before the stop time")
        if (self.stop - self.start) / self.step > MAX_POINTS * (1 + 1e-9):
            raise Refused(f"Too many points: use a step of at least (stop - start) / {MAX_POINTS}", "too-large")
        if self.stop / self.step > MAX_STEPS * (1 + 1e-9):
            raise Refused(f"Too many steps: stop / step must be at most {MAX_STEPS}", "too-large")
        return self


class AcSweep(Model):
    type: Literal["ac"]
    source: PartId  # the source that is swept; the others are silent
    start: float = Field(ge=1e-3, le=1e12)  # hertz
    stop: float = Field(ge=1e-3, le=1e12)
    points: int = Field(ge=1, le=MAX_POINTS)
    scale: Literal["log", "linear"] = "log"

    @model_validator(mode="after")
    def check_range(self):
        if self.stop < self.start:
            raise ValueError("The sweep must end at or above its start frequency")
        return self


Analysis = Annotated[Union[OperatingPoint, Transient, AcSweep], Field(discriminator="type")]


class Circuit(Model):
    parts: list[Part] = Field(max_length=100)
    wires: list[Wire] = Field(max_length=300)
    analysis: Analysis

    @model_validator(mode="after")
    def check_references(self):
        if not self.parts:
            raise Refused("The board is empty. Put some parts on it and wire them first.", "nothing-to-simulate")
        parts = {p.id: p for p in self.parts}
        if len(parts) != len(self.parts):
            raise ValueError("Part ids must be unique")
        wired = set()
        for wire in self.wires:
            for end in (wire.from_, wire.to):
                part = parts.get(end.part)
                if part is None:
                    raise ValueError(f"Wire refers to unknown part {end.part}")
                if end.terminal not in TERMINALS[part.type]:
                    raise ValueError(f"{end.part} has no terminal {end.terminal}")
                wired.add((end.part, end.terminal))
        for part in self.parts:
            for terminal in TERMINALS[part.type]:
                if (part.id, terminal) not in wired and (part.type, terminal) not in MAY_BE_OPEN:
                    raise Refused(f"{part.id} is not fully connected: wire its {terminal} terminal", "unconnected")
        if not any(p.type == "ground" for p in self.parts):
            raise Refused("There is no ground. Add one and wire it to the circuit.", "no-ground")
        if self.analysis.type == "ac":
            source = parts.get(self.analysis.source)
            if source is None or source.type not in SOURCES:
                raise Refused("Choose a voltage source for the AC sweep", "sweep-no-source")
            if getattr(source, "rectify", False):
                raise Refused("A rectified source cannot drive an AC sweep", "sweep-no-source")
        if self.analysis.type == "tran":
            for part in self.parts:
                cycles = getattr(part, "frequency", 0) * self.analysis.stop
                if cycles > MAX_CYCLES:
                    raise Refused(
                        f"{part.id} would run {cycles:.0f} cycles; shorten the stop time "
                        f"to at most {MAX_CYCLES} cycles", "too-large")
        return self
