import { lazy, Suspense, useState } from "react";
import type { Lab, LabView, PageTab } from "../../core/experiment";
import { CATALOGUE } from "../catalogue";
import { hrefOf } from "../links";
import { Mark } from "../Logo";
import { startTour } from "../tour";

// The working, with its formulas, is downloaded when a solution is opened.
const Solution = lazy(() => import("../solution/Solution"));

const TABS: [PageTab, string][] = [["manual", "Manual"], ["experiment", "Experiment"], ["solution", "Solution"]];

/**
 * One experiment under its slim header: the way back, the experiments before
 * and after, and the switch between the manual, the bench and the solution.
 */
export function ExperimentPage({ lab, experiment, tab, preview }: {
  lab: Lab; experiment: string; tab: PageTab; preview: boolean;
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

  // Each arrow says where it goes: "‹ I-2", with the whole title in its tooltip.
  const beside = (other: typeof previous, word: "Previous" | "Next") => {
    if (!other) return null;
    const code = other.title.includes(":") ? other.title.split(":")[0] : word;
    return (
      <a className="step" href={hrefOf(lab.id, other.id, tab)} aria-label={`${word}: ${other.title}`} title={`${word}: ${other.title}`}>
        {word === "Previous" ? `‹ ${code}` : `${code} ›`}
      </a>
    );
  };
  // "Lab I: circuits and measurements" is just "Lab I" here.
  const short = group.title.split(":")[0];

  return (
    <>
      <header className="exbar">
        <nav className="trail" aria-label="Breadcrumb">
          <a href="#/" aria-label="ElectroVerse home"><Mark /></a>
          <a href={hrefOf(lab.id)} title="Back to the lab">{short}</a>
        </nav>
        {beside(previous, "Previous")}
        <h1 title={entry.title}>{entry.title}</h1>
        {beside(next, "Next")}
        <nav className="switch" aria-label="Experiment views">
          {TABS.map(([t, name]) => (
            <a key={t} href={hrefOf(lab.id, experiment, t)} aria-current={t === tab ? "page" : undefined} data-tour={t}>
              {name}
            </a>
          ))}
        </nav>
        <button className="outline" onClick={startTour}>Show me around</button>
      </header>
      {entry.coming && <p className="error preview">Preview of an experiment that is not ready: {entry.coming}</p>}
      {tab !== "experiment" && (
        <main className="read">
          {tab === "manual" ? (
            <View selected={experiment} tab="manual" />
          ) : (
            <Suspense fallback={<p>Loading the solution…</p>}>
              <Solution experiment={experiment} />
            </Suspense>
          )}
          <nav className="pager" aria-label="Previous and next experiment">
            {previous ? <a href={hrefOf(lab.id, previous.id)}>← Previous: {previous.title}</a> : <span />}
            {next && <a href={hrefOf(lab.id, next.id)}>Next: {next.title} →</a>}
          </nav>
          <footer>Device models are generic and nothing was measured on hardware.</footer>
        </main>
      )}
      {visited && (
        <main className="bench" hidden={tab !== "experiment"}>
          <View selected={experiment} tab="experiment" />
        </main>
      )}
    </>
  );
}
