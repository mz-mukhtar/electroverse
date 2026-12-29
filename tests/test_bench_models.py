"""The bench's lists of terminals and models must match the server's."""

import re
from pathlib import Path
from typing import get_args

from api.library import MODELS, PART_MODELS
from api.schema import TERMINALS, Bjt, Diode, Nand, OneShot, OpAmp, Timer, Zener

SOURCE = (Path(__file__).parent.parent / "src/core/circuit.ts")


def block(name):
    text = SOURCE.read_text().split(f"export const {name} = {{")[1].split("} as const;")[0]
    return {k: tuple(re.findall(r'"([^"]+)"', v)) for k, v in re.findall(r"(\w+): \[([^\]]*)\]", text)}


def test_terminals_match():
    assert block("TERMINALS") == TERMINALS


def test_model_lists_match():
    allowed = {name: get_args(cls.model_fields["model"].annotation)
               for name, cls in [("diode", Diode), ("zener", Zener), ("bjt", Bjt), ("opamp", OpAmp), ("timer555", Timer), ("nand", Nand),
                                 ("oneshot", OneShot)]}
    assert block("MODELS") == allowed
    names = {m for models in allowed.values() for m in models}
    assert names == set(PART_MODELS)
    assert set(PART_MODELS.values()) == set(MODELS)
