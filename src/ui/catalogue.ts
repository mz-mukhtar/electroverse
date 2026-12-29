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
  /** One line saying what the experiment is for. */
  aim?: string;
  /** The lab that opens it; absent if there is nothing to open yet. */
  lab?: string;
  /** Why it is not available. Absent means Available. */
  coming?: string;
}

export interface Group {
  /** The lab's id; absent for a group with nothing built. */
  id?: string;
  title: string;
  /** What the lab is about, for its card. */
  about: string;
  entries: Entry[];
}

export const LABS: Lab[] = [divider, lab1, lab2, lab3, digital, wiring, comms];

const built = (lab: Lab, about: string): Group => ({
  id: lab.id,
  title: lab.title,
  about,
  entries: lab.experiments.map((e) => ({ id: e.id, title: e.title, aim: e.objective, lab: lab.id, coming: e.coming })),
});

const planned = (title: string, prefix: string, coming: string, names: string[]): Group => ({
  title,
  about: coming,
  entries: names.map((name, i) => ({ id: `${prefix}-${i + 1}`, title: `${prefix}-${i + 1}: ${name}`, coming })),
});

/** In the order the labs are shown; the voltage divider, an example, comes after them. */
export const CATALOGUE: Group[] = [
  built(lab1, "Meters, Kirchhoff's laws, bridges, the oscilloscope, transients and resonance."),
  built(lab2, "Diodes, rectifiers, transistors, biasing and frequency response."),
  built(lab3, "Push-pull, feedback and differential amplifiers, op-amps and oscillators."),
  built(digital, "Transistor switching, gates, flip-flops and a digital to analog converter."),
  built(wiring, "Switching lamps from one, two, three and four places."),
  built(comms, "Bits sent through a noisy channel."),
  built(divider, "A first circuit: two resistors and a source."),
  planned("Electrical machines", "M", "Machine and transformer models are not built yet.", [
    "Single-phase transformer tests", "Three-phase transformer tests", "Transformer connection groups",
    "Parallel operation of transformers", "Three-phase induction motor", "Induction motor tests",
    "Induction motor starting", "Induction motor no-load, short-circuit and load tests",
    "DC generator tests", "Parallel operation of DC generators", "DC motor tests",
  ]),
];

export const available = (group: Group) => group.entries.filter((e) => !e.coming);
