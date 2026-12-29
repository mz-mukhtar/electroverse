from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from .models import Circuit
from .netlist import CircuitError, build_netlist
from .spice import SimulationError, SimulationTimeout, run_op

app = FastAPI(title="ElectroVerse")


@app.exception_handler(RequestValidationError)
async def invalid_request(_: Request, error: RequestValidationError):
    # Leave out the rejected input: values such as NaN cannot be written as JSON.
    detail = [{"loc": e["loc"], "msg": e["msg"]} for e in error.errors()]
    return JSONResponse({"detail": detail}, status_code=422)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/simulate")
def simulate(circuit: Circuit):
    try:
        netlist, terminals = build_netlist(circuit)
        voltages = run_op(netlist)
    except SimulationTimeout as error:
        raise HTTPException(504, str(error))
    except (CircuitError, SimulationError) as error:
        raise HTTPException(422, str(error))
    return {
        "nodes": voltages,
        "terminals": {f"{part}.{t}": voltages[node] for (part, t), node in terminals.items()},
    }


# Built web app; mounted last so that it does not hide the API.
dist = Path(__file__).resolve().parent.parent / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="web")
