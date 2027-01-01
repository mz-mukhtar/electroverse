// Every rating and parameter of the machines lab, and nowhere else.
//
// The AAiT "Electrical Machine Laboratory" manual gives no ratings, so all of
// these are assumed typical values. Replace them with the lab's own nameplates
// here; the unit tests in tests/machines*.test.ts state what the present
// values give, and will need the new figures.

/** Said on every machines screen and report. */
export const MODEL_NOTE = "Calculated model of a typical machine. These are not measurements.";

/** A running current above this share of the rated current opens the breaker. */
export const TRIP = 1.25;

/** Copper: resistance is proportional to 235 + temperature in °C. */
export const COPPER = 235;
export const ROOM = 25;
export const HOT = 75;

/** Single-phase transformer. Impedances are at 75 °C and 50 Hz, referred to the HV side. */
export const TRANSFORMER = {
  va: 1000,
  f: 50,
  /** HV and LV rated voltage. */
  v1: 220,
  v2: 110,
  /** HV and LV rated current. */
  i1: 4.55,
  i2: 9.09,
  r1: 0.85,
  x1: 1.2,
  r2: 0.85,
  x2: 1.2,
  /** Exciting branch, between the two series halves; the core is taken as linear. */
  rc: 2420,
  xm: 1045,
  /** Core loss at constant V/f: k1 f + k2 f². */
  core: { k1: 0.28, k2: 0.0024, fLow: 25, fHigh: 60 },
  /** DC resistance of each winding at 25 °C. */
  dc: { hv: 0.713, lv: 0.178 },
};

/** Line voltages on the nameplates of the transformer bank and in the group tests. */
export const BANK = { hvStar: 380, lvStar: 190, hvDelta: 220, lvDelta: 110 };

/** The two units run in parallel. Series impedance referred to HV; exciting branches left out. */
export const PARALLEL = {
  bus: 220,
  a: { r: 1.7, x: 2.4, ratio: [220, 110] as const },
  b: { r: 1.2, x: 3.0, equal: [220, 110] as const, tapped: [220, 112] as const },
  /** The load the expected sharing is quoted for, on the LV side. */
  load: 6.05,
};

/** Slip ring induction motor, delta stator, star rotor. Values per stator phase at 50 Hz. */
export const INDUCTION = {
  watts: 2200,
  v: 380,
  f: 50,
  poles: 4,
  i: 4.99,
  rpm: 1427,
  r1: 8.4,
  r2: 7.2,
  x1: 10.5,
  x2: 10.5,
  xm: 240,
  rc: 3900,
  /** Friction and windage, taken as constant. */
  mechanical: 60,
  /** A referred rotor resistance is this many times the real one. */
  rotorFactor: 4,
  /** Rated rotor current, per slip ring. */
  rotorI: 4.6,
  /** Stator resistance between two lines, measured at 25 °C. */
  r25Lines: 4.7,
  /** Voltage of the DC and AC test supply used to find the six terminals. */
  probe: 12,
  start: { taps: [0.65, 0.8], reactor: 8, rotorResistance: 5.4 },
};

/** DC machine, used as a generator and as a motor. */
export const DC = {
  v: 220,
  rpm: 1500,
  ia: 9,
  watts: 1700,
  /** Armature at 75 °C. */
  ra: 1.2,
  /** Series winding and shunt field winding at 75 °C. */
  rse: 0.15,
  rsh: 220,
  /** Field rheostat, from 0 to this. */
  rheostat: 600,
  brush: 2,
  /** Magnetisation at rated speed: e0 + es If / (k + If). */
  mag: { e0: 8, es: 340, k: 0.55 },
  /** The falling branch adds this × (1 − If / If_top) volts. */
  hysteresis: 6,
  /** Armature reaction takes this much field current away for each armature ampere. */
  reaction: 0.004,
  /** The series winding adds or removes this much for each armature ampere. */
  series: 0.015,
  /** Separate field current that gives rated voltage with no load. */
  fieldRated: 0.934,
  /** Whole shunt field circuit that does the same self-excited. */
  fieldCircuit: 231,
  /** Motor field current that gives rated speed at the no-load armature current. */
  fieldMotor: 0.883,
  noLoadIa: 0.55,
  /** Friction and windage of the motor at rated speed; the rest of the no-load loss is in the iron. */
  mechanical: 60,
  /** Resistance added to the armature for the rheostatic characteristic. */
  extraArmature: 5,
  /** The largest starting current allowed: twice the rated one. The manual gives no figure. */
  startLimit: 18,
  overspeed: 2000,
};

/** The two generators run in parallel: internal resistances; no brush drop in that experiment. */
export const DC_PARALLEL = { r1: 1.2, r2: 1.4, emf: 230 };

/** The DC generator that loads the induction motor. */
export const LOAD_GENERATOR = { ra: 1.2, field: 220, mechanical: 80 };
