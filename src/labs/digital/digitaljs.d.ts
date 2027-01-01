// The parts of DigitalJS and 3vl that are used here; neither ships types.

declare module "3vl" {
  export class Vector3vl {
    static fromBin(bits: string, length?: number): Vector3vl;
    toBin(): string;
  }
}

declare module "digitaljs" {
  import type { Vector3vl } from "3vl";

  export class HeadlessCircuit {
    constructor(circuit: unknown);
    setInput(id: string, value: Vector3vl): void;
    getOutput(id: string): Vector3vl;
    updateGates(): Promise<number>;
    get hasPendingEvents(): boolean;
    on(event: string, handler: () => void): void;
    shutdown(): void;
  }

  /** The drawn, clickable version. Only the browser build has it. */
  export class Circuit extends HeadlessCircuit {
    displayOn(element: HTMLElement): { remove(): void };
    start(): void;
    /** The switches: each one's id and what it puts out. */
    getInputCells(): { id: string | number; get(name: "outputSignals"): { out: { toBin(): string } } }[];
  }
}

declare module "jquery" {
  const jquery: unknown;
  export default jquery;
}
