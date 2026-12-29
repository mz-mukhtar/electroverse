"""Circuit JSON accepted from the browser. Mirrors src/core/circuit.ts."""

from typing import Annotated, Literal, Union

from pydantic import BaseModel, ConfigDict, Field, model_validator

TERMINALS = {
    "resistor": ("a", "b"),
    "vsource": ("+", "-"),
    "ammeter": ("+", "-"),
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


class Ground(Model):
    id: PartId
    type: Literal["ground"]


Part = Annotated[Union[Resistor, VSource, Ammeter, Ground], Field(discriminator="type")]


class Terminal(Model):
    part: PartId
    terminal: Literal["a", "b", "+", "-", "gnd"]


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
                    raise ValueError(f"Terminal {part.id}.{terminal} is not connected")
        if not any(p.type == "ground" for p in self.parts):
            raise ValueError("The circuit needs a ground")
        return self
