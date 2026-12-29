import type { Lab } from "../core/experiment";
import comms from "../labs/comms";
import digital from "../labs/digital";
import divider from "../labs/divider";
import lab1 from "../labs/lab1";
import lab2 from "../labs/lab2";
import lab3 from "../labs/lab3";
import wiring from "../labs/wiring";

export interface Entry {
  id: string;
  title: string;
  /** The lab that opens it; absent if there is nothing to open yet. */
  lab?: string;
  /** Why it is not available. Absent means Available. */
  coming?: string;
}

export const LABS: Lab[] = [lab1, lab2, lab3, digital, wiring, comms, divider];

const built = (lab: Lab) => ({
  title: lab.title,
  entries: lab.experiments.map((e): Entry => ({ id: e.id, title: e.title, lab: lab.id, coming: e.coming })),
});

const planned = (title: string, prefix: string, coming: string, names: string[]) => ({
  title,
  entries: names.map((name, i): Entry => ({ id: `${prefix}-${i + 1}`, title: `${prefix}-${i + 1}: ${name}`, coming })),
});

export const CATALOGUE: { title: string; entries: Entry[] }[] = [
  built(lab1),
  built(lab2),
  built(lab3),
  built(wiring),
  built(comms),
  built(digital),
  planned("Electrical machines", "M", "Machine and transformer models are not built yet.", [
    "Single-phase transformer tests", "Three-phase transformer tests", "Transformer connection groups",
    "Parallel operation of transformers", "Three-phase induction motor", "Induction motor tests",
    "Induction motor starting", "Induction motor no-load, short-circuit and load tests",
    "DC generator tests", "Parallel operation of DC generators", "DC motor tests",
  ]),
  built(divider),
];
