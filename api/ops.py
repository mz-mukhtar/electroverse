"""The small changes a live board is made of, and applying them to a board.

Mirrors src/core/ops.ts, which does the same in the browser. No database here,
only boards as JSON.
"""

import re
from dataclasses import dataclass, field
from typing import Annotated, Any, Literal, Union

from pydantic import Field, TypeAdapter, ValidationError

from .merge import free_id, wire_key
from .projects import Board, Coordinate, Docs, PlacedPart, SavedAc, SavedOp, SavedTran, Text
from .schema import PART_ID, TERMINALS, Model, Part, PartId, Wire
from .wording import out_of_range

MAX_PARTS, MAX_WIRES = 100, 300  # as in Board
SHIFT = 30
DocField = Literal["aim", "parts", "steps", "theory", "observations"]
assert set(DocField.__args__) == set(Docs.model_fields)


class Add(Model):
    op: Literal["add"]
    part: PlacedPart


class Set(Model):
    """New values for some of a part's settings; none takes a setting off."""
    op: Literal["set"]
    id: PartId
    values: Annotated[dict[str, float | bool | str | None], Field(max_length=10)]


class Move(Model):
    op: Literal["move"]
    id: PartId
    x: Coordinate
    y: Coordinate
    rotate: Literal[0, 90, 180, 270]


class Remove(Model):
    """Its wires go with it."""
    op: Literal["remove"]
    id: PartId


class Join(Model):
    op: Literal["wire", "unwire"]
    wire: Wire


class SetAnalysis(Model):
    op: Literal["analysis"]
    analysis: Annotated[Union[SavedOp, SavedTran, SavedAc], Field(discriminator="type")]


class SetDoc(Model):
    op: Literal["doc"]
    field: DocField
    text: Text | None


OP = TypeAdapter(Annotated[Union[Add, Set, Move, Remove, Join, SetAnalysis, SetDoc], Field(discriminator="op")])
PART = TypeAdapter(Part)


@dataclass
class Outcome:
    board: dict
    ops: list[dict] = field(default_factory=list)  # what was done, with the ids as they are on the board
    added: list[str | None] = field(default_factory=list)  # the id each "add" got, in order; none if refused
    refused: list[str] = field(default_factory=list)  # why some were not done, in plain words


class Refused(Exception):
    pass


def plain(error: ValidationError, part: str | None) -> str:
    first = error.errors()[0]
    first["loc"] = ("op", *first["loc"])
    if first["loc"][-1] == "points":
        return out_of_range(first, part) or ("The number of points is too large" if isinstance(first["input"], float)
                                             and abs(first["input"]) > 1e9 else "The number of points should be a whole number")
    said = out_of_range(first, part)
    return said or f"That change was not understood: {first['msg'].removeprefix('Value error, ')}"


def wanted_id(raw: Any) -> str | None:
    """The id in an "add", which may be anything at all."""
    try:
        name = raw["part"]["part"]["id"]
    except (KeyError, TypeError, IndexError):
        return None
    return name if isinstance(name, str) and re.fullmatch(PART_ID, name) else None


def dumped(model) -> dict:
    return model.model_dump(by_alias=True, exclude_unset=True)


