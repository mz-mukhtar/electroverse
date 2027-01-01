// The circuit diagrams and pictures of the four transformer experiments.

import { format } from "../../core/units";
import type { Options, Toggles, Values } from "./bench";
import { Box, Coil, Dot, Figure, Meter, Resistor, Switch, Terminal, Text, Wire } from "./draw";
import { BANK, TRANSFORMER as T } from "./ratings";
import { connectionOf, familyOf, groupName, terminals } from "./transformer";
import { groupOn } from "./transformerBench";

export interface Drawn {
  part: string;
  options: Options;
  values: Values;
  toggles: Toggles;
  seed: number;
  powered: boolean;
}

/** One two-winding unit on test, the supplied winding on the left. */
function Unit({ source, primary, secondary, end, ammeter = true, v2, label }: {
  source: string; primary: string; secondary: string; end: "open" | "short" | "load"; ammeter?: boolean; v2?: boolean; label?: string;
}) {
  return (
    <>
      <Box x={10} y={55} w={74} h={130} label={source.split("\n")} />
      <Wire at="84,70 260,70" />
      <Wire at="84,170 260,170" />
      {ammeter && <Meter x={115} y={70} is="A" />}
      <Wire at="165,84 165,170" dashed />
      <Meter x={165} y={70} is="W" />
      <Dot x={165} y={170} />
      <Wire at="215,70 215,170" />
      <Dot x={215} y={70} />
      <Dot x={215} y={170} />
      <Meter x={215} y={120} is="V" />
      <Coil x={260} y={70} length={100} />
      <Text x={260} y={196}>{primary}</Text>
      <Wire at="287,66 287,174" />
      <Wire at="294,66 294,174" />
      <Coil x={321} y={70} length={100} flip />
      <Text x={321} y={48}>{secondary}</Text>
      {end === "open" && (v2 ? (
        <>
          <Wire at="321,70 380,70 380,170 321,170" />
          <Meter x={380} y={120} is="V" />
        </>
      ) : (
        <>
          <Wire at="321,70 370,70" />
          <Wire at="321,170 370,170" />
          <Terminal x={370} y={70} />
          <Terminal x={370} y={170} />
          <Text x={382} y={124} anchor="start">open</Text>
        </>
      ))}
      {end === "short" && (
        <>
          <Wire at="321,70 380,70 380,170 321,170" />
          <Text x={390} y={124} anchor="start">shorted</Text>
        </>
      )}
      {end === "load" && (
        <>
          <Wire at="321,70 470,70 470,90" />
          <Wire at="470,150 470,170 321,170" />
          <Meter x={355} y={70} is="A" />
          <Wire at="405,70 405,170" />
          <Dot x={405} y={70} />
          <Dot x={405} y={170} />
          <Meter x={405} y={120} is="V" />
          <Box x={430} y={90} w={80} h={60} label={label!.split("\n")} />
        </>
      )}
    </>
  );
}

function Single({ part, options }: Drawn) {
  const hv = options.side !== "lv";
  const windings = (side: boolean) => (side ? `HV ${T.v1} V` : `LV ${T.v2} V`);
  if (part === "resistance")
    return (
      <Figure width={420} height={210} label={`DC supply through an ammeter into the ${hv ? "high" : "low"} voltage winding, with a voltmeter across it`}>
        <Box x={10} y={55} w={74} h={130} label={["DC", "supply"]} />
        <Wire at="84,70 320,70" />
        <Wire at="84,170 320,170" />
        <Meter x={150} y={70} is="A" />
        <Wire at="240,70 240,170" />
        <Dot x={240} y={70} />
        <Dot x={240} y={170} />
        <Meter x={240} y={120} is="V" />
        <Coil x={320} y={70} length={100} />
        <Text x={320} y={48}>{windings(hv)}</Text>
      </Figure>
    );
  if (part === "core")
    return (
      <Figure width={440} height={210} label="Variable-frequency supply and wattmeter on the high voltage winding, low voltage winding open">
        <Unit source={"Variable\nfrequency\nsupply"} primary={windings(true)} secondary={windings(false)} end="open" ammeter={false} />
      </Figure>
    );
  const load = { r: "R", lag: "R + L\n0.7 lag", lead: "R + C\n0.7 lead" }[options.load] ?? "";
  return (
    <Figure width={part === "load" ? 525 : 440} height={210}
            label={part === "oc" ? "Open-circuit test circuit" : part === "sc" ? "Short-circuit test circuit" : "Load test circuit"}>
      <Unit source="Variac" primary={windings(part === "load" || hv)} secondary={windings(!(part === "load" || hv))}
            end={part === "oc" ? "open" : part === "sc" ? "short" : "load"} v2={part === "oc"} label={load} />
    </Figure>
  );
}

