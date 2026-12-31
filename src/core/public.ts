// Public projects: the gallery, the public page, copying and publishing. See api/public.py.

import type { ProjectBoard } from "./board";
import { request, type Credit, type Publication } from "./projects";

export interface PublicSummary {
  id: number;
  title: string;
  author: string;
  published_at: number;
}

export interface PublicProject extends PublicSummary {
  board: ProjectBoard;
  based_on: Credit | null;
  /** The author lets others wire it from its parts. */
  rebuild: boolean;
  /** Hidden by an admin: only its owner, and admins, still get it. */
  hidden?: boolean;
  /** Whether this account is its owner's. */
  yours: boolean;
}

export interface GalleryPage {
  projects: PublicSummary[];
  total: number;
  pages: number;
}

export const getGallery = (search: string, page: number) =>
  request<GalleryPage>("GET", `/api/public?${new URLSearchParams({ search, page: String(page) })}`);
export const getPublic = (id: number) => request<PublicProject>("GET", `/api/public/${id}`);
/** Answers with the number of the new project. */
export const copyPublic = async (id: number) => (await request<{ id: number }>("POST", `/api/public/${id}/copy`)).id;

type Published = { publication: Publication | null };
export const publish = (project: number, version: number, rebuild: boolean) =>
  request<Published>("PUT", `/api/projects/${project}/publication`, { version, rebuild });
export const setRebuild = (project: number, on: boolean) =>
  request<Published>("PUT", `/api/projects/${project}/publication/rebuild`, { on });
export const unpublish = (project: number) => request<Published>("DELETE", `/api/projects/${project}/publication`);
