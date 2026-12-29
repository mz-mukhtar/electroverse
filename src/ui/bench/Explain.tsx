import { useState } from "react";
import type { Circuit } from "../../core/circuit";
import { explain } from "../../core/simulate";

/** An AI explanation of the result on screen. Remounted when the circuit changes. */
export function Explain({ circuit }: { circuit: Circuit }) {
  const [answer, setAnswer] = useState<{ text: string; model: string }>();
  const [error, setError] = useState<string>();
  const [waiting, setWaiting] = useState(false);

  async function ask() {
    setWaiting(true);
    setError(undefined);
    try {
      setAnswer(await explain(circuit));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setWaiting(false);
    }
  }

  return (
    <section className="explain" aria-label="AI explanation">
      <button onClick={ask} disabled={waiting}>{waiting ? "Asking… this can take a minute" : "Explain this result (AI)"}</button>
      <small>
        Sends the circuit and its results to Google. Do not type personal details anywhere in it,
        such as your name or ID number.
      </small>
      {error && <p className="error" role="alert">{error}</p>}
      {answer && (
        <div className="answer" role="status">
          <strong>AI answer ({answer.model}). It can be wrong: check it against the readings.</strong>
          <p>{answer.text}</p>
        </div>
      )}
    </section>
  );
}
