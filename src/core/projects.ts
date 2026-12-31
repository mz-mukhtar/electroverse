// The project requests. See api/projects.py.

import type { Drawing, ProjectBoard } from "./board";
import { ApiError } from "./simulate";
import { format } from "./units";

export interface ProjectSummary {
  id: number;
  name: string;
  updated_at: number;
}

export interface VersionSummary {
  id: number;
  name: string;
  note: string;
  branch: number;
  created_at: number;
}

/** A project as one of its branches has it. */
export interface ProjectView {
  id: number;
  name: string;
  branch: { id: number; name: string; revision: number; board: ProjectBoard };
  branches: { id: number; name: string }[];
  versions: VersionSummary[];
}

type Numbers = Record<string, [name: string, unit: string]>;
const PERIODIC: Numbers = { value: ["amplitude", "V"], frequency: ["frequency", "Hz"], offset: ["offset", "V"] };
// What each number is called and measured in, by part type or analysis type.
// Mirrors api/wording.py, so that saving and running say the same.
const NUMBERS: Record<string, Numbers> = {
  resistor: { value: ["resistance", "Ω"] },
  capacitor: { value: ["capacitance", "F"] },
  inductor: { value: ["inductance", "H"] },
  vsource: { value: ["voltage", "V"] },
  step: { value: ["final voltage", "V"], initial: ["initial voltage", "V"], delay: ["delay", "s"] },
  sine: PERIODIC,
  square: { ...PERIODIC, duty: ["duty cycle", "%"] },
  triangle: PERIODIC,
  tran: { stop: ["stop time", "s"], step: ["time step", "s"], start: ["start of the recording", "s"] },
  ac: { start: ["start frequency", "Hz"], stop: ["stop frequency", "Hz"], points: ["number of points", ""] },
};

// format() reads anything under a picounit as zero, and a capacitor may be as small as 1 fF.
const amount = (value: number, unit: string) =>
  unit === "%" ? `${value} %` : value && Math.abs(value) < 1e-12 ? `${value * 1e15} f${unit}` : format(value, unit);

/** A refused part value or analysis setting in plain words, or undefined for any other refusal. */
function plainly(loc: unknown[], msg: string, board?: Drawing): string | undefined {
  const at = loc.indexOf("parts");
  const part = at >= 0 ? board?.parts[loc[at + 1] as number]?.part : undefined;
  const type = part ? part.type : loc.includes("analysis") ? String(loc.at(-2)) : "";
  const number = NUMBERS[type]?.[String(loc.at(-1))];
  if (!number) return undefined;
  const [name, unit] = number;
  const subject = part ? `${part.id}: the ${name}` : `The ${name}`;
  const bound = /^Input should be (greater|less) than or equal to (\S+)$/.exec(msg);
  if (bound) return `${subject} should be ${bound[1] === "greater" ? "at least" : "at most"} ${amount(Number(bound[2]), unit)}`;
  if (msg !== "Input should be a valid integer") return undefined;
  const points = board?.analysis.type === "ac" ? board.analysis.points : 0;
  return Math.abs(points) > 1e9 ? `${subject} is too large` : `${subject} should be a whole number`;
}

/** Names the part a refused value belongs to. */
function said(detail: unknown, board?: Drawing): string | undefined {
  if (!Array.isArray(detail)) return typeof detail === "string" ? detail : undefined;
  return detail.map(({ loc, msg }: { loc: unknown[]; msg: string }) => {
    const plain = plainly(loc, msg, board);
    if (plain) return plain;
    const at = loc.indexOf("parts");
    const part = at >= 0 ? board?.parts[loc[at + 1] as number]?.part : undefined;
    const field = part || loc.includes("docs") ? String(loc.at(-1)) : undefined;
    return [part?.id, field].filter(Boolean).join(" ") + (part || field ? ": " : "") + msg;
  }).join("; ");
}

async function send<T>(method: string, path: string, content?: object, board?: Drawing): Promise<T> {
  const response = await fetch(`/api/projects${path}`, {
    method,
    headers: content && { "Content-Type": "application/json" },
    body: content && JSON.stringify(content),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message = response.status === 413 ? "The project is too large to save. Shorten the documentation."
      : response.status === 401 ? "You are signed out." : said(body?.detail, board);
    throw new ApiError(message ?? `No answer (HTTP ${response.status})`, response.status);
  }
  return response.json();
}

export const listProjects = async () => (await send<{ projects: ProjectSummary[] }>("GET", "")).projects;
export const createProject = (name: string, board?: ProjectBoard) =>
  send<ProjectView>("POST", "", board ? { name, board } : { name }, board);
export const getProject = (id: number, branch?: number) =>
  send<ProjectView>("GET", `/${id}${branch ? `?branch=${branch}` : ""}`);
export const renameProject = (id: number, name: string) => send<ProjectView>("PATCH", `/${id}`, { name });
export const switchBranch = (id: number, branch: number) => send<ProjectView>("PATCH", `/${id}`, { branch });
export const deleteProject = (id: number) => send<object>("DELETE", `/${id}`);

export const saveDraft = async (id: number, branch: number, revision: number, board: ProjectBoard) =>
  (await send<{ revision: number }>("PUT", `/${id}/branches/${branch}`, { revision, board }, board)).revision;
export const saveVersion = (id: number, branch: number, revision: number, name: string, note: string) =>
  send<ProjectView>("POST", `/${id}/versions`, { branch, revision, name, note });
export const getVersion = (id: number, version: number) =>
  send<{ id: number; name: string; note: string; board: ProjectBoard }>("GET", `/${id}/versions/${version}`);
export const restoreVersion = (id: number, version: number, branch: number, revision: number) =>
  send<ProjectView>("POST", `/${id}/versions/${version}/restore`, { branch, revision });
export const newBranch = (id: number, name: string, version: number) =>
  send<ProjectView>("POST", `/${id}/branches`, { name, version });
