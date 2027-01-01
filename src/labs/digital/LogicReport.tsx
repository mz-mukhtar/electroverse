// The report of a logic circuit. Kept apart from the panel, which loads DigitalJS.

import { Heading, type Signed } from "../../ui/print/PrintReport";
import { signalName, type LogicSetup } from "./circuits";
import "./digital.css";

/** The circuit as it stands: its drawing, and what is on every input and output. */
export interface Snapshot {
  drawing: string;
  inputs: Record<string, string>;
  outputs: Record<string, string>;
}

/** With the switches and outputs as they are. */
export function LogicReport({ setup, snapshot, student, date }: Signed & { setup: LogicSetup; snapshot: Snapshot }) {
  const rows = (ids: string[], states: Record<string, string>, kind: string) =>
    ids.map((id) => <tr key={id}><td>{kind}</td><td>{signalName(id)}</td><td>{states[id]}</td></tr>);
  return (
    <>
      <Heading title={setup.title} which="Digital Electronics" student={student} date={date} />
      <section className="whole">
        <h2>Circuit</h2>
        {/* A copy of the drawing on screen, made by DigitalJS from this app's own circuit data. */}
        <div className="logic-picture" dangerouslySetInnerHTML={{ __html: snapshot.drawing }} />
      </section>
      <section>
        <h2>Switches and outputs when printed</h2>
        <table>
          <thead><tr><th>Kind</th><th>Name</th><th>State</th></tr></thead>
          <tbody>
            {rows(setup.inputs, snapshot.inputs, "Input switch")}
            {rows(setup.outputs, snapshot.outputs, "Output")}
          </tbody>
        </table>
      </section>
      <p className="small">Made with ElectroVerse. DigitalJS simulates ideal logic levels; nothing was measured on hardware.</p>
    </>
  );
}
