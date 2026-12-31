// Saves shortly after each change, one request at a time, each naming the
// revision it was based on.

import { canonical } from "./board";
import { ApiError } from "./simulate";

export type SaveState =
  | { status: "saved" | "saving" }
  | { status: "failed"; message: string; code: number }
  /** The server holds a newer revision: nothing more is sent from here. */
  | { status: "conflict" };

export function autosaver<T>({ initial, revision, save, onState, delay = 800, retry = 5000 }: {
  initial: T;
  revision: number;
  /** Resolves to the new revision. */
  save: (content: T, revision: number) => Promise<number>;
  onState: (state: SaveState) => void;
  delay?: number;
  /** How long after a failure that may pass, such as a lost connection, to try again. */
  retry?: number;
}) {
  let kept = canonical(initial);
  let saved = initial;
  let latest = initial;
  let based = revision;
  let conflict = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | undefined;

  const dirty = () => canonical(latest) !== kept;
  const later = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => void send(), ms);
  };

  function send(): Promise<void> {
    clearTimeout(timer);
    running ??= (async () => {
      while (dirty() && !conflict) {
        const content = latest;
        onState({ status: "saving" });
        try {
          based = await save(content, based);
          kept = canonical(content);
          saved = content;
        } catch (e) {
          const code = e instanceof ApiError ? e.status : 0;
          if (code === 409) {
            conflict = true;
            onState({ status: "conflict" });
          } else {
            onState({ status: "failed", message: e instanceof ApiError ? e.message : "The server could not be reached.", code });
            if (!code || code >= 500) later(retry);
          }
          return;
        }
      }
      if (!conflict) onState({ status: "saved" });
    })().finally(() => { running = undefined; });
    return running;
  }

  return {
    change(content: T) {
      latest = content;
      if (conflict) return;
      if (!dirty()) {
        clearTimeout(timer);
        if (!running) onState({ status: "saved" });
        return;
      }
      onState({ status: "saving" });
      later(delay);
    },
    /** Saves now. True if the server then has everything. */
    async flush(): Promise<boolean> {
      await send();
      return !dirty() && !conflict;
    },
    get revision() {
      return based;
    },
    /** What the server was last known to have, and what is here now. */
    get contents() {
      return { saved, latest };
    },
    get unsaved() {
      return dirty();
    },
  };
}

export type Autosaver<T> = ReturnType<typeof autosaver<T>>;
