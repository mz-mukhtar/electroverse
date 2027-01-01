// The circuit diagrams of the induction motor experiments, the torque-slip
// curve and a look at the rotor.

import { Box, Coil, Dot, Figure, Machine, Meter, Resistor, Switch, Terminal, Text, Wire } from "./draw";
import { at, breakdown } from "./induction";
import { INDUCTION as M } from "./ratings";
import type { Drawn } from "./transformerDiagrams";
import type { Row } from "./bench";

/** Three lines drawn as one, with the three strokes that say so. */
const Three = ({ x1, x2, y }: { x1: number; x2: number; y: number }) => (
  <g>
    <Wire at={`${x1},${y} ${x2},${y}`} />
    <Wire at={`${x1 + 8},${y + 7} ${x1 + 14},${y - 7}`} />
    <Wire at={`${x1 + 13},${y + 7} ${x1 + 19},${y - 7}`} />
    <Wire at={`${x1 + 18},${y + 7} ${x1 + 24},${y - 7}`} />
  </g>
);

/** A voltmeter hanging from the lines: across them, not in them. */
const Across = ({ x, y }: { x: number; y: number }) => (
  <g>
    <Dot x={x} y={y} />
    <Wire at={`${x},${y} ${x},${y + 48}`} />
    <Meter x={x} y={y + 48} is="V" />
  </g>
);

/** The motor, and what is on its slip rings. */
function Motor({ x, y, rings, external }: { x: number; y: number; rings: "shorted" | "open" | "resistors"; external?: string }) {
  return (
    <g>
      <Machine x={x} y={y} is="M 3~" />
      {[-14, 0, 14].map((d) => <Wire key={d} at={`${x + d},${y + 31} ${x + d},${y + 62}`} />)}
      {rings === "shorted" && <Wire at={`${x - 14},${y + 62} ${x + 14},${y + 62}`} />}
      {rings === "open" && [-14, 0, 14].map((d) => <Terminal key={d} x={x + d} y={y + 62} />)}
      {rings === "resistors" && (
        <>
          {[-14, 0, 14].map((d) => <Resistor key={d} x={x + d} y={y + 62} length={44} />)}
          <Wire at={`${x - 14},${y + 106} ${x + 14},${y + 106}`} />
        </>
      )}
      <Text x={x} y={y + (rings === "resistors" ? 124 : 82)}>{external ?? (rings === "open" ? "slip rings open" : rings === "shorted" ? "slip rings shorted" : "")}</Text>
    </g>
  );
}

function Explorer({ values }: Drawn) {
  return (
    <Figure width={480} height={200} label="Motor on a variac, with resistance in its rotor circuit and a driving machine on its shaft">
      <Box x={10} y={35} w={76} h={50} label={["3-phase", "variac"]} />
      <Three x1={86} x2={216} y={60} />
      <Meter x={130} y={60} is="A" />
      <Meter x={180} y={60} is="W" />
      <Motor x={250} y={60} rings={values.rext > 0 ? "resistors" : "shorted"} external={values.rext > 0 ? `${values.rext} Ω per phase` : undefined} />
      <Wire at="284,60 360,60" />
      <Wire at="284,66 360,66" />
      <Box x={360} y={35} w={100} h={56} label={["Driving", "machine"]} />
    </Figure>
  );
}

const STATOR_STARTS: Record<string, string> = {
  dol: "Direct on line", stardelta: "Star-delta switch", auto65: "Auto-transformer 65 %", auto80: "Auto-transformer 80 %",
  reactor: "Reactor in the stator lines", rotor: "Resistance in the rotor circuit",
};

