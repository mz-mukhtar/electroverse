// Run against a running server to check src/core/measure.ts on every expected
// reading, and to list those more than 5% from the simulator:
//   SIM_URL=http://localhost:8000 npx vitest run tests/solutions.live.test.ts
import { expect, it } from "vitest";
import type { Circuit, SimulationResult } from "../src/core/circuit";
import { differs, gapOf, read } from "../src/core/measure";
import type { Experiment } from "../src/core/experiment";

const url = (globalThis as { process?: { env: Record<string, string> } }).process?.env.SIM_URL;
const files = import.meta.glob(["../src/labs/{lab1,lab2,lab3,divider}/*.json", "../src/labs/digital/{dac,discrete,oneshot,schmitt,timer}.json"],
  { eager: true, import: "default" }) as Record<string, Experiment>;

const cache = new Map<string, Promise<SimulationResult>>();
const simulate = (circuit: Circuit) => {
  const body = JSON.stringify(circuit);
  if (!cache.has(body))
    cache.set(body, fetch(`${url}/api/simulate`, { method: "POST", headers: { "Content-Type": "application/json" }, body })
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(await r.text())))));
  return cache.get(body)!;
};

it.runIf(url)("reads every expected value as the Python tests do", async () => {
  const wrong: string[] = [];
  const far: string[] = [];
  let rows = 0;
  for (const experiment of Object.values(files))
    for (const setup of experiment.setups)
      for (const e of setup.expected) {
        rows++;
        const name = `${experiment.id} | ${setup.id} | ${e.label} | ${e.measure.stat ?? "dc"} ${e.measure.at ?? ""} ${JSON.stringify(e.set ?? {})}`;
        const actual = await read(setup, e, simulate);
        const tolerance = e.tolerance ?? Math.max(5e-3 * Math.abs(e.value), 1e-9);
        if ((gapOf(e, actual) <= tolerance + 1e-12) === !!e.mismatch) wrong.push(`${name}: ${e.value} vs ${actual}`);
        if (differs(e, actual)) far.push(`${name} | worked ${e.value} | simulator ${Number(actual.toPrecision(4))}`);
      }
  console.log(`${rows} rows, ${far.length} more than 5% apart\n${far.join("\n")}`);
  expect(wrong).toEqual([]);
}, 900_000);
