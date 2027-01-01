// The digital lab's logic as DigitalJS circuits: data only, so that the lab's
// metadata can be loaded without loading DigitalJS.

export interface LogicCircuit {
  devices: Record<string, Record<string, unknown>>;
  connectors: { from: { id: string; port: string }; to: { id: string; port: string } }[];
  subcircuits: Record<string, never>;
}

export interface LogicSetup {
  id: string;
  title: string;
  steps: string[];
  /** Ids of the Button devices, most significant first in tables. */
  inputs: string[];
  outputs: string[];
  circuit: LogicCircuit;
}

const NAMES: Record<string, string> = { nQ: "not Q", joined: "joined: not A", held: "held: not A" };
/** What a signal is called in a table. */
export const signalName = (id: string) => NAMES[id] ?? id;

const input = (label: string) => ({ type: "Button", net: label, label });
const output = (label: string, bits = 1) => ({ type: "Lamp", net: label, label, bits });
const gate = (type: string, label: string) => ({ type, label });
const wire = (from: string, to: string) => {
  const [a, aPort] = from.split(".");
  const [b, bPort] = to.split(".");
  return { from: { id: a, port: aPort }, to: { id: b, port: bPort } };
};
const circuit = (devices: LogicCircuit["devices"], wires: [string, string][]): LogicCircuit => ({
  devices,
  connectors: wires.map(([a, b]) => wire(a, b)),
  subcircuits: {},
});

export const NAND: LogicSetup = {
  id: "nand",
  title: "NAND gate and inverters",
  steps: [
    "Click the inputs and try all four combinations.",
    "A NAND gate makes an inverter in two ways (figure 1): join its inputs, or hold one input at 1.",
  ],
  inputs: ["A", "B"],
  outputs: ["Y", "joined", "held"],
  circuit: circuit(
    {
      A: input("A"), B: input("B"), one: { type: "Constant", label: "1", constant: "1" },
      g1: gate("Nand", "7400"), g2: gate("Nand", "inputs joined"), g3: gate("Nand", "one input at 1"),
      Y: output("Y"), joined: output("joined"), held: output("held"),
    },
    [["A.out", "g1.in1"], ["B.out", "g1.in2"], ["g1.out", "Y.in"],
     ["A.out", "g2.in1"], ["A.out", "g2.in2"], ["g2.out", "joined.in"],
     ["A.out", "g3.in1"], ["one.out", "g3.in2"], ["g3.out", "held.in"]],
  ),
};

export const LATCH: LogicSetup = {
  id: "latch",
  title: "Bistable (R-S flip-flop)",
  steps: [
    "Two NAND gates feed each other. S and R are active low: a 0 on S sets Q, a 0 on R resets it, and 1 1 holds.",
    "Do not apply 0 to both. Both outputs then read 1, and which way a real pair falls when released cannot be predicted.",
  ],
  inputs: ["S", "R"],
  outputs: ["Q", "nQ"],
  circuit: circuit(
    { S: input("S"), R: input("R"), g1: gate("Nand", "G1"), g2: gate("Nand", "G2"), Q: output("Q"), nQ: output("nQ") },
    [["S.out", "g1.in1"], ["g2.out", "g1.in2"], ["R.out", "g2.in2"], ["g1.out", "g2.in1"],
     ["g1.out", "Q.in"], ["g2.out", "nQ.in"]],
  ),
};

export const DFF: LogicSetup = {
  id: "dff",
  title: "D flip-flop (7474)",
  steps: [
    "Q takes the value of D when CLK rises from 0 to 1, and holds it otherwise.",
    "PRE and CLR are active low and act at once, without the clock. Keep both at 1 for normal use.",
    "With PRE and CLR both at 0, a real 7474 drives Q and nQ high; the state after releasing both together is not predictable.",
  ],
  inputs: ["PRE", "CLR", "D", "CLK"],
  outputs: ["Q", "nQ"],
  circuit: circuit(
    {
      PRE: input("PRE"), CLR: input("CLR"), D: input("D"), CLK: input("CLK"),
      ff: { type: "Dff", label: "7474", bits: 1, initial: "0", polarity: { clock: true, set: false, clr: false } },
      notPre: gate("Not", "not PRE"), notClr: gate("Not", "not CLR"), inv: gate("Not", "not Q"),
      orQ: gate("Or", "Q"), orN: gate("Or", "nQ"), Q: output("Q"), nQ: output("nQ"),
    },
    [["D.out", "ff.in"], ["CLK.out", "ff.clk"], ["PRE.out", "ff.set"], ["CLR.out", "ff.clr"],
     ["PRE.out", "notPre.in"], ["CLR.out", "notClr.in"], ["ff.out", "inv.in"],
     ["ff.out", "orQ.in1"], ["notPre.out", "orQ.in2"], ["inv.out", "orN.in1"], ["notClr.out", "orN.in2"],
     ["orQ.out", "Q.in"], ["orN.out", "nQ.in"]],
  ),
};

export const DIVIDER: LogicSetup = {
  id: "divider",
  title: "Frequency divider",
  steps: [
    "The inverted output is fed back to D (figure 5), so Q changes on every rising edge of VIN.",
    "Click VIN on and off and count: Q completes one cycle for every two of VIN.",
  ],
  inputs: ["VIN"],
  outputs: ["Q"],
  circuit: circuit(
    {
      VIN: input("VIN"), inv: gate("Not", "not Q"),
      ff: { type: "Dff", label: "7474", bits: 1, initial: "0", polarity: { clock: true } },
      Q: output("Q"),
    },
    [["VIN.out", "ff.clk"], ["ff.out", "inv.in"], ["inv.out", "ff.in"], ["ff.out", "Q.in"]],
  ),
};

export const V2 = [NAND, LATCH, DFF, DIVIDER];

/** A 4-bit binary counter, standing in for the 4029 the manual names. */
export const COUNTER: LogicSetup = {
  id: "counter",
  title: "Counter",
  steps: ["Click CLK on and off to count, or set RESET to 1 to clear the counter."],
  inputs: ["RESET", "CLK"],
  outputs: ["count"],
  circuit: circuit(
    {
      RESET: input("RESET"), CLK: input("CLK"),
      one: { type: "Constant", label: "1", constant: "0001" },
      add: { type: "Addition", label: "+1", bits: { in1: 4, in2: 4, out: 4 }, signed: { in1: false, in2: false } },
      ff: { type: "Dff", label: "4029", bits: 4, initial: "0000", polarity: { clock: true, arst: true }, arst_value: "0000" },
      count: output("count", 4),
    },
    [["CLK.out", "ff.clk"], ["RESET.out", "ff.arst"], ["ff.out", "add.in1"], ["one.out", "add.in2"],
     ["add.out", "ff.in"], ["ff.out", "count.in"]],
  ),
};
