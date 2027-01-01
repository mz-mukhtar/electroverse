import type { Lab } from "../core/experiment";
import comms from "../labs/comms";
import digital from "../labs/digital";
import divider from "../labs/divider";
import lab1 from "../labs/lab1";
import lab2 from "../labs/lab2";
import lab3 from "../labs/lab3";
import machines from "../labs/machines";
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

export const LABS: Lab[] = [divider, lab1, lab2, lab3, digital, wiring, comms, machines];

/** A group named after its first lab. A second lab's experiments follow, under their own addresses. */
const built = (about: string, ...labs: Lab[]): Group => ({
  id: labs[0].id,
  title: labs[0].title,
  about,
  entries: labs.flatMap((lab) =>
    lab.experiments.map((e) => ({ id: e.id, title: e.title, aim: e.objective, lab: lab.id, coming: e.coming }))),
});

const planned = (title: string, prefix: string, coming: string, names: string[]): Group => ({
  title,
  about: coming,
  entries: names.map((name, i) => ({ id: `${prefix}-${i + 1}`, title: name, coming })),
});

/** A lab whose remaining experiments are not yet built. */
const withPlanned = (group: Group, rest: Group): Group => ({ ...group, entries: [...group.entries, ...rest.entries] });

/** In the order the labs are shown. The voltage divider, an example, ends the first. */
export const CATALOGUE: Group[] = [
  built("Meters, Kirchhoff's laws, bridges, the oscilloscope, transients and resonance.", lab1, divider),
  built("Diodes, rectifiers, transistors, biasing and frequency response.", lab2),
  built("Push-pull, feedback and differential amplifiers, op-amps and oscillators.", lab3),
  built("Transistor switching, gates, flip-flops, a Schmitt trigger, the 555 timer, a one-shot and a digital to analog converter.", digital),
  built("Switching lamps from one, two, three and four places.", wiring),
  built("Bits sent through a noisy channel.", comms),
  withPlanned(
    built("Transformers, induction motors and DC machines, calculated from their equivalent circuits.", machines),
    planned("Electrical Machines", "M", "Machine and transformer models are not built yet.", [
      "Three-phase induction motor", "Induction motor tests",
      "Induction motor starting", "Induction motor no-load, short-circuit and load tests",
      "DC generator tests", "Parallel operation of DC generators", "DC motor tests",
    ]),
  ),
];

/** The group a lab's experiments are shown in. */
export const groupOf = (lab: string) => CATALOGUE.find((g) => g.id === lab || g.entries.some((e) => e.lab === lab));

export const available = (group: Group) => group.entries.filter((e) => !e.coming);