def apply(board: dict, ops: list[Any], writers: dict[str, str] | None = None) -> Outcome:
    """Applies each op in turn. `writers` has who is writing in a field, where that is someone else.

    An op on something that is not there does nothing. One that is refused leaves the rest to go ahead.
    """
    parts = {p["part"]["id"]: p for p in board["parts"]}
    wires = list(board["wires"])
    analysis, docs = board["analysis"], dict(board["docs"])
    outcome = Outcome(board)
    names: dict[str, str] = {}  # a part this change added -> the id it was given

    def named(end: dict) -> dict:
        return {**end, "part": names.get(end["part"], end["part"])}

    for raw in ops:
        adding = isinstance(raw, dict) and raw.get("op") == "add"
        try:
            try:
                op = OP.validate_python(raw)
            except ValidationError as error:
                raise Refused(plain(error, wanted_id(raw))) from None
            done = None
            if op.op == "add":
                if len(parts) >= MAX_PARTS:
                    raise Refused(f"The board is full: it can hold {MAX_PARTS} parts.")
                wanted = op.part.part.id
                name = free_id(wanted, parts) if wanted in parts else wanted
                placed = dumped(op.part)
                placed["part"]["id"] = names[wanted] = name
                # Two people adding at once are offered the same clear spot, and one part would hide the other.
                spots = {(p["x"], p["y"]) for p in parts.values()}
                right, down = (SHIFT if placed[axis] < 9e4 else -SHIFT for axis in ("x", "y"))  # and never off the board
                while (placed["x"], placed["y"]) in spots:
                    placed["x"], placed["y"] = placed["x"] + right, placed["y"] + down
                parts[name] = placed
                outcome.added.append(name)
                done = {"op": "add", "part": placed}
            elif op.op == "set":
                name = names.get(op.id, op.id)
                if name in parts and not {"id", "type"} & op.values.keys():
                    old = parts[name]["part"]
                    changed = {k: v for k, v in {**old, **op.values}.items() if v is not None}
                    try:
                        new = dumped(PART.validate_python(changed))
                    except ValidationError as error:
                        raise Refused(plain(error, name)) from None
                    if new != old:
                        parts[name] = {**parts[name], "part": new}
                        done = {"op": "set", "id": name, "values": {k: new.get(k) for k in op.values}}
            elif op.op == "move":
                name = names.get(op.id, op.id)
                if name in parts:
                    placed = {**parts[name], "x": op.x, "y": op.y, "rotate": op.rotate}
                    if placed != parts[name]:
                        parts[name] = placed
                        done = {"op": "move", "id": name, "x": op.x, "y": op.y, "rotate": op.rotate}
            elif op.op == "remove":
                name = names.get(op.id, op.id)
                if parts.pop(name, None):
                    wires = [w for w in wires if name not in (w["from"]["part"], w["to"]["part"])]
                    done = {"op": "remove", "id": name}
            elif op.op in ("wire", "unwire"):
                wire = dumped(op.wire)
                wire = {"from": named(wire["from"]), "to": named(wire["to"])}
                key = wire_key(wire)
                there = any(wire_key(w) == key for w in wires)
                if op.op == "unwire" and there:
                    wires = [w for w in wires if wire_key(w) != key]
                    done = {"op": "unwire", "wire": wire}
                fits = all(e["part"] in parts and e["terminal"] in TERMINALS[parts[e["part"]]["part"]["type"]]
                           for e in (wire["from"], wire["to"]))
                if op.op == "wire" and not there and fits:
                    if len(wires) >= MAX_WIRES:
                        raise Refused(f"The board is full: it can hold {MAX_WIRES} wires.")
                    wires.append(wire)
                    done = {"op": "wire", "wire": wire}
            elif op.op == "analysis":
                new = dumped(op.analysis)
                if new.get("source") in names:
                    new["source"] = names[new["source"]]
                if new != analysis:
                    analysis = new
                    done = {"op": "analysis", "analysis": new}
            else:
                if writer := (writers or {}).get(op.field):
                    raise Refused(f"{writer} is writing there.")
                if docs[op.field] != op.text:
                    docs[op.field] = op.text
                    done = {"op": "doc", "field": op.field, "text": op.text}
            if done:
                outcome.ops.append(done)
        except Refused as why:
            if adding:
                outcome.added.append(None)
                names[wanted_id(raw)] = ""  # what follows about it is not about another part of that name
            if str(why) not in outcome.refused:
                outcome.refused.append(str(why))

    outcome.board = {"parts": list(parts.values()), "wires": wires, "analysis": analysis, "docs": docs}
    Board.model_validate(outcome.board)  # each op was checked: this holds for the whole as well
    return outcome
