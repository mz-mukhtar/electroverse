// The project requests. See api/projects.py.

import type { Docs, Drawing, PlacedPart, ProjectBoard } from "./board";
import type { Analysis, Wire } from "./circuit";
import { ApiError } from "./simulate";
import { format } from "./units";

export interface ProjectSummary {
  id: number;
  name: string;
  updated_at: number;
  owner: string;
  role: Role;
  based_on?: Credit | null;
  public?: boolean;
}

/** What a copy of a public project is based on. It stays when the original is gone. */
export interface Credit {
  title: string;
  author: string;
}

/** What of a project is public: one saved version, under the name the project had then. */
export interface Publication {
  version: number;
  title: string;
  published_at: number;
  /** Others may wire it from its parts. */
  rebuild: boolean;
}

export type Role = "owner" | "editor" | "viewer";

export interface Member {
  id: number;
  name: string;
  role: Exclude<Role, "owner">;
}

/** An invite link that is on. The link itself is known only when it is made. */
export interface Invite {
  role: Member["role"];
  expires_at: number;
}

export interface Comment {
  id: number;
  by: string;
  mine: boolean;
  text: string;
  created_at: number;
}

export interface VersionSummary {
  id: number;
  name: string;
  note: string;
  branch: number;
  created_at: number;
  /** Who saved it, and how many comments it has. */
  by?: string | null;
  comments?: number;
}

/** What every member sees the same, whichever branch they are on. */
export interface ProjectInfo {
  id: number;
  name: string;
  owner: string;
  based_on?: Credit | null;
  /** Null while nothing of it is public. */
  publication?: Publication | null;
  /** An admin has hidden it from the public. Publishing again does not undo that. */
  hidden?: boolean;
  /** Everyone but the owner. A project without any is private. */
  members: Member[];
  branches: { id: number; name: string }[];
  versions: VersionSummary[];
}

