// An animation as a list of stages, each with one sentence and a length.

export interface Stage {
  text: string;
  seconds: number;
}

export const lengthOf = (stages: Stage[]) => stages.reduce((sum, s) => sum + s.seconds, 0);

/** Which stage a time falls in, and how far through it that is, from 0 to 1. Time wraps round. */
export function stageAt(stages: Stage[], time: number): { index: number; progress: number } {
  const total = lengthOf(stages);
  let left = ((time % total) + total) % total;
  for (let index = 0; index < stages.length; index++) {
    if (left < stages[index].seconds) return { index, progress: left / stages[index].seconds };
    left -= stages[index].seconds;
  }
  return { index: 0, progress: 0 };
}

/** The start of the stage after the one at `time`: where Step goes. */
export function nextStage(stages: Stage[], time: number): number {
  const { index } = stageAt(stages, time);
  const next = (index + 1) % stages.length;
  return lengthOf(stages.slice(0, next));
}
