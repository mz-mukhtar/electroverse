import type { Circuit, SimulationResult } from "./circuit";

export async function simulate(circuit: Circuit): Promise<SimulationResult> {
  const response = await fetch("/api/simulate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(circuit),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    const message = Array.isArray(detail) ? detail.map((d) => d.msg).join("; ") : detail;
    throw new Error(message ?? `Simulation failed (HTTP ${response.status})`);
  }
  return response.json();
}
