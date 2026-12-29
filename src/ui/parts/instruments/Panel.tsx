import { useEffect, useRef, useState, type ReactNode } from "react";
import { lengthOf, nextStage, stageAt, type Stage } from "../../../core/instruments/timeline";
import type { Task } from "../../../core/instruments/tasks";
import "./instruments.css";

export const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Calls back on every frame with the seconds since the last, while `active`. */
export function useFrames(active: boolean, onFrame: (seconds: number) => void) {
  const latest = useRef(onFrame);
  latest.current = onFrame;
  useEffect(() => {
    if (!active) return;
    let last: number | undefined;
    let frame = requestAnimationFrame(function tick(now) {
      // A tab that was in the background does not jump ahead.
      latest.current(last === undefined ? 0 : Math.min(0.1, (now - last) / 1000));
      last = now;
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [active]);
}

/** Three short exercises that check themselves as the settings change. A done one stays done. */
function Tasks<State>({ tasks, state }: { tasks: Task<State>[]; state: State }) {
  const [done, setDone] = useState<boolean[]>(() => tasks.map(() => false));
  const results = tasks.map((t) => t.check(state));
  const fresh = results.some((r, i) => r === true && !done[i]);
  useEffect(() => {
    if (fresh) setDone((old) => old.map((d, i) => d || results[i] === true));
  }, [fresh]);
  const current = done.findIndex((d) => !d);
  return (
    <ol className="tasks" aria-label="Tasks">
      {tasks.map((task, i) => (
        <li key={task.text} className={done[i] ? "done" : undefined}>
          <span className="tick" aria-hidden="true">{done[i] ? "✓" : i + 1}</span>
          <div>
            {task.text}{done[i] && <strong> Done.</strong>}
            {i === current && results[i] !== true && <p role="status">Not yet: {results[i]}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** What would happen on a real bench, over the panel, until it is reset. */
function Fault({ text, onReset }: { text: string; onReset: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus({ preventScroll: true }), []);
  return (
    <div className="fault" role="alertdialog" aria-label="On a real bench">
      <div>
        <strong>On a real bench</strong>
        <p>{text}</p>
        <button ref={button} className="run" type="button" onClick={onReset}>Reset</button>
      </div>
    </div>
  );
}

/** A "Try it" panel: the instrument, what it is not, and its tasks. */
export function TryIt<State>({ children, tasks, state, fault, onReset, hint = "Drag a knob, or select it and use the arrow keys." }: {
  children: ReactNode; tasks: Task<State>[]; state: State; fault?: string; onReset: () => void;
  /** How to work the controls, by mouse and by keyboard. */
  hint?: string;
}) {
  return (
    <section className="tryit" aria-label="Try it">
      <h2>Try it</h2>
      <div className="instrument">
        <div className="front" inert={fault !== undefined}>{children}</div>
        {fault !== undefined && <Fault text={fault} onReset={onReset} />}
      </div>
      <p className="illustration">A teaching illustration, not a circuit simulation. {hint}</p>
      <Tasks tasks={tasks} state={state} />
    </section>
  );
}

const SPEEDS = [[0.5, "½×"], [1, "1×"], [2, "2×"]] as const;

/** A "How it works" animation, drawn by `children` from a stage and how far through it is. */
export function HowItWorks({ stages, children }: {
  stages: Stage[]; children: (stage: number, progress: number, time: number) => ReactNode;
}) {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(() => !reducedMotion());
  const [speed, setSpeed] = useState<number>(1);
  useFrames(playing, (seconds) => setTime((t) => (t + seconds * speed) % lengthOf(stages)));
  const { index, progress } = stageAt(stages, time);
  return (
    <section className="how" aria-label="How it works">
      <h2>How it works</h2>
      <div className="film">{children(index, progress, time)}</div>
      <p className="stage-text" aria-live={playing ? "off" : "polite"}>
        <span>{index + 1} of {stages.length}</span> {stages[index].text}
      </p>
      <div className="player">
        <button type="button" onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Play"}</button>
        <button type="button" onClick={() => {
          setPlaying(false);
          // Paused within a stage, the picture shows it in full; the step after goes on.
          setTime((t) => nextStage(stages, t) + 0.6 * stages[(stageAt(stages, t).index + 1) % stages.length].seconds);
        }}>
          Step
        </button>
        <div className="switch small" role="group" aria-label="Speed">
          {SPEEDS.map(([value, name]) => (
            <button key={value} type="button" aria-pressed={value === speed} onClick={() => setSpeed(value)}>{name}</button>
          ))}
        </div>
      </div>
      <p className="illustration">A teaching illustration, not a circuit simulation.</p>
    </section>
  );
}

/** A path through points, for traces. */
export const pathOf = (points: readonly (readonly [number, number])[]) =>
  points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join("");
