import { useState } from "react";
import type { Circuit } from "../../core/circuit";
import { HINT, needsHint } from "../../core/hint";
import { ApiError, explain } from "../../core/simulate";

/** An AI explanation of the result on screen. Remounted when the circuit changes. */
export function Explain({ circuit }: { circuit: Circuit }) {
  const [answer, setAnswer] = useState<{ text: string; model: string }>();
  const [failure, setFailure] = useState<{ message: string; hint: boolean }>();
  const [waiting, setWaiting] = useState(false);

  async function ask() {
    setWaiting(true);
    setFailure(undefined);
    setAnswer(undefined);
    try {
      setAnswer(await explain(circuit));
    } catch (e) {
      // A timeout or lost connection has no message worth showing.
      const message = e instanceof ApiError ? e.message : "No answer came back in time.";
      setFailure({ message, hint: needsHint(e) });
    } finally {
      setWaiting(false);
    }
  }

  return (
    <section className="explain" aria-label="AI explanation">
      <button onClick={ask} disabled={waiting}>{waiting ? "Asking…" : "Explain this result (AI)"}</button>{" "}
      <strong className="age">For users 18 and over</strong>
      <small>
        Sends the circuit and its results to Google. Do not type personal details anywhere in it,
        such as your name or ID number.
      </small>
      {failure && <p className="error" role="alert">{failure.message}</p>}
      {failure?.hint && (
        <div className="hint" role="status">
          <strong>Hint (not AI)</strong>
          <p>{HINT}</p>
        </div>
      )}
      {answer && (
        <div className="answer" role="status">
          <strong>AI answer ({answer.model}). It can be wrong: check it against the readings.</strong>
          <p>{answer.text}</p>
        </div>
      )}
    </section>
  );
}
