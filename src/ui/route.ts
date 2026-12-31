import { errorOf } from "../core/errors";
import type { PageTab } from "../core/experiment";
import components from "../labs/components";
import { groupOf } from "./catalogue";
import { ITEMS } from "./parts/list";

const TRIED = new Set(components.experiments.map((e) => e.id));

export type Route =
  | { page: "home" }
  | { page: "labs" }
  | { page: "about" }
  | { page: "signin" }
  | { page: "signup" }
  | { page: "account" }
  | { page: "open" }
  | { page: "help"; code?: string }
  | { page: "projects"; project?: number }
  | { page: "gallery" }
  | { page: "public"; project: number; rebuild?: true }
  | { page: "admin"; project?: number }
  | { page: "classes"; id?: number; assignment?: number; submission?: number; join?: string }
  | { page: "join"; token: string }
  | { page: "components"; item?: string; bench?: boolean }
  | { page: "lab"; lab: string }
  | { page: "experiment"; lab: string; experiment: string; tab: PageTab };

export const isAccountPage = (route: Route): route is Extract<Route, { page: "signin" | "signup" | "account" }> =>
  route.page === "signin" || route.page === "signup" || route.page === "account";

type WorkPage = "signin" | "signup" | "account" | "open" | "projects" | "public" | "admin" | "classes" | "join" | "help";
const WORK: string[] = ["signin", "signup", "account", "open", "projects", "public", "admin", "classes", "join", "help"] satisfies WorkPage[];

/** Pages where someone is at work: the guide does not start over them, and has no stop on them. */
export const isWorkPage = (route: Route): route is Extract<Route, { page: WorkPage }> => WORK.includes(route.page);

/** A number in an address, or undefined. */
const numberIn = (text?: string) => (/^[1-9]\d{0,14}$/.test(text ?? "") ? Number(text) : undefined);

/**
 * #/, #/components, #/components/<id>, #/components/<id>/try, #/labs,
 * #/labs/<lab>, #/labs/<lab>/<experiment>/<tab>, #/about, #/signin, #/signup,
 * #/account, #/open, #/projects, #/projects/<number>, #/gallery,
 * #/public/<number>, #/public/<number>/rebuild, #/admin,
 * #/admin/projects/<number>, #/classes, #/classes/<number>, and under one
 * /assignments/<number> and /submissions/<number>, #/classes/join/<token>, #/join/<token>, #/help and #/help/<code>. The tab is manual (the default), experiment or solution. Links
 * made before these, #/<lab>/<experiment>, still open. An experiment marked
 * Coming opens only with `preview`.
 */
export function parseRoute(hash: string, preview: boolean): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (!parts.length) return { page: "home" };
  if (parts[0] === "about") return { page: "about" };
  if (parts[0] === "signin" || parts[0] === "signup" || parts[0] === "account") return { page: parts[0] };
  if (parts[0] === "open") return { page: "open" };
  if (parts[0] === "help") return { page: "help", ...(errorOf(parts[1]) && { code: parts[1] }) };
  if (parts[0] === "join" && parts[1]) return { page: "join", token: parts[1] };
  if (parts[0] === "projects") {
    const project = numberIn(parts[1]);
    return { page: "projects", ...(project && { project }) };
  }
  if (parts[0] === "gallery") return { page: "gallery" };
  if (parts[0] === "classes") {
    if (parts[1] === "join") return { page: "classes", join: parts[2] ?? "" };
    const [id, within] = [numberIn(parts[1]), numberIn(parts[3])];
    if (!id) return { page: "classes" };
    return { page: "classes", id, ...(within && parts[2] === "assignments" && { assignment: within }), ...(within && parts[2] === "submissions" && { submission: within }) };
  }
  if (parts[0] === "admin") {
    const project = parts[1] === "projects" ? numberIn(parts[2]) : undefined;
    return { page: "admin", ...(project && { project }) };
  }
  if (parts[0] === "public") {
    const project = numberIn(parts[1]);
    return project ? { page: "public", project, ...(parts[2] === "rebuild" && { rebuild: true }) } : { page: "gallery" };
  }
  if (parts[0] === "components") {
    const [, item, rest] = parts;
    if (!ITEMS.some((i) => i.id === item)) return { page: "components" };
    return { page: "components", item, bench: rest === "try" && TRIED.has(item) };
  }

  const [lab, experiment, tab] = parts[0] === "labs" ? parts.slice(1) : parts;
  if (!lab) return { page: "labs" };
  const group = groupOf(lab);
  if (!group) return { page: "labs" };
  const entry = group.entries.find((e) => e.id === experiment && e.lab === lab);
  if (!entry || (entry.coming && !preview)) return { page: "lab", lab };
  return { page: "experiment", lab, experiment: entry.id, tab: tab === "experiment" || tab === "solution" ? tab : "manual" };
}
