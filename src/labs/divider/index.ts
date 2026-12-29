import type { Lab } from "../../core/experiment";
import { experiment, View } from "./View";

export const id = "divider";
export const title = "Voltage divider";
export const experiments = [experiment];
export { View };

export default { id, title, experiments, View } satisfies Lab;
