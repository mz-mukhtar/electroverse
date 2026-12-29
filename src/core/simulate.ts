import type { Circuit, SimulationResult } from "./circuit";

async function post<T>(url: string, circuit: Circuit, failure: string): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(circuit),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    const message = Array.isArray(detail) ? detail.map((d) => d.msg).join("; ") : detail;
    throw new Error(message ?? `${failure} (HTTP ${response.status})`);
  }
  return response.json();
}

export const simulate = (circuit: Circuit) => post<SimulationResult>("/api/simulate", circuit, "Simulation failed");

export const explain = (circuit: Circuit) => post<{ text: string; model: string }>("/api/explain", circuit, "No explanation");