/** A project as one of its branches has it. */
export interface ProjectView extends ProjectInfo {
  role: Role;
  /** The number of this account among the members. */
  you: number;
  /** For the owner only. */
  invites: Invite[];
  branch: { id: number; name: string; revision: number; board: ProjectBoard };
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

const send = <T>(method: string, path: string, content?: object, board?: Drawing) =>
  request<T>(method, `/api/projects${path}`, content, board);

export async function request<T>(method: string, url: string, content?: object, board?: Drawing): Promise<T> {
  const response = await fetch(url, {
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
/** A project with nobody else in it needs to say no more than its boards. */
const asView = (view: ProjectView): ProjectView => ({ ...PRIVATE, ...view });
const PRIVATE = { role: "owner" as const, owner: "", you: 0, members: [], invites: [] };
const sendForView = async (method: string, path: string, content?: object, board?: Drawing) =>
  asView(await send<ProjectView>(method, path, content, board));

export const createProject = (name: string, board?: ProjectBoard) =>
  sendForView("POST", "", board ? { name, board } : { name }, board);
export const getProject = (id: number, branch?: number) =>
  sendForView("GET", `/${id}${branch ? `?branch=${branch}` : ""}`);
export const renameProject = (id: number, name: string) => sendForView("PATCH", `/${id}`, { name });
export const switchBranch = (id: number, branch: number) => sendForView("PATCH", `/${id}`, { branch });
export const deleteProject = (id: number) => send<object>("DELETE", `/${id}`);

export async function saveDraft(id: number, branch: number, revision: number, board: ProjectBoard, onShared?: () => void) {
  const saved = await send<{ revision: number; shared?: true }>("PUT", `/${id}/branches/${branch}`, { revision, board }, board);
  if (saved.shared) onShared?.();
  return saved.revision;
}
export const saveVersion = (id: number, branch: number, revision: number | undefined, name: string, note: string) =>
  sendForView("POST", `/${id}/versions`, { branch, revision, name, note });
export const getVersion = (id: number, version: number) =>
  send<{ id: number; name: string; note: string; board: ProjectBoard }>("GET", `/${id}/versions/${version}`);
export const restoreVersion = (id: number, version: number, branch: number, revision: number | undefined) =>
  sendForView("POST", `/${id}/versions/${version}/restore`, { branch, revision });
export const newBranch = (id: number, name: string, version: number) =>
  sendForView("POST", `/${id}/branches`, { name, version });

// ---- Members and invite links. See api/members.py ----

export type Sharing = Pick<ProjectView, "members" | "invites">;
export const inviteBy = (id: number, role: Member["role"]) => send<Sharing & { token: string }>("POST", `/${id}/invites`, { role });
export const switchOffInvite = (id: number, role: Member["role"]) => send<Sharing>("DELETE", `/${id}/invites/${role}`);
export const changeRole = (id: number, member: number, role: Member["role"]) =>
  send<Sharing>("PATCH", `/${id}/members/${member}`, { role });
export const removeMember = (id: number, member: number) => send<Sharing>("DELETE", `/${id}/members/${member}`);
export const leaveProject = (id: number, you: number) => send<object>("DELETE", `/${id}/members/${you}`);

/** What an invite link leads to. `member` is the project's number for someone who is in it already. */
export interface Invitation {
  project: string;
  owner: string;
  role: Role;
  member: number | null;
}
export const lookAtInvite = (token: string) => request<Invitation>("POST", "/api/invites/look", { token });
export const joinProject = (token: string) => request<{ id: number; role: Role }>("POST", "/api/invites/join", { token });

// ---- Comments on a version. See api/comments.py ----

export const COMMENT_LIMIT = 2000;
type Comments = { comments: Comment[] };
const commentsAt = (id: number, version: number) => `/${id}/versions/${version}/comments`;
export const getComments = async (id: number, version: number) => (await send<Comments>("GET", commentsAt(id, version))).comments;
export const addComment = async (id: number, version: number, text: string) =>
  (await send<Comments>("POST", commentsAt(id, version), { text })).comments;
export const deleteComment = async (id: number, version: number, comment: number) =>
  (await send<Comments>("DELETE", `${commentsAt(id, version)}/${comment}`)).comments;

// ---- Merging a branch into main. See api/merging.py ----

export type Side = "main" | "branch";
/** Something both sides changed, and what each has: null where it was removed. */
export type Question =
  | { item: `part:${string}`; main: PlacedPart | null; branch: PlacedPart | null }
  | { item: `wire:${string}`; main: Wire | null; branch: Wire | null }
  | { item: "analysis"; main: Analysis; branch: Analysis }
  | { item: `doc:${keyof Docs}`; main: { text: string | null }; branch: { text: string | null } };
type Tip = ProjectView["branch"];
export interface MergePreview {
  main: Tip;
  branch: Tip;
  /** False for a branch made before starting points were recorded: every difference is then a question. */
  known_start: boolean;
  questions: Question[];
  renamed: Record<string, string>;
}
export interface MergeResult {
  project: ProjectView;
  /** The branch's parts that were given another name. */
  renamed: Record<string, string>;
  /** Wires left out because a part they join is gone. */
  dropped: Wire[];
}
export const previewMerge = (id: number, branch: number) => send<MergePreview>("GET", `/${id}/branches/${branch}/merge`);
export const mergeBranch = async (id: number, shown: MergePreview, picks: Record<string, Side>): Promise<MergeResult> => {
  const result = await send<MergeResult>("POST", `/${id}/branches/${shown.branch.id}/merge`,
    { main: shown.main.revision, branch: shown.branch.revision, picks });
  return { ...result, project: asView(result.project) };
};

// ---- The chat. See api/chat.py ----

export const CHAT_LIMIT = 1000;
export interface ChatMessage {
  id: number;
  /** The number of whoever wrote it, among the members. */
  user: number;
  by: string;
  text: string;
  created_at: number;
  /** An admin has hidden it, and its text is not sent. */
  hidden?: boolean;
}
export interface ChatPage {
  messages: ChatMessage[];
  /** There are more before these. */
  older: boolean;
  unread: number;
}
export const getChat = (id: number, before?: number) => send<ChatPage>("GET", `/${id}/chat${before ? `?before=${before}` : ""}`);
export const sayInChat = (id: number, text: string) => send<ChatMessage>("POST", `/${id}/chat`, { text });
export const markRead = (id: number, message: number) => send<{ unread: number }>("PUT", `/${id}/chat/read`, { message });
export const deleteMessage = (id: number, message: number) => send<object>("DELETE", `/${id}/chat/${message}`);
