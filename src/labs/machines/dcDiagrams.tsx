// The circuit diagrams of the DC machine experiments.

import type { Options } from "./bench";
import { Box, Coil, Dot, Figure, Machine, Meter, Resistor, Switch, Terminal, Text, Wire } from "./draw";
import type { Drawn } from "./transformerDiagrams";

const TOP = 50, BOTTOM = 210;

/**
 * A machine between two rails, its windings as chosen. `generator` has a load
 * on the right; a motor has its supply there, and a starter or rheostat in the
 * armature.
 */
function Wound({ is, excitation, short, series, reversed, armature, right }: {
  is: "G" | "M"; excitation: string; short?: boolean; series?: string; reversed?: boolean; right: React.ReactNode;
  /** An ammeter in the armature's own lead, where the line carries the field current too. */
  armature?: boolean;
}) {
  const shunt = excitation !== "series";
  const separate = excitation === "separate";
  const hasSeries = excitation === "series" || excitation === "cumulative" || excitation === "differential";
  // The shunt field joins the top rail before or after the series winding.
  const tap = short ? 240 : 330;
  return (
    <>
      <Machine x={230} y={130} is={is} />
      {series && <Resistor x={230} y={TOP + 6} length={40} label={series} />}
      <Wire at={series ? `230,${TOP} 230,${TOP + 6}` : `230,${TOP} 230,96`} />
      <Wire at="230,164 230,210" />
      {armature && <Meter x={230} y={188} is={is === "M" ? "A" : "Ia"} />}
      {hasSeries ? (
        <>
          <Wire at={`230,${TOP} 250,${TOP}`} />
          <Coil x={250} y={TOP} length={60} across />
          <Wire at={`310,${TOP} 430,${TOP}`} />
          <Text x={280} y={TOP - 14}>{excitation === "differential" ? "series, opposing" : "series winding"}</Text>
        </>
      ) : <Wire at={`230,${TOP} 430,${TOP}`} />}
      <Wire at={`230,${BOTTOM} 430,${BOTTOM}`} />
      {shunt && !separate && (
        <>
          <Wire at={`${tap},${TOP} ${tap},${TOP + 8} 120,${TOP + 8}`} />
          <Dot x={tap} y={TOP} />
          <Resistor x={120} y={TOP + 8} length={50} label="rheostat" />
          <Meter x={120} y={122} is="If" />
          <Coil x={120} y={136} length={56} />
          <Wire at={`120,192 120,${BOTTOM} 230,${BOTTOM}`} />
          <Dot x={230} y={BOTTOM} />
          <Text x={108} y={170} anchor="end">{reversed ? "field, reversed" : "shunt field"}</Text>
        </>
      )}
      {separate && (
        <>
          <Box x={8} y={80} w={62} h={100} label={["field", "supply"]} />
          <Wire at="70,95 120,95 120,108" />
          <Meter x={120} y={122} is="If" />
          <Coil x={120} y={136} length={40} />
          <Wire at="120,176 120,182 70,182 70,168" />
          <Text x={132} y={170} anchor="start">field</Text>
        </>
      )}
      {right}
    </>
  );
}

const Load = ({ label, closed }: { label: string; closed?: boolean }) => (
  <>
    <Meter x={360} y={TOP} is="A" />
    <Wire at={`400,${TOP} 400,${BOTTOM}`} />
    <Dot x={400} y={TOP} />
    <Dot x={400} y={BOTTOM} />
    <Meter x={400} y={130} is="V" />
    {closed !== undefined && <Switch x={430} y={TOP} closed={closed} />}
    <Wire at={closed !== undefined ? `460,${TOP} 480,${TOP} 480,90` : `430,${TOP} 480,${TOP} 480,90`} />
    <Resistor x={480} y={90} length={80} label={label} />
    <Wire at={`480,170 480,${BOTTOM} 430,${BOTTOM}`} />
  </>
);

const Open = () => (
  <>
    <Wire at={`430,${TOP} 430,${BOTTOM}`} />
    <Meter x={430} y={130} is="V" />
    <Text x={450} y={134} anchor="start">open</Text>
  </>
);

const label = (o: Options) => ({ separate: "separately excited", shunt: "shunt", series: "series", cumulative: "cumulative compound", differential: "differential compound" })[o.excitation] ?? "";