function Starting({ options, toggles, powered }: Drawn) {
  const method = options.method;
  const run = !!toggles[`run-${method}`];
  const device = method === "stardelta" ? ["Star-delta", run ? "at Δ" : "at Y"]
    : method === "auto65" || method === "auto80" ? (run ? ["bypassed"] : ["Auto-trafo", method === "auto65" ? "65 %" : "80 %"])
    : method === "reactor" ? (run ? ["shorted out"] : ["Reactor", `${M.start.reactor} Ω`])
    : undefined;
  return (
    <Figure width={500} height={200} label={`${STATOR_STARTS[method]}: supply, switch SW1, ammeters and the motor`}>
      <Box x={6} y={35} w={72} h={50} label={["380 V", "3-phase"]} />
      <Three x1={78} x2={108} y={60} />
      <Switch x={108} y={60} closed={powered} name="SW1" />
      <Wire at="138,60 376,60" />
      <Meter x={165} y={60} is="A" />
      <Text x={165} y={34}>supply</Text>
      {device && <Box x={200} y={36} w={92} h={48} label={device} />}
      <Meter x={325} y={60} is="A" />
      <Text x={325} y={34}>motor</Text>
      <Motor x={410} y={60} rings={method === "rotor" && !run ? "resistors" : "shorted"}
             external={method === "rotor" && !run ? `${M.start.rotorResistance} Ω` : undefined} />
    </Figure>
  );
}

/** The delta stator, with DC across two of its lines. */
function Delta({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <Wire at={`${x},${y} ${x - 50},${y + 90} ${x + 50},${y + 90} ${x},${y}`} />
      <rect className="m-part" x={x - 32} y={y + 30} width="14" height="34" transform={`rotate(29 ${x - 25} ${y + 47})`} />
      <rect className="m-part" x={x + 18} y={y + 30} width="14" height="34" transform={`rotate(-29 ${x + 25} ${y + 47})`} />
      <rect className="m-part" x={x - 17} y={y + 83} width="34" height="14" />
      <Terminal x={x} y={y} />
      <Terminal x={x - 50} y={y + 90} />
      <Terminal x={x + 50} y={y + 90} />
    </g>
  );
}

function Tests({ part, options }: Drawn) {
  if (part === "terminals") {
    const [first, second] = [Number(options.first), Number(options.second)];
    const series = options.test === "series";
    const x = (t: number) => 60 + (t - 1) * 62;
    return (
      <Figure width={440} height={230} label={series
        ? `Terminals ${first} and ${second} joined, a supply on the other ends of their windings and a voltmeter on the third winding`
        : `A supply and a voltmeter in series between terminals ${first} and ${second}`}
              caption={series ? "The supply is on the other ends of the two joined windings; the voltmeter on the third." : "Which terminals belong together is for you to find."}>
        <rect className="m-part" x="30" y="40" width="370" height="60" rx="6" />
        <Text x={215} y={28}>Terminal box of the motor</Text>
        {[1, 2, 3, 4, 5, 6].map((t) => <g key={t}><Terminal x={x(t)} y={80} /><Text x={x(t)} y={62}>{t}</Text></g>)}
        {series ? (
          <>
            {first !== second && <Wire at={`${x(first)},84 ${x(first)},94 ${x(second)},94 ${x(second)},84`} />}
            <Box x={60} y={150} w={120} h={44} label={[`${M.probe} V a.c.`, "other two ends"]} />
            <Wire at="90,150 90,100" dashed />
            <Wire at="150,150 150,100" dashed />
            <Meter x={300} y={165} is="V" />
            <Wire at="286,165 260,165 260,100" dashed />
            <Wire at="314,165 340,165 340,100" dashed />
            <Text x={300} y={200}>third winding</Text>
          </>
        ) : (
          <>
            <Wire at={`${x(first)},84 ${x(first)},140 45,140 45,190 141,190`} />
            <Meter x={155} y={190} is="V" />
            <Wire at="169,190 220,190" />
            <Box x={220} y={168} w={80} h={44} label={[`${M.probe} V`, "supply"]} />
            <Wire at={`300,190 415,190 415,120 ${x(second)},120 ${x(second)},84`} />
          </>
        )}
      </Figure>
    );
  }
  if (part === "resistance") {
    const stator = options.winding === "stator";
    return (
      <Figure width={440} height={220} label={stator ? "DC supply across two lines of the delta stator, with an ammeter and a voltmeter" : "DC supply across two slip rings of the star rotor, with an ammeter and a voltmeter"}>
        <Box x={10} y={60} w={74} h={100} label={["DC", "supply"]} />
        <Meter x={140} y={75} is="A" />
        <Wire at="84,75 126,75" />
        <Wire at="200,75 200,145" />
        <Meter x={200} y={110} is="V" />
        <Dot x={200} y={75} />
        <Dot x={200} y={145} />
        {stator ? (
          <>
            <Wire at="154,75 270,75 270,55 350,55" />
            <Wire at="84,145 300,145" />
            <Delta x={350} y={55} />
            <Text x={350} y={180}>stator, delta</Text>
          </>
        ) : (
          <>
            <Wire at="154,75 300,75" />
            <Wire at="84,145 300,145" />
            <Coil x={300} y={75} length={35} />
            <Coil x={300} y={110} length={35} />
            <Dot x={300} y={110} />
            <Coil x={300} y={110} length={60} across />
            <Terminal x={360} y={110} />
            <Text x={340} y={180}>rotor, star</Text>
          </>
        )}
      </Figure>
    );
  }
  return (
    <Figure width={430} height={190} label="Variac on the stator, voltmeters between the open slip rings">
      <Box x={10} y={35} w={76} h={50} label={["3-phase", "variac"]} />
      <Three x1={86} x2={216} y={60} />
      <Across x={165} y={60} />
      <Motor x={250} y={60} rings="open" external="V12, V23, V31" />
    </Figure>
  );
}

