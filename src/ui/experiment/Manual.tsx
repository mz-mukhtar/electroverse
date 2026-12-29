import { Reading } from "./Reading";

export interface Section {
  title?: string;
  steps: string[];
}

/** What to read before starting: the aim and the steps. No expected readings. */
export function Manual({ aim, source, about, sections, start }: {
  aim?: string; source?: string; about?: string; sections: Section[]; start: string;
}) {
  return (
    <Reading sections={[]}>
      {aim && (
        <>
          <h2>Aim</h2>
          <p>{aim}</p>
        </>
      )}
      {source && <p><small>From: {source}</small></p>}
      {about && <p><small>{about}</small></p>}
      {sections.length > 0 && <h2>Steps</h2>}
      {sections.map((section, i) => (
        <section key={section.title ?? i}>
          {sections.length > 1 && <h3>{section.title}</h3>}
          <ol>{section.steps.map((step) => <li key={step}>{step}</li>)}</ol>
        </section>
      ))}
      <p>Before you run anything, write down what you expect the meters to read.</p>
      <p><a className="button" href={start}>Go to the experiment</a></p>
    </Reading>
  );
}
