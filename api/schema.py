"""Circuit JSON accepted from the browser. Mirrors src/core/circuit.ts."""

from typing import Annotated, Literal, Union

from pydantic import BaseModel, ConfigDict, Field, model_validator

TERMINALS = {
    "resistor": ("a", "b"),
    "vsource": ("+", "-"),
    "ammeter": ("+", "-"),
    "voltmeter": ("+", "-"),
    "diode": ("a", "k"),
    "zener": ("a", "k"),
    "bjt": ("c", "b", "e"),
    "opamp": ("+", "-", "vcc", "vee", "out"),
    "ground": ("gnd",),
}

PartId = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,32}$")]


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
    model: Literal["BC107", "BD237", "BD234"]


class OpAmp(Model):
    id: PartId
    type: Literal["opamp"]
    model: Literal["LM741"]


class Ground(Model):
    id: PartId
    type: Literal["ground"]


Part = Annotated[Union[Resistor, VSource, Ammeter, Voltmeter, Diode, Zener, Bjt, OpAmp, Ground], Field(discriminator="type")]


class Terminal(Model):
    part: PartId
    terminal: Literal["a", "b", "k", "c", "e", "+", "-", "out", "vcc", "vee", "gnd"]


class Wire(Model):
    from_: Terminal = Field(alias="from")
    to: Terminal


class Analysis(Model):
    type: Literal["op"]


class Circuit(Model):
    parts: list[Part] = Field(min_length=1, max_length=100)
    wires: list[Wire] = Field(max_length=300)
    analysis: Analysis

    @model_validator(mode="after")
    def check_references(self):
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
                if (part.id, terminal) not in wired:
                    raise ValueError(f"{part.id} is not fully connected: wire its {terminal} terminal")
        if not any(p.type == "ground" for p in self.parts):
            raise ValueError("There is no ground. Add one and wire it to the circuit.")
        return self
