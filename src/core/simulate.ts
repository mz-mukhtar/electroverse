import type { Circuit, SimulationResult } from "./circuit";

export class ApiError extends Error {
  /** `code` names the help page, where the server gave one. */
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

export async function post<T>(url: string, content: unknown, failure: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(content),
    signal,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    const message = Array.isArray(detail) ? detail.map((d) => d.msg).join("; ") : detail;
    throw new ApiError(message ?? `${failure} (HTTP ${response.status})`, response.status, body?.code);
  }
  return response.json();
}

export const simulate = (circuit: Circuit) => post<SimulationResult>("/api/simulate", circuit, "Simulation failed");

/** Gives up after 40 seconds; the server itself allows Gemini 30. */
export const explain = (circuit: Circuit) =>
  post<{ text: string; model: string }>("/api/explain", circuit, "No explanation", AbortSignal.timeout(40_000));
