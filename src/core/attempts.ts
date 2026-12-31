// The attempt log for the study. The server keeps nothing unless it has the log
// switched on and the student has too. See api/attempts.py.

import { ApiError, post } from "./simulate";

export type Action = "check" | "run";

/** Sent and forgotten: a log that fails must not get in the student's way. */
export function logAttempt(place: string, action: Action, codes: string[]) {
  post("/api/attempts", { place, action, codes }, "Not recorded").catch(() => {});
}

export async function getStudy(): Promise<boolean> {
  const response = await fetch("/api/account/study");
  if (!response.ok) throw new ApiError(`No answer (HTTP ${response.status})`, response.status);
  return (await response.json()).record;
}

export async function setStudy(record: boolean): Promise<boolean> {
  const response = await fetch("/api/account/study", {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ record }),
  });
  if (!response.ok) throw new ApiError(`Not saved (HTTP ${response.status})`, response.status);
  return (await response.json()).record;
}
