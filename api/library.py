"""SPICE model definitions from api/models/.

Only .model and .subckt definitions are accepted. A file with anything that
could run commands or read other files is refused at start-up.
"""

from pathlib import Path

FORBIDDEN = (".control", ".endc", ".include", ".inc", ".lib", ".shell", "shell", "*#")


class ModelFileError(ValueError):
    pass


def parse(text: str) -> dict[str, str]:
    """Return {name: definition} for each top-level .model and .subckt."""
    definitions: dict[str, list[str]] = {}
    current: list[str] | None = None
    depth = 0
    for line in text.splitlines():
        stripped = line.strip()
        words = stripped.lower().split()
        if not words:
            continue
        if words[0].startswith(FORBIDDEN):
            raise ModelFileError(f"Not allowed in a model file: {stripped}")
        if words[0].startswith("*"):
            continue
        if words[0] == ".subckt":
            if depth == 0:
                current = definitions.setdefault(stripped.split()[1], [])
            depth += 1
        elif depth == 0:
            if words[0] == ".model":
                current = definitions.setdefault(stripped.split()[1], [])
            elif not (words[0].startswith("+") and current is not None):
                raise ModelFileError(f"Only .model and .subckt are allowed: {stripped}")
        current.append(line)
        if words[0] == ".ends":
            depth -= 1
            if depth == 0:
                current = None
    if depth:
        raise ModelFileError("Unfinished .subckt")
    return {name: "\n".join(lines) for name, lines in definitions.items()}


def load(folder: Path) -> dict[str, str]:
    definitions: dict[str, str] = {}
    for path in sorted(folder.glob("*.lib")):
        definitions.update(parse(path.read_text()))
    return definitions


MODELS = load(Path(__file__).parent / "models")