function Generator({ part, options, values }: Drawn) {
  if (part === "resistance") {
    const name = { armature: "armature", shunt: "shunt field", series: "series field" }[options.winding] ?? "";
    return (
      <Figure width={400} height={200} label={`DC supply through an ammeter into the ${name} winding, with a voltmeter across it`}>
        <Box x={10} y={50} w={74} h={120} label={["DC", "supply"]} />
        <Wire at="84,60 300,60" />
        <Wire at="84,160 300,160" />
        <Meter x={140} y={60} is="A" />
        <Wire at="220,60 220,160" />
        <Dot x={220} y={60} />
        <Dot x={220} y={160} />
        <Meter x={220} y={110} is="V" />
        {options.winding === "armature" ? (
          <>
            <Wire at="300,60 300,76" />
            <Machine x={300} y={110} is="A" />
            <Wire at="300,144 300,160" />
          </>
        ) : (
          <>
            <Coil x={300} y={60} length={100} />
          </>
        )}
        <Text x={300} y={40}>{name}</Text>
      </Figure>
    );
  }
  if (part === "occ")
    return (
      <Figure width={520} height={240} label="Separately excited generator with its terminals open, a voltmeter across the armature" caption="Turned at rated speed by an induction motor.">
        <Wound is="G" excitation="separate" right={<Open />} />
      </Figure>
    );
  if (part === "load")
    return (
      <Figure width={530} height={240} label="Separately excited generator with a load" caption="Turned at rated speed by an induction motor.">
        <Wound is="G" excitation="separate" right={<Load label="RL" />} />
      </Figure>
    );
  const excitation = options.excitation;
  return (
    <Figure width={530} height={250} label={`${label(options)} generator with a load, ${options.shunt === "short" ? "short shunt" : "long shunt"}`}
            caption={`${label(options)[0].toUpperCase()}${label(options).slice(1)} generator${values.rh !== undefined && excitation !== "separate" && excitation !== "series" ? `, rheostat at ${values.rh} Ω` : ""}.`}>
      <Wound is="G" excitation={excitation} short={options.shunt === "short"} reversed={options.leads === "reversed"}
             armature={part === "external"} right={<Load label="RL" />} />
    </Figure>
  );
}

function Bus({ options, toggles }: Drawn) {
  const crossed = options.polarity === "reversed";
  return (
    <Figure width={600} height={240} label="Two generators, each through an ammeter and a switch to the bus bar, and a load">
      {[["G1", 70, "sw1"], ["G2", 190, "sw2"]].map(([name, x, sw], k) => (
        <g key={name as string}>
          <Machine x={x as number} y={150} is={name as string} />
          <Wire at={`${x},116 ${x},100`} />
          <Meter x={x as number} y={86} is={`A${k + 1}`} />
          <Wire at={`${x},72 ${x},62 ${(x as number) + 8},62`} />
          <Switch x={(x as number) + 8} y={62} closed={!!toggles[sw as string]} />
          <Text x={(x as number) + 30} y={84} anchor="start">{(sw as string).toUpperCase()}</Text>
          <Wire at={`${(x as number) + 38},62 ${(x as number) + 50},62 ${(x as number) + 50},40`} />
          <Dot x={(x as number) + 50} y={40} />
          <Wire at={`${x},184 ${x},210`} />
          <Dot x={x as number} y={210} />
        </g>
      ))}
      {crossed && <Text x={250} y={150} anchor="start">leads crossed</Text>}
      {/* The voltmeter across G2's switch. */}
      <Wire at="194,58 194,18 232,18 232,58" dashed />
      <Meter x={213} y={18} is="V" />
      <Wire at="70,40 420,40" />
      <Wire at="70,210 420,210" />
      <Text x={330} y={32}>bus bar</Text>
      <Wire at="330,40 330,210" />
      <Dot x={330} y={40} />
      <Dot x={330} y={210} />
      <Meter x={330} y={125} is="V" />
      <Meter x={440} y={40} is="A" />
      <Wire at="420,40 426,40" />
      <Wire at="454,40 466,40" />
      <Switch x={466} y={40} closed={!!toggles.sw3} />
      <Wire at="496,40 520,40 520,85" />
      <Resistor x={520} y={85} length={80} label="load" />
      <Wire at="520,165 520,210 420,210" />
    </Figure>
  );
}

function Motor({ part, options, values }: Drawn) {
  const type = part === "load" ? options.type : "shunt";
  const added = part === "starting"
    ? (options.starter === "none" ? undefined : `starter ${values.rs} Ω`)
    : part === "load" && options.curve === "rheostat" ? "added R" : undefined;
  return (
    <Figure width={530} height={250} label={`DC ${type === "shunt" ? "shunt" : label({ excitation: type })} motor on its supply${added ? `, with ${added} in the armature` : ""}`}
            caption={part === "load" ? "The motor drives a generator, which is loaded to set the armature current." : undefined}>
      <Wound is="M" excitation={type} series={added} armature right={
        <>
          <Wire at={`400,${TOP} 400,${BOTTOM}`} />
          <Dot x={400} y={TOP} />
          <Dot x={400} y={BOTTOM} />
          <Meter x={400} y={130} is="V" />
          <Terminal x={430} y={TOP} />
          <Terminal x={430} y={BOTTOM} />
          <Box x={446} y={70} w={76} h={120} label={part === "noload" ? ["variable", "DC", "supply"] : ["220 V", "DC"]} />
          <Wire at={`430,${TOP} 484,${TOP} 484,70`} />
          <Wire at={`430,${BOTTOM} 484,${BOTTOM} 484,190`} />
        </>
      } />
    </Figure>
  );
}

export function DcDiagram({ experiment, ...drawn }: Drawn & { experiment: string }) {
  if (experiment === "machines-9") return <Generator {...drawn} />;
  if (experiment === "machines-10") return <Bus {...drawn} />;
  return <Motor {...drawn} />;
}
