/** A short exercise on an instrument's panel. */
export interface Task<State> {
  text: string;
  /** True once it is done, or what is wrong so far. */
  check: (state: State) => true | string;
}
