// Working a bench of the machines lab without its page.
import { expect } from "vitest";
import { freshState, readingOf, reduce, type Action, type State } from "../src/labs/machines/bench";
import type { Experiment } from "../src/labs/machines/experiment";

/** Within 1 %, or 2 % where said. A value of zero is given some room of its own. */
export function near(actual: number, expected: number, share = 0.01) {
  const room = Math.max(Math.abs(expected) * share, 1e-6);
  expect(Math.abs(actual - expected), `${actual} is not within ${share * 100} % of ${expected}`).toBeLessThanOrEqual(room);
}

export function work(experiment: Experiment, seed = 0) {
  let state: State = freshState(experiment.parts, seed);
  const bench = {
    get state() { return state; },
    get part() { return experiment.parts.find((p) => p.id === state.part)!; },
    get now() { return state.parts[state.part]; },
    send(...actions: Action[]) {
      for (const action of actions) state = reduce(experiment.parts, state, action);
      return bench;
    },
    test: (id: string) => bench.send({ type: "part", id }),
    choose: (id: string, value: string) => bench.send({ type: "option", id, value }),
    set: (id: string, value: number) => bench.send({ type: "value", id, value }),
    flip: (id: string) => bench.send({ type: "toggle", id }),
    power: () => bench.send({ type: "power" }),
    record: () => bench.send({ type: "record" }),
    /** What the meters show now. */
    meters: () => readingOf(bench.part, bench.now, state.powered).meters,
    /** Type an answer, press Check, and say whether it was right. */
    answer(id: string, text: string) {
      bench.send({ type: "answer", id, text }, { type: "check", id });
      return bench.now.answers[id]?.ok;
    },
  };
  return bench;
}
