// What the pages know from the server: who is signed in and whether Explain is on.
import { createContext } from "react";
import type { User } from "../core/account";

/** `user` is undefined until the server has answered, and null when nobody is signed in. */
export const SessionContext = createContext<{ user: User | null | undefined; setUser: (user: User | null) => void }>({
  user: undefined,
  setUser: () => {},
});

export const ExplainContext = createContext(false);
