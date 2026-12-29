import { useEffect, useState } from "react";
import type { Circuit, SimulationResult } from "../../core/circuit";
import type { Setup } from "../../core/experiment";
import { differs, gapOf, read } from "../../core/measure";
import { ApiError, simulate } from "../../core/simulate";
import { format } from "../../core/units";
import { settingOf, unitOf } from "../LabView";

type Reply = number | string; // the reading, or why there is none

/** One request at a time, the same circuit only once, and a second try if the server is busy. */
function asker() {
  const cache = new Map<string, Promise<SimulationResult>>();
  const ask = async (circuit: Circuit, tries = 4): Promise<SimulationResult> => {
    try {
      return await simulate(circuit);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 503) || tries <= 1) throw e;
      await new Promise((done) => setTimeout(done, 1500));
      return ask(circuit, tries - 1);
    }
  };
  return (circuit: Circuit) => {
    const key = JSON.stringify(circuit);
    if (!cache.has(key)) cache.set(key, ask(circuit));
    return cache.get(key)!;
  };
}

/**
 * The calculated values beside the simulator's, which is asked now: no
 * simulator number is written into the app.
 */
export function Answers({ setups }: { setups: Setup[] }) {
  const [replies, setReplies] = useState<Record<string, Reply>>({});
  const asked = setups.flatMap((setup) => setup.expected.map((expected, i) => ({ setup, expected, key: `${setup.id}/${i}` })));
  const waiting = asked.filter((a) => replies[a.key] === undefined).length;

  useEffect(() => {
    let stale = false;
    const send = asker();
    (async () => {
      for (const { setup, expected, key } of asked) {
        let reply: Reply;
        try {
          reply = await read(setup, expected, send);
        } catch (e) {
          reply = e instanceof ApiError || e instanceof Error ? e.message : "No answer";
        }
        if (stale) return;
        setReplies((all) => ({ ...all, [key]: reply }));
      }
    })();
    return () => {
      stale = true;
    };
  }, [setups]);

  return (
    <>
      <p role="status">
        {waiting > 0
          ? `Asking the simulator: ${asked.length - waiting} of ${asked.length} done…`
          : `The simulator has answered. Rows more than 5 % apart are marked.`}
      </p>
      {setups.filter((s) => s.expected.length).map((setup) => (
        <table key={setup.id} className="answers">
          <caption>{setup.title}</caption>
          <thead>
            <tr><th>Quantity</th><th>Setting</th><th>Reference</th><th>Simulator</th></tr>
          </thead>
          <tbody>
            {setup.expected.map((e, i) => {
              const reply = replies[`${setup.id}/${i}`];
              const far = typeof reply === "number" && differs(e, reply);
              const share = typeof reply === "number" && e.value !== 0 && e.unit !== "°" && e.measure.stat !== "db"
                ? `${Math.round((100 * gapOf(e, reply)) / Math.abs(e.value))} % apart` : "apart";
              return (
                <tr key={i} className={far ? "far" : undefined}>
                  <td>{e.label}</td>
                  <td>{settingOf(setup, e) || "as opened"}</td>
                  <td>{format(e.value, unitOf(e))}</td>
                  <td>
                    {reply === undefined ? "…" : typeof reply === "string" ? <small>{reply}</small> : format(reply, unitOf(e))}
                    {far && <strong> ({share})</strong>}
                    {e.mismatch && <small> {e.mismatch}</small>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ))}
    </>
  );
}
