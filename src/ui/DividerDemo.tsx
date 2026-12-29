import { useEffect, useState } from "react";
import type { Circuit } from "../core/circuit";
import { simulate } from "../core/simulate";
import data from "../labs/divider/voltage-divider.json";

const CIRCUIT = data.setups[0].circuit as Circuit;
const valueOf = (id: string) => (CIRCUIT.parts.find((p) => p.id === id) as { value: number }).value;
const VOLTS = valueOf("V1");
const R1 = valueOf("R1");
const kilo = (ohms: number) => `${(ohms / 1000).toFixed(1)} kΩ`;

/**
 * The voltage divider on the home page. The reading comes from the simulator
 * on the server, asked shortly after the slider stops moving.
 */
export function DividerDemo() {
  const [r2, setR2] = useState(valueOf("R2"));
  const [reading, setReading] = useState<{ r2: number; volts: number }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const parts = CIRCUIT.parts.map((p) => (p.id === "R2" ? { ...p, value: r2 } : p)) as Circuit["parts"];
        const result = await simulate({ ...CIRCUIT, parts });
        if (stale || result.type !== "op") return;
        setReading({ r2, volts: result.terminals["R2.a"] - result.terminals["R2.b"] });
        setFailed(false);
      } catch {
        if (!stale) setFailed(true);
      }
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [r2]);

  // A reading for another resistance is not shown as this one's.
  const shown = !failed && reading?.r2 === r2 ? `${reading.volts.toFixed(3)} V` : failed ? "—" : "…";

  return (
    <section className="demo" aria-label="Voltage divider">
      <div className="head">
        <strong>Voltage divider</strong>
        <span>Move the slider and watch the meter</span>
      </div>
      <svg viewBox="0 0 560 270" role="img"
           aria-label="A source across two resistors in series, with a voltmeter across the lower resistor">
        <g className="wires">
          <path className="lead" d="M80 110V36H270V52" />
          <path d="M80 162V236H270V220M270 120V152" />
          <path className="lead" d="M270 136H430V152" />
          <path d="M430 204V236H270" />
          <circle cx="80" cy="136" r="26" />
          <rect x="256" y="52" width="28" height="68" />
          <rect className="changing" x="256" y="152" width="28" height="68" />
          <circle cx="430" cy="178" r="26" />
          <path d="M270 236v10M252 246h36M259 254h22M266 262h8" />
        </g>
        <g className="dots"><circle cx="270" cy="136" r="5" /><circle cx="270" cy="236" r="5" /></g>
        <g className="words">
          <text x="80" y="131" textAnchor="middle">+</text>
          <text x="80" y="154" textAnchor="middle">−</text>
          <text x="430" y="185" textAnchor="middle" className="big">V</text>
          <text x="42" y="141" textAnchor="end">{VOLTS} V</text>
          <text x="298" y="91">R1 = {kilo(R1)}</text>
          <text x="298" y="192" className="changing">R2 = {kilo(r2)}</text>
        </g>
        <rect className="pill" x="462" y="160" width="94" height="36" rx="4" />
        <text className="value" x="509" y="185" textAnchor="middle">{shown}</text>
      </svg>
      <label>
        Resistance of R2
        <input type="range" min={100} max={5000} step={100} value={r2} aria-valuetext={kilo(r2)}
               onChange={(e) => setR2(Number(e.target.value))} />
      </label>
      <p className="working" role="status">
        {failed
          ? "The simulator is not reachable."
          : <>Vout = {VOLTS} V × {kilo(r2)} / ({kilo(R1)} + {kilo(r2)}). The simulator reads {shown}</>}
      </p>
    </section>
  );
}
