import type { PageTab } from "../core/experiment";
import components from "../labs/components";
import { CATALOGUE } from "./catalogue";
import { ITEMS } from "./parts/list";

const TRIED = new Set(components.experiments.map((e) => e.id));

export type Route =
  | { page: "home" }
  | { page: "labs" }
  | { page: "about" }
  | { page: "components"; item?: string; bench?: boolean }
  | { page: "lab"; lab: string }
  | { page: "experiment"; lab: string; experiment: string; tab: PageTab };

/**
 * #/, #/components, #/components/<id>, #/components/<id>/try, #/labs, #/labs/<lab>, #/labs/<lab>/<experiment>/<tab> and #/about. The
 * tab is manual (the default) or experiment. Links made before these,
 * #/<lab>/<experiment>, still open. An experiment marked Coming opens only
 * with `preview`.
 */
export function parseRoute(hash: string, preview: boolean): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (!parts.length) return { page: "home" };
  if (parts[0] === "about") return { page: "about" };
  if (parts[0] === "components") {
    const [, item, rest] = parts;
    if (!ITEMS.some((i) => i.id === item)) return { page: "components" };
    return { page: "components", item, bench: rest === "try" && TRIED.has(item) };
  }

  const [lab, experiment, tab] = parts[0] === "labs" ? parts.slice(1) : parts;
  if (!lab) return { page: "labs" };
  const group = CATALOGUE.find((g) => g.id === lab);
  if (!group) return { page: "labs" };
  const entry = group.entries.find((e) => e.id === experiment);
  if (!entry || (entry.coming && !preview)) return { page: "lab", lab };
  return { page: "experiment", lab, experiment: entry.id, tab: tab === "experiment" || tab === "solution" ? tab : "manual" };
}
