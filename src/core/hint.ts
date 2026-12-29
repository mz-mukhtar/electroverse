import { ApiError } from "./simulate";

/** Shown when there is no AI answer. Fixed text: it does not depend on the circuit. */
export const HINT =
  "Check the sign and unit of each reading. Add the voltages around a loop (Kirchhoff's voltage law) " +
  "and the currents at a node (Kirchhoff's current law), then compare with your own calculation. " +
  "If a reading surprises you, check the wiring, the ground and the part values.";

/** True if the service failed or was too slow, rather than refusing this request. */
export const needsHint = (error: unknown) => !(error instanceof ApiError) || error.status >= 500;