function Performance({ part, toggles }: Drawn) {
  const load = part === "load";
  return (
    <Figure width={load ? 640 : 440} height={load ? 230 : 200}
            label={part === "noload" ? "No-load test circuit" : part === "blocked" ? "Blocked-rotor test circuit" : "Load test: the motor drives a DC generator with a load"}>
      <Box x={6} y={35} w={72} h={50} label={["3-phase", "variac"]} />
      <Three x1={78} x2={228} y={60} />
      <Meter x={122} y={60} is="A" />
      <Meter x={160} y={60} is="W1" />
      <Meter x={196} y={60} is="W2" />
      <Across x={100} y={60} />
      <Motor x={262} y={60} rings="shorted" external={part === "blocked" ? "rotor held" : load ? "motor" : undefined} />
      {load && (
        <>
          {/* The shaft to the generator, and the generator's two leads. */}
          <Wire at="296,57 340,57" />
          <Wire at="296,63 340,63" />
          <Machine x={374} y={60} is="G" />
          <Wire at="408,60 490,60" />
          <Wire at="374,94 374,200 600,200" />
          {/* Its shunt field, with the field ammeter. */}
          <Wire at="430,60 430,90" />
          <Dot x={430} y={60} />
          <Meter x={430} y={104} is="If" />
          <Coil x={430} y={118} length={60} />
          <Text x={420} y={152} anchor="end">field</Text>
          <Wire at="430,178 430,200" />
          <Dot x={430} y={200} />
          <Wire at="476,60 476,200" />
          <Dot x={476} y={60} />
          <Dot x={476} y={200} />
          <Meter x={476} y={130} is="V" />
          <Meter x={510} y={60} is="A" />
          <Wire at="524,60 536,60" />
          <Switch x={536} y={60} closed={!!toggles.sw2} name="SW2" />
          <Wire at="566,60 600,60 600,90" />
          <Resistor x={600} y={90} length={80} label="RL" />
          <Wire at="600,170 600,200" />
        </>
      )}
    </Figure>
  );
}

export function InductionDiagram({ experiment, ...drawn }: Drawn & { experiment: string }) {
  if (experiment === "machines-5") return <Explorer {...drawn} />;
  if (experiment === "machines-6") return <Tests {...drawn} />;
  if (experiment === "machines-7") return <Starting {...drawn} />;
  return <Performance {...drawn} />;
}

