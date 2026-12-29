import { useState } from "react";
import type { Lab, LabView, ViewTab } from "../../core/experiment";
import { CATALOGUE } from "../catalogue";
import { hrefOf } from "../links";

/** Breadcrumbs, the two tabs and previous and next around one experiment. */
export function ExperimentPage({ lab, experiment, tab, preview }: {
  lab: Lab; experiment: string; tab: ViewTab; preview: boolean;
}) {
  const group = CATALOGUE.find((g) => g.id === lab.id)!;
  const open = group.entries.filter((e) => preview || !e.coming);
  const at = open.findIndex((e) => e.id === experiment);
  const entry = open[at];
  const [previous, next] = [open[at - 1], open[at + 1]];
  // Once opened, the experiment stays mounted, so reading the manual again
  // does not throw away the student's wiring and results.
  const [visited, setVisited] = useState(tab === "experiment");
  if (tab === "experiment" && !visited) setVisited(true);
  const View: LabView = lab.View;

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        <a href="#/">Home</a> / <a href="#/labs">Labs</a> / <a href={hrefOf(lab.id)}>{group.title}</a> /{" "}
        <span aria-current="page">{entry.title}</span>
      </nav>
      <h1 className={tab === "experiment" ? "compact" : undefined}>{entry.title}</h1>
      {entry.coming && <p className="error">Preview of an experiment that is not ready: {entry.coming}</p>}
      <div className="tabrow">
        <nav className="pagetabs" aria-label="Experiment views">
          {(["manual", "experiment"] as const).map((t) => (
            <a key={t} href={hrefOf(lab.id, experiment, t)} aria-current={t === tab ? "page" : undefined}>
              {t === "manual" ? "Manual" : "Experiment"}
            </a>
          ))}
        </nav>
        <a href={hrefOf(lab.id)}>← Back to the lab</a>
      </div>
      {tab === "manual" && <View selected={experiment} tab="manual" />}
      {visited && (
        <div hidden={tab !== "experiment"}>
          <View selected={experiment} tab="experiment" />
        </div>
      )}
      <nav className="pager" aria-label="Previous and next experiment">
        {previous ? <a href={hrefOf(lab.id, previous.id)}>← Previous: {previous.title}</a> : <span />}
        {next && <a href={hrefOf(lab.id, next.id)}>Next: {next.title} →</a>}
      </nav>
    </>
  );
}
