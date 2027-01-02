import { lazy, Suspense, useState } from "react";
import type { Lab, LabView, PageTab } from "../../core/experiment";
import { groupOf } from "../catalogue";
import { Footer } from "../Footer";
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
  const group = groupOf(lab.id)!;
  const open = group.entries.filter((e) => preview || !e.coming);
  const at = open.findIndex((e) => e.id === experiment);
  const entry = open[at];
  const [previous, next] = [open[at - 1], open[at + 1]];
  // Once opened, the experiment stays mounted, so reading the manual again
  // does not throw away the student's wiring and results.
  const [visited, setVisited] = useState(tab === "experiment");
  if (tab === "experiment" && !visited) setVisited(true);
  const View: LabView = lab.View;

  // Each arrow has the title of where it goes in its tooltip.
  const beside = (other: typeof previous, word: "Previous" | "Next") => {
    const arrow = word === "Previous" ? "‹" : "›";
    // The first and last experiment keep an empty arrow, so nothing shifts.
    if (!other) return <span className="step off" aria-hidden="true">{arrow}</span>;
    return (
      <a className="step" href={hrefOf(other.lab!, other.id, tab)} aria-label={`${word}: ${other.title}`} title={`${word}: ${other.title}`}>
        {arrow}
      </a>
    );
  };

  return (
    <div className={tab === "experiment" ? undefined : "page"}>
      <header className="exbar">
        <div className="lead">
          <a className="home" href="#/" aria-label="ElectroVerse home"><Mark /></a>
          <span className="steps">
            {beside(previous, "Previous")}
            {beside(next, "Next")}
          </span>
          <div className="name">
            <nav aria-label="Breadcrumb"><a href={hrefOf(group.id!)} title="Back to the lab">{group.title}</a></nav>
            <h1 title={entry.title}>{entry.title}</h1>
          </div>
        </div>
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
        <div className="body"><main className="read">
          {tab === "manual" ? (
            <View selected={experiment} tab="manual" />
          ) : (
            <Suspense fallback={<p>Loading the solution…</p>}>
              <Solution experiment={experiment} />
            </Suspense>
          )}
          <nav className="pager" aria-label="Previous and next experiment">
            {previous ? <a href={hrefOf(previous.lab!, previous.id)}>← Previous: {previous.title}</a> : <span />}
            {next && <a href={hrefOf(next.lab!, next.id)}>Next: {next.title} →</a>}
          </nav>
        </main></div>
      )}
      {visited && (
        <main className="bench" hidden={tab !== "experiment"}>
          <View selected={experiment} tab="experiment" />
        </main>
      )}
      {tab !== "experiment" && <Footer />}
    </div>
  );
}