const PHASES = [150, 245, 340];

/** One side of the bank: three windings between y and y + 60, joined in star or delta. */
function Side({ y, winding, names }: { y: number; winding: "y" | "d"; names: string[] }) {
  return (
    <>
      {PHASES.map((x, k) => (
        <g key={x}>
          <Coil x={x} y={y} length={60} />
          <Terminal x={x} y={y} />
          <Text x={x - 10} y={y + 34} anchor="end">{names[k]}</Text>
        </g>
      ))}
      {winding === "y" ? (
        <>
          <Wire at={`150,${y + 60} 150,${y + 72} 340,${y + 72} 340,${y + 60}`} />
          <Wire at={`245,${y + 60} 245,${y + 72}`} />
          <Dot x={245} y={y + 72} />
        </>
      ) : (
        // The end of each winding to the start of the next.
        <>
          {[0, 1].map((k) => <Wire key={k} at={`${PHASES[k]},${y + 60} ${PHASES[k] + 48},${y + 60} ${PHASES[k] + 48},${y} ${PHASES[k + 1]},${y}`} />)}
          <Wire at={`340,${y + 60} 340,${y + 72} 124,${y + 72} 124,${y} 150,${y}`} />
        </>
      )}
    </>
  );
}

function Bank({ part, options }: Drawn) {
  const { primary, secondary } = connectionOf(options.conn);
  const end = part === "short" ? "short" : part === "load" ? "load" : "open";
  const lines = [28, 44, 60];
  return (
    <Figure width={500} height={310}
            label={`Transformer bank, ${primary === "y" ? "star" : "delta"} on the high voltage side and ${secondary === "y" ? "star" : "delta"} on the low`}>
      <Box x={6} y={16} w={56} h={56} label={["3-phase", "variac"]} />
      {lines.map((y, k) => (
        <g key={y}>
          <Wire at={`62,${y} ${PHASES[k]},${y} ${PHASES[k]},100`} />
          <Dot x={PHASES[k]} y={100} />
        </g>
      ))}
      {part !== "ratio" && (
        <>
          <Meter x={84} y={28} is="W1" />
          <Meter x={116} y={44} is="A" />
          <Meter x={84} y={60} is="W2" />
        </>
      )}
      <Text x={395} y={48} anchor="start">on U-V</Text>
      <Meter x={378} y={44} is="V1" />
      {part !== "short" && (
        <>
          <Text x={395} y={284} anchor="start">on u-v</Text>
          <Meter x={378} y={280} is="V2" />
        </>
      )}
      <Side y={100} winding={primary} names={["U", "V", "W"]} />
      <Side y={196} winding={secondary} names={["u", "v", "w"]} />
      {PHASES.map((x, k) => <Wire key={x} at={`${x},196 ${x},${180 + k * 4} ${400 + k * 14},${180 + k * 4} ${400 + k * 14},215`} />)}
      {end === "short" && <Wire at="400,215 428,215" />}
      {end === "short" && <Text x={414} y={232}>shorted</Text>}
      {end === "open" && [0, 1, 2].map((k) => <Terminal key={k} x={400 + k * 14} y={215} />)}
      {end === "open" && <Text x={414} y={234}>open</Text>}
      {end === "load" && (
        <>
          <Meter x={414} y={190} is="A" />
          <Box x={384} y={215} w={70} h={50} label={["3-phase", options.load === "lead" ? "R + C" : "R"]} />
        </>
      )}
    </Figure>
  );
}

