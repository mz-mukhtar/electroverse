// Kept free of imports from the catalogue, so that labs can use it.
import type { PageTab } from "../core/experiment";

export const hrefOf = (lab: string, experiment?: string, tab?: PageTab) =>
  ["#/labs", lab, experiment, experiment && tab].filter(Boolean).join("/");
