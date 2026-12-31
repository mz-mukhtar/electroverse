from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from . import explain
from .accounts import router as account_router
from .limits import BodyLimit
from .schema import Circuit
from .netlist import CircuitError, build_netlist
from .projects import router as project_router
from .results import results
from .spice import SimulationError, SimulationTimeout, SimulatorBusy, run

MAX_BODY_BYTES = 64 * 1024

app = FastAPI(title="ElectroVerse")
app.add_middleware(BodyLimit, max_bytes=MAX_BODY_BYTES)
app.include_router(account_router)
app.include_router(project_router)
app.include_router(explain.router)


@app.exception_handler(RequestValidationError)
async def invalid_request(_: Request, error: RequestValidationError):
    # Leave out the rejected input: values such as NaN cannot be written as JSON.
    detail = [{"loc": e["loc"], "msg": e["msg"].removeprefix("Value error, ")}
              for e in error.errors()]
    return JSONResponse({"detail": detail}, status_code=422)


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.get("/api/features")
async def features():
    """What this server has turned on, so that the pages can match."""
    return {"explain": explain.enabled()}


@app.post("/api/simulate")
def simulate(circuit: Circuit):
    try:
        netlist, nodes, elements = build_netlist(circuit)
        vectors = run(netlist)
        return results(circuit, nodes, elements, vectors)
    except SimulatorBusy as error:
        raise HTTPException(503, str(error), headers={"Retry-After": "5"})
    except SimulationTimeout as error:
        raise HTTPException(504, str(error))
    except (CircuitError, SimulationError) as error:
        raise HTTPException(422, str(error))


# Built web app; mounted last so that it does not hide the API.
dist = Path(__file__).resolve().parent.parent / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="web")