const STARS = ["U", "V", "W"] as const;

/** The two sets of line voltages, U and u at one point. */
export function Vectors({ group, hidden }: { group: number; hidden?: boolean }) {
  const t = terminals(group);
  // 380 V of high-voltage line is 190 units long.
  const at = (p: { re: number; im: number }) => [170 + p.re / 2, 130 - p.im / 2] as const;
  const triangle = (names: ("U" | "V" | "W" | "u" | "v" | "w")[], className: string, out: number) => {
    const points = names.map((n) => at(t[n]));
    const [cx, cy] = [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / 3);
    return (
      <g className={className}>
        <polygon points={points.map((p) => p.join(",")).join(" ")} />
        {points.map(([x, y], k) => {
          const length = Math.hypot(x - cx, y - cy) || 1;
          return (
            <g key={names[k]}>
              <circle cx={x} cy={y} r="3" />
              {/* u is on the same point as U: its name goes beside it. */}
              {names[k] === "u"
                ? <text x={x + 13} y={y + 8} textAnchor="middle">u</text>
                : <text x={x + ((x - cx) / length) * out} y={y + ((y - cy) / length) * out + 4} textAnchor="middle">{names[k]}</text>}
            </g>
          );
        })}
      </g>
    );
  };
  return (
    <figure className="m-schematic m-vectors">
      <svg viewBox="-60 -20 460 300" role="img"
           aria-label={hidden ? "Phasor diagram of the high voltage side; the low voltage side is yours to find" : `Phasor diagram of group ${groupName(group)}`}>
        {triangle([...STARS], "m-hv", 16)}
        {!hidden && triangle(["u", "v", "w"], "m-lv", 14)}
      </svg>
      <figcaption>
        {hidden ? "High-voltage phasors only. Draw v and w from your readings."
          : `${groupName(group)}: the low-voltage triangle lags the high-voltage one by ${group === 12 ? 0 : group * 30}°. U and u are joined.`}
      </figcaption>
    </figure>
  );
}

