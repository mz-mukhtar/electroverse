// The report of a machines experiment, to print. A table of readings goes with
// the connection it was taken on: changing the connection clears both, or, for
// the two selectors that keep their rows, each row says its own.

import { Heading, type Signed } from "../../ui/print/PrintReport";
import { shownOf, type Answer, type PartSpec, type PartState, type Result, type State } from "./bench";
import { drawnOf, Nameplate, Readings, type BenchViews } from "./Bench";
import type { Experiment } from "./experiment";
import { Graph } from "./Points";
import { MODEL_NOTE } from "./ratings";

const written = (answers: PartState["answers"], results: Result[]) =>
  results.flatMap((result) => {
    const answer = answers[result.id];
    return answer?.text.trim() ? [{ result, answer }] : [];
  });

const marked = (answer: Answer) => (answer.ok === undefined ? "Not checked" : answer.ok ? "Correct" : "Not yet correct");
const said = (result: Result, answer: Answer) => result.choices?.find(([value]) => value === answer.text)?.[1] ?? answer.text;

const connections = (part: PartSpec, state: PartState) =>
  shownOf(part.options, state.options).map((o) => `${o.label}: ${o.choices.find(([v]) => v === state.options[o.id])?.[1]}`).join(". ");

export function MachineReport({ experiment, state, views: { Diagram }, student, date }: Signed & {
  experiment: Experiment; state: State; views: BenchViews;
}) {
  // The test on the bench, and every other one that has something to show.
  const parts = experiment.parts.filter((part) => {
    const its = state.parts[part.id];
    return part.id === state.part || its.rows.length > 0 || written(its.answers, shownOf(part.results, its.options)).length > 0;
  });
  return (
    <>
      <Heading title={experiment.title} which="Electrical Machines" student={student} date={date} />
      <p><strong>{MODEL_NOTE}</strong></p>
      <section className="whole m-nameplate">
        <h2>Nameplate (assumed typical values)</h2>
        <Nameplate lines={experiment.nameplate} />
      </section>
      {parts.map((part) => {
        const its = state.parts[part.id];
        const answers = written(its.answers, shownOf(part.results, its.options));
        const joined = connections(part, its);
        return (
          <section key={part.id} className="m-part-report">
            <h2>{part.label}</h2>
            {joined && <p>{joined}.</p>}
            <Diagram experiment={experiment.id} {...drawnOf(part, its, state.powered && part.id === state.part)} />
            {its.rows.length > 0 ? (
              <>
                <Readings part={part} rows={its.rows} />
                {shownOf(part.graphs, its.options).map((g) => <Graph key={g.title} graph={g} rows={its.rows} options={its.options} />)}
              </>
            ) : <p>No readings are recorded for this test.</p>}
            {answers.length > 0 && (
              <table>
                <caption>Your results</caption>
                <thead><tr><th>Quantity</th><th>Your answer</th><th>Check</th></tr></thead>
                <tbody>
                  {answers.map(({ result, answer }) => (
                    <tr key={result.id}>
                      <td>{result.label}{result.perRow && answer.row !== undefined && ` (reading ${answer.row})`}</td>
                      <td>{said(result, answer)}</td>
                      <td>{marked(answer)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        );
      })}
      <p className="small">Made with ElectroVerse. {MODEL_NOTE}</p>
    </>
  );
}