/** Torque against slip, from braking on the left to generating on the right, with the student's points. */
export function TorqueSlip({ v, rext, slip, rows }: { v: number; rext: number; slip?: number; rows: Row[] }) {
  const volts = v > 0 ? v : M.v;
  const curve = Array.from({ length: 301 }, (_, i) => 2 - i / 100).map((s) => [s, at(volts, s, rext).torque] as const);
  const recorded = rows.map((r) => [Number(r.data.s), Number(r.data.torque)] as const);
  const values = [...curve, ...recorded].map((p) => p[1]);
  const top = Math.max(...values, 1) * 1.08, bottom = Math.min(...values, -1) * 1.08;
  const W = 460, H = 270, LEFT = 46, RIGHT = 10, TOP = 22, BOTTOM = 34;
  const sx = (s: number) => LEFT + ((2 - s) / 3) * (W - LEFT - RIGHT);
  const sy = (t: number) => TOP + ((top - t) / (top - bottom)) * (H - TOP - BOTTOM);
  const step = 10 ** Math.floor(Math.log10((top - bottom) / 3));
  const every = step * ([1, 2, 5, 10].find((m) => m * step >= (top - bottom) / 5) ?? 10);
  const marks = [];
  for (let t = Math.ceil(bottom / every) * every; t <= top; t += every) marks.push(Number(t.toPrecision(6)));
  const most = breakdown(volts, rext);
  return (
    <figure className="m-points torque-slip">
      <figcaption>Torque against slip at {Math.round(volts)} V{v > 0 ? "" : " (the rated voltage)"}, from the equivalent circuit</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Torque against slip. Braking from slip 2 to 1, motoring from 1 to 0, generating below 0. Greatest motoring torque ${most.torque.toFixed(1)} Nm at slip ${most.s.toFixed(3)}.`}>
        {([["Braking", 2, 1], ["Motoring", 1, 0], ["Generating", 0, -1]] as const).map(([name, from, to]) => (
          <g key={name}>
            <line className="m-axis" x1={sx(to)} x2={sx(to)} y1={TOP - 14} y2={H - BOTTOM} />
            <text x={(sx(from) + sx(to)) / 2} y={TOP - 8} textAnchor="middle">{name}</text>
          </g>
        ))}
        {marks.map((t) => (
          <g key={t}>
            <line className={t === 0 ? "m-axis" : "m-grid"} x1={LEFT} x2={W - RIGHT} y1={sy(t)} y2={sy(t)} />
            <text x={LEFT - 6} y={sy(t) + 4} textAnchor="end">{t}</text>
          </g>
        ))}
        {[2, 1.5, 1, 0.5, 0, -0.5, -1].map((s) => <text key={s} x={sx(s)} y={H - BOTTOM + 14} textAnchor="middle">{s}</text>)}
        <text x={(LEFT + W - RIGHT) / 2} y={H - 4} textAnchor="middle">Slip (speed rises to the right)</text>
        <text x={11} y={(TOP + H - BOTTOM) / 2} textAnchor="middle" transform={`rotate(-90 11 ${(TOP + H - BOTTOM) / 2})`}>Torque (Nm)</text>
        <polyline className="m-curve" points={curve.map(([s, t]) => `${sx(s).toFixed(1)},${sy(t).toFixed(1)}`).join(" ")} />
        <g className="m-s0">{recorded.map(([s, t], i) => <circle key={i} cx={sx(s)} cy={sy(t)} r="3.5" />)}</g>
        {slip !== undefined && <g className="m-s1"><circle cx={sx(slip)} cy={sy(at(volts, slip, rext).torque)} r="5" /></g>}
      </svg>
    </figure>
  );
}

/** What is seen with the end shield off. */
export const Rotor = () => (
  <details className="m-nameplate">
    <summary>Look at the rotor</summary>
    <figure className="m-schematic">
      <svg viewBox="0 0 320 130" role="img" aria-label="A rotor with insulated windings in its slots and three rings on the shaft, with a brush resting on each">
        <path className="m-wire" d="M10 65H40M190 65H310" />
        <rect className="m-part" x="40" y="25" width="150" height="80" rx="6" />
        {[40, 55, 70, 85].map((y) => <path key={y} className="m-wire" d={`M52 ${y}h126q14 7 0 14h-126q-14 -7 0 -14`} />)}
        {[214, 242, 270].map((x) => (
          <g key={x}>
            <rect className="m-part" x={x} y="45" width="14" height="40" />
            <rect className="m-part" x={x + 1} y="22" width="12" height="20" />
            <path className="m-wire" d={`M${x + 7} 22V8`} />
          </g>
        ))}
        <path className="m-wire" d="M190 55H214M190 65H242M190 75H270" />
      </svg>
      <figcaption>Insulated coils in the slots, three rings on the shaft, a brush on each.</figcaption>
    </figure>
  </details>
);