function Groups({ part, options, toggles, seed }: Drawn) {
  if (part === "dc" || part === "ac")
    return (
      <Figure width={430} height={200} label={part === "dc" ? "DC polarity test: battery and switch on H1-H2, voltmeter on the secondary" : "AC polarity test: H1 joined to terminal 1, a voltmeter from H2 to terminal 2"}>
        <Box x={10} y={55} w={74} h={100} label={part === "dc" ? "Battery" : "Variac"} />
        {part === "dc" ? <Switch x={100} y={70} closed={!!toggles.s} name="S" /> : <Wire at="100,70 130,70" />}
        <Wire at="84,70 100,70" />
        <Wire at="130,70 200,70" />
        <Wire at="84,140 200,140" />
        <Coil x={200} y={70} length={70} />
        <Wire at="222,66 222,144" />
        <Wire at="228,66 228,144" />
        <Coil x={250} y={70} length={70} flip />
        <Terminal x={200} y={70} name="H1" />
        <Terminal x={200} y={140} name="H2" place="below" />
        <Terminal x={250} y={70} name="1" place="right" />
        <Terminal x={250} y={140} name="2" place="below" />
        {part === "dc" ? (
          <>
            <Wire at="250,70 320,70 320,140 250,140" />
            <Meter x={320} y={105} is="V" />
            <Text x={310} y={62}>+</Text>
            <Text x={90} y={62}>+</Text>
          </>
        ) : (
          <>
            <Wire at="150,70 150,30 250,30 250,70" />
            <Wire at="150,140 150,180 250,180 250,140" />
            <Dot x={150} y={70} />
            <Dot x={150} y={140} />
            <Meter x={200} y={180} is="V2" />
            <Wire at="120,70 120,140" />
            <Meter x={120} y={105} is="V1" />
          </>
        )}
      </Figure>
    );
  const hidden = options.mode === "hidden";
  const group = groupOn(options, seed);
  const delta = !hidden && familyOf(group) === "yd";
  return (
    <>
      <Figure width={470} height={190} label={hidden ? "Transformer with its terminals brought out, U joined to u" : `Windings of a ${delta ? "star-delta" : "star-star"} transformer, U joined to u`}
              caption={hidden ? "The connections inside the tank are not shown." : `Primary in star, secondary in ${delta ? "delta" : "star"}, ${BANK.hvStar} V supply.`}>
        {hidden ? <Box x={130} y={70} w={250} h={80} label="Transformer" /> : (
          <>
            {[150, 190, 230].map((x) => <Coil key={x} x={x} y={80} length={60} />)}
            <Wire at="150,140 230,140" />
            {[280, 320, 360].map((x) => <Coil key={x} x={x} y={80} length={60} />)}
            {delta ? <Wire at="280,140 300,140 300,80 320,80" /> : <Wire at="280,140 360,140" />}
            {delta && <Wire at="320,140 340,140 340,80 360,80" />}
            {delta && <Wire at="360,140 360,150 268,150 268,80 280,80" />}
          </>
        )}
        {[150, 190, 230, 280, 320, 360].map((x, k) => (
          <g key={x}>
            <Wire at={`${x},50 ${x},${hidden ? 70 : 80}`} />
            <Terminal x={x} y={50} name={["U", "V", "W", "u", "v", "w"][k]} place="right" />
          </g>
        ))}
        <Wire at="150,50 150,16 280,16 280,50" />
        <Box x={10} y={25} w={90} h={50} label={["3-phase", "variac"]} />
        <Wire at="100,50 150,50" />
        <Text x={235} y={178}>A voltmeter is taken in turn from v and w to V and W.</Text>
      </Figure>
      <Vectors group={group} hidden={hidden} />
    </>
  );
}

function Parallel({ options, toggles, powered }: Drawn) {
  const yd = options.pair === "yd";
  const crossed = options.polarity === "reversed";
  return (
    <Figure width={560} height={300} label="Two transformers with their primaries on one bus, their secondaries joined through switch SW2, and a load">
      <Text x={30} y={30}>{`${T.v1} V`}</Text>
      <Switch x={50} y={40} closed={powered} name="SW1" />
      <Wire at="20,40 50,40" />
      <Wire at="80,40 110,40 110,190 150,190" />
      <Wire at="110,60 150,60" />
      <Dot x={110} y={60} />
      <Wire at="20,270 130,270 130,130 150,130" />
      <Wire at="130,260 150,260" />
      <Dot x={130} y={130} />
      {[60, 190].map((y, k) => (
        <g key={y}>
          <Coil x={150} y={y} length={70} />
          <Wire at={`172,${y - 4} 172,${y + 74}`} />
          <Wire at={`178,${y - 4} 178,${y + 74}`} />
          <Coil x={200} y={y} length={70} flip />
          <Text x={175} y={y - 12}>{yd ? `Bank ${"AB"[k]}: ${k ? "Y-Δ" : "Y-Y"}` : `Transformer ${"AB"[k]}`}</Text>
        </g>
      ))}
      {/* The load-side bus. */}
      <Wire at="200,60 300,60 420,60" />
      <Wire at="200,130 250,130 250,175 420,175" />
      <Meter x={260} y={60} is="A" />
      <Text x={260} y={38}>IA</Text>
      {/* B, through SW2, crossed over if its leads are. */}
      {crossed ? (
        <>
          <Wire at="200,190 225,190 245,260 390,260 390,175" />
          <Wire at="200,260 225,260 245,190 260,190" />
        </>
      ) : (
        <>
          <Wire at="200,190 260,190" />
          <Wire at="200,260 390,260 390,175" />
        </>
      )}
      <Dot x={390} y={175} />
      <Switch x={310} y={190} closed={!!toggles.sw2} name="SW2" />
      <Wire at="260,190 310,190" />
      <Wire at="340,190 360,190 360,60" />
      <Dot x={360} y={60} />
      <Meter x={285} y={190} is="A" />
      <Text x={285} y={218}>IB</Text>
      <Wire at="305,190 305,155 345,155 345,190" dashed />
      <Meter x={325} y={155} is="V" />
      <Wire at="420,60 420,175" />
      <Dot x={420} y={60} />
      <Dot x={420} y={175} />
      <Meter x={420} y={118} is="V" />
      <Wire at="420,60 440,60" />
      <Meter x={458} y={60} is="A" />
      <Wire at="472,60 480,60" />
      <Switch x={480} y={60} closed={!!toggles.sw3} />
      <Wire at="510,60 525,60 525,80" />
      <Resistor x={525} y={80} length={75} />
      <Wire at="525,155 525,175 420,175" />
      <Text x={502} y={122}>load</Text>
    </Figure>
  );
}

