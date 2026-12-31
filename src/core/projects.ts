// The project requests. See api/projects.py.

import type { Drawing, ProjectBoard } from "./board";
import type { Part } from "./circuit";
import { PARTS } from "./parts";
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

/** A value under its smallest, in plain words. */
function tooSmall(part: Part, key: string, msg: string): string | undefined {
  const field = PARTS[part.type].fields.find((f) => f.key === key);
  const least = Number(/^Input should be greater than or equal to (\S+)$/.exec(msg)?.[1]);
  if (!field || Number.isNaN(least)) return undefined;
  const { label, unit } = field;
  // format() reads anything under a picounit as zero, and a capacitor may be as small as 1 fF.
  const shown = unit === "%" ? `${least} %`
    : least && Math.abs(least) < 1e-12 ? `${least * 1e15} f${unit}` : format(least, unit);
  return `${part.id}: the ${label} should be at least ${shown}`;
}

/** Names the part a refused value belongs to. */
function said(detail: unknown, board?: Drawing): string | undefined {
  if (!Array.isArray(detail)) return typeof detail === "string" ? detail : undefined;
  return detail.map(({ loc, msg }: { loc: unknown[]; msg: string }) => {
    const at = loc.indexOf("parts");
    const part = at >= 0 ? board?.parts[loc[at + 1] as number]?.part : undefined;
    const field = part || loc.includes("docs") ? String(loc.at(-1)) : undefined;
    return (part && tooSmall(part, field!, msg))
      ?? [part?.id, field].filter(Boolean).join(" ") + (part || field ? ": " : "") + msg;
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
