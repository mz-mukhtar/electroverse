"""Merging a branch into main, part by part. No database here, only boards as JSON.

A board is taken as items: each part by its id, each wire by its two ends in
either order, the analysis, and each field of the documentation. An item that
only one side changed since the branch started takes that change. One that both
changed, differently, is a question for the owner.
"""

import json
from dataclasses import dataclass, field

from .schema import TERMINALS

MISSING = None  # an item that a board does not have
SIDES = ("main", "branch")


@dataclass
class Merged:
    board: dict
    questions: list[dict] = field(default_factory=list)  # {"item", "main", "branch"}, None where a side has nothing
    renamed: dict[str, str] = field(default_factory=dict)  # the branch's parts, given another name
    dropped: list[dict] = field(default_factory=list)  # wires whose part is gone
    branch: dict = field(default_factory=dict)  # the branch, with its renamed parts


def wire_key(wire: dict) -> str:
    """The same for a wire whichever way round it was drawn."""
    return " ".join(sorted(f"{end['part']}.{end['terminal']}" for end in (wire["from"], wire["to"])))


def free_id(wanted: str, taken) -> str:
    """The next free name of the same kind: R3 -> R4."""
    letters = wanted.rstrip("0123456789")
    n = 1
    while (name := f"{letters[:32 - len(str(n))]}{n}") in taken:
        n += 1
    return name


def rename_parts(board: dict, names: dict[str, str]) -> dict:
    """The board with some parts renamed, and the wires and the AC source that name them."""
    if not names:
        return board
    end = lambda e: {**e, "part": names.get(e["part"], e["part"])}
    analysis = board["analysis"]
    if analysis.get("source") in names:
        analysis = {**analysis, "source": names[analysis["source"]]}
    return {
        **board,
        "parts": [{**p, "part": {**p["part"], "id": names.get(p["part"]["id"], p["part"]["id"])}} for p in board["parts"]],
        "wires": [{**w, "from": end(w["from"]), "to": end(w["to"])} for w in board["wires"]],
        "analysis": analysis,
    }


def items_of(board: dict) -> dict:
    """In a fixed order: parts, wires, the analysis, the documentation."""
    return {
        **{f"part:{p['part']['id']}": p for p in board["parts"]},
        **{f"wire:{wire_key(w)}": w for w in board["wires"]},
        "analysis": board["analysis"],
        **{f"doc:{name}": {"text": text} for name, text in board["docs"].items()},
    }


def same(key: str, a, b) -> bool:
    if a is MISSING or b is MISSING or key.startswith("wire:"):
        return (a is MISSING) == (b is MISSING)
    return json.dumps(a, sort_keys=True) == json.dumps(b, sort_keys=True)


def merge(base: dict | None, main: dict, branch: dict, picks: dict[str, str] | None = None) -> Merged:
    """The board main would become. While `questions` holds any that `picks` does not answer, it is not finished.

    Without `base`, for a branch whose start is not known, every difference is a question.
    """
    picks = picks or {}
    if base is not None and all(same(k, items_of(base).get(k), items_of(main).get(k)) for k in {**items_of(base), **items_of(main)}):
        return Merged(board=branch, branch=branch)

    renamed: dict[str, str] = {}
    if base is not None:
        ids = lambda board: {p["part"]["id"]: p for p in board["parts"]}
        old, ours, theirs = ids(base), ids(main), ids(branch)
        taken = {*old, *ours, *theirs}
        for name in theirs:
            if name in ours and name not in old and not same("part:", ours[name], theirs[name]):
                renamed[name] = free_id(name, taken)
                taken.add(renamed[name])
        branch = rename_parts(branch, renamed)

    before, left, right = items_of(base) if base is not None else {}, items_of(main), items_of(branch)
    questions, result = [], {}
    restored: dict[str, str] = {}  # a part that one side removed and the owner keeps -> the side it is kept from
    for key in {**left, **right, **before}:
        a, b, was = left.get(key), right.get(key), before.get(key)
        if same(key, a, b):
            result[key] = a
        elif base is not None and same(key, a, was):
            result[key] = b
        elif base is not None and same(key, b, was):
            result[key] = a
        else:
            questions.append({"item": key, "main": a, "branch": b})
            side = picks.get(key)
            result[key] = b if side == "branch" else a
            if base is not None and side and key.startswith("part:") and (a is MISSING or b is MISSING):
                if result[key] is not MISSING:
                    restored[result[key]["part"]["id"]] = side

    # Removing a part took its wires along. Keeping the part keeps the wires it had on that side.
    for key, wire in {**left, **right}.items():
        if key.startswith("wire:"):
            for end in (wire["from"], wire["to"]):
                if side := restored.get(end["part"]):
                    result[key] = result[key] or (left if side == "main" else right).get(key)

    parts = [item for key, item in result.items() if key.startswith("part:") and item is not MISSING]
    kinds = {p["part"]["id"]: p["part"]["type"] for p in parts}
    wires, dropped = [], []
    for key, wire in result.items():
        if key.startswith("wire:") and wire is not MISSING:
            fits = all(end["terminal"] in TERMINALS[kinds[end["part"]]] if end["part"] in kinds else False
                       for end in (wire["from"], wire["to"]))
            (wires if fits else dropped).append(wire)
    board = {
        "parts": parts,
        "wires": wires,
        "analysis": result["analysis"],
        "docs": {name: result[f"doc:{name}"]["text"] for name in main["docs"]},
    }
    return Merged(board=board, questions=questions, renamed=renamed, dropped=dropped, branch=branch)
