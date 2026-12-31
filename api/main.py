import re
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from . import attempts, chat, classes, comments, explain, live, members, merging, moderation, public
from .accounts import router as account_router
from .limits import BodyLimit
from .schema import PART_ID, Circuit
from .netlist import CircuitError, build_netlist
from .projects import router as project_router
from .results import results
from .spice import SimulationError, SimulationTimeout, SimulatorBusy, run
from .wording import out_of_range

MAX_BODY_BYTES = 64 * 1024

app = FastAPI(title="ElectroVerse")
app.add_middleware(BodyLimit, max_bytes=MAX_BODY_BYTES)
app.include_router(account_router)
app.include_router(project_router)
app.include_router(members.router)
app.include_router(comments.router)
app.include_router(merging.router)
app.include_router(chat.router)
app.include_router(live.router)
app.include_router(public.router)
app.include_router(moderation.router)
app.include_router(classes.router)
app.include_router(attempts.router)
app.include_router(explain.router)


def code_of(errors: list) -> str:
    """The help page for a circuit that did not pass the checks of schema.py."""
    for e in errors:
        if code := getattr(e.get("ctx", {}).get("error"), "code", None):
            return code
    first = errors[0]
    if first["type"] == "too_long":
        return "too-large"
    if "analysis" in first["loc"] and "source" in first["loc"]:
        return "sweep-no-source"
    return "invalid-setting"


def worded(e: dict, msg: str, body) -> str:
    """Plain words, with the part a refused value belongs to."""
    loc = tuple(e["loc"])
    if e["type"] == "string_pattern_mismatch" and loc[-1] == "source":
        return "Choose a voltage source for the AC sweep"
    if e["type"] == "too_long":
        return f"Too many {loc[-1]}: at most {e['ctx']['max_length']}"
    part = None
    if loc[:2] == ("body", "parts") and len(loc) >= 4:
        try:
            named = body["parts"][loc[2]]["id"]
            part = named if re.fullmatch(PART_ID, named) else None
        except (KeyError, IndexError, TypeError):
            pass
    return out_of_range(e, part) or (f"{part} {loc[-1]}: {msg}" if part else msg)


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, error: RequestValidationError):
    simulating = request.url.path == "/api/simulate"
    # Leave out the rejected input: values such as NaN cannot be written as JSON.
    detail = [{"loc": e["loc"], "msg": e["msg"].removeprefix("Value error, ")}
              for e in error.errors()]
    if not simulating:
        return JSONResponse({"detail": detail}, status_code=422)
    for e, said in zip(error.errors(), detail):
        said["msg"] = worded(e, said["msg"], error.body)
    return JSONResponse({"detail": detail, "code": code_of(error.errors())}, status_code=422)


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.get("/api/features")
async def features():
    """What this server has turned on, so that the pages can match."""
    return {"explain": explain.enabled(), "attemptLog": attempts.enabled()}


@app.post("/api/simulate")
def simulate(circuit: Circuit):
    try:
        netlist, nodes, elements = build_netlist(circuit)
        vectors = run(netlist)
        return results(circuit, nodes, elements, vectors)
    except SimulatorBusy as error:
        return failed(503, error, {"Retry-After": "5"})
    except SimulationTimeout as error:
        return failed(504, error)
    except (CircuitError, SimulationError) as error:
        return failed(422, error)


def failed(status: int, error: CircuitError | SimulationError, headers: dict | None = None) -> JSONResponse:
    """Our own words, never ngspice's, and the code of the help page."""
    return JSONResponse({"detail": str(error), "code": error.code}, status_code=status, headers=headers)


# Built web app; mounted last so that it does not hide the API.
dist = Path(__file__).resolve().parent.parent / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="web")
