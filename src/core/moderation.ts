// Reports, and what admins do about them. See api/moderation.py.

import { request, type ChatMessage } from "./projects";
import type { PublicProject } from "./public";

export const REASON_LIMIT = 300;

export const reportProject = (id: number, reason: string) => request<object>("POST", `/api/public/${id}/report`, { reason });
export const reportMessage = (project: number, message: number, reason: string) =>
  request<object>("POST", `/api/projects/${project}/chat/${message}/report`, { reason });

type Kind = "project" | "message";
export interface ReportedItem {
  kind: Kind;
  id: number;
  title: string;
  reports: { by: string; reason: string; at: number }[];
  /** A project: whether it is still public, and hidden. */
  public?: boolean;
  hidden?: boolean;
  /** A message, with a few around it. */
  around?: Omit<ChatMessage, "user">[];
}
export interface Overview {
  reports: ReportedItem[];
  hidden: { kind: Kind; id: number; title: string; hidden_at: number }[];
  log: { at: number; admin: string; action: Action; kind: Kind; item: number; title: string }[];
}
export type Action = "hide" | "unhide" | "dismiss";

export const getOverview = () => request<Overview>("GET", "/api/admin");
export const getReported = (id: number) => request<PublicProject>("GET", `/api/admin/projects/${id}`);
export const decide = (kind: Kind, id: number, action: Action) => request<object>("POST", `/api/admin/${kind}s/${id}`, { action });
