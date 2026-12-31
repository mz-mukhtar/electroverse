// The one list of error codes, each with its help page. The server reads the
// same file (api/codes.py).

import list from "./errors.json";

export interface ErrorHelp {
  code: string;
  title: string;
  cause: string;
  fix: string;
  example: string;
}

export const ERRORS: ErrorHelp[] = list;

export const errorOf = (code?: string) => ERRORS.find((e) => e.code === code);
