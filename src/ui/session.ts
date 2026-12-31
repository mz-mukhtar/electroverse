// What the pages know from the server: who is signed in and what is switched on.
import { createContext } from "react";
import type { User } from "../core/account";
import type { Action } from "../core/attempts";

/** `user` is undefined until the server has answered, and null when nobody is signed in. */
export const SessionContext = createContext<{ user: User | null | undefined; setUser: (user: User | null) => void }>({
  user: undefined,
  setUser: () => {},
});

export const ExplainContext = createContext(false);

/** Whether this server keeps an attempt log at all. */
export const StudyContext = createContext(false);

/** Null while there is no log to send to: the server keeps none, or nobody is signed in. */
export const AttemptContext = createContext<((place: string, action: Action, codes: string[]) => void) | null>(null);