export function TransformerDiagram({ experiment, ...drawn }: Drawn & { experiment: string }) {
  if (experiment === "machines-1") return <Single {...drawn} />;
  if (experiment === "machines-2") return <Bank {...drawn} />;
  if (experiment === "machines-3") return <Groups {...drawn} />;
  return <Parallel {...drawn} />;
}

/** The exciting current and the B-H loop of a real core, as shapes. */
export function CoreShapes({ volts, rated }: { volts: number; rated: number }) {
  const size = Math.max(0, Math.min(1.2, volts / rated));
  const n = 120;
  const wave = (f: (angle: number) => number) =>
    Array.from({ length: n + 1 }, (_, i) => `${20 + (i / n) * 260},${70 - f((i / n) * 4 * Math.PI) * size}`).join(" ");
  // A saturating core draws a peaked current, leading the flux a little.
  const current = (a: number) => 34 * (Math.sin(a - 1.1) - 0.28 * Math.sin(3 * (a - 1.1))) / 1.28;
  const loop = Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * 2 * Math.PI;
    const b = Math.tanh(1.8 * Math.sin(a)) / Math.tanh(1.8);
    const h = Math.sin(a) ** 3 + 0.28 * Math.cos(a);
    return `${90 + h * 60 * size},${70 - b * 50 * size}`;
  }).join(" ");
  return (
    <div className="m-shapes">
      <figure className="m-schematic">
        <svg viewBox="0 0 300 140" role="img" aria-label="Shape of the voltage and of the exciting current">
          <path className="m-axis" d="M20 70H285M20 15V125" />
          <polyline className="m-trace m-soft" points={wave((a) => 45 * Math.sin(a + Math.PI / 2 - 1.1))} />
          <polyline className="m-trace" points={wave(current)} />
          <text x="24" y="14">voltage (light) and exciting current</text>
        </svg>
        <figcaption>Current waveform: shape only.</figcaption>
      </figure>
      <figure className="m-schematic">
        <svg viewBox="0 0 180 140" role="img" aria-label="Shape of the B-H loop">
          <path className="m-axis" d="M10 70H170M90 8V132" />
          <polyline className="m-trace" points={loop} />
          <text x="96" y="16">B</text>
          <text x="160" y="84">H</text>
        </svg>
        <figcaption>B-H loop: shape only.</figcaption>
      </figure>
      <p className="m-shape-note">
        Shapes of a real, saturating core{volts > 0 ? ` at ${format(volts, "V")}` : ""}. The model's core is linear, so these are
        drawn as illustrations and carry no scale.
      </p>
    </div>
  );
}
