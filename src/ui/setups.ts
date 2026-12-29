// The circuits of every experiment that has them, by the experiment's id.

import type { Experiment, Setup } from "../core/experiment";
import dac from "../labs/digital/dac.json";
import discrete from "../labs/digital/discrete.json";
import oneshot from "../labs/digital/oneshot.json";
import schmitt from "../labs/digital/schmitt.json";
import timer from "../labs/digital/timer.json";
import { LABS } from "./catalogue";

/** V-1, V-3 and most of V-2 keep their circuits in data files of their own. */
export function circuits(): { lab: string; id: string; title: string; setups: Setup[] }[] {
  const own = {
    "V-1": discrete as unknown as Experiment, "V-2-schmitt": schmitt as unknown as Experiment,
    "V-2-timer": timer as unknown as Experiment, "V-2-one-shot": oneshot as unknown as Experiment,
    "V-3": dac as unknown as Experiment,
  };
  return LABS.flatMap((lab) => lab.experiments.flatMap((e) => {
    const setups = "setups" in e ? (e as Experiment).setups : own[e.id as keyof typeof own]?.setups;
    return setups && !e.coming ? [{ lab: lab.id, id: e.id, title: e.title, setups }] : [];
  }));
}
