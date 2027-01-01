// The DC machine: its magnetisation curve, and from it the generator and motor.

import { DC } from "./ratings";

/** The rising branch of the magnetisation curve at rated speed. */
export const rising = (field: number) => DC.mag.e0 + (DC.mag.es * Math.max(0, field)) / (DC.mag.k + Math.max(0, field));

/** The EMF at a speed, on the rising branch. */
export const emf = (field: number, rpm: number = DC.rpm) => rising(field) * (rpm / DC.rpm);
