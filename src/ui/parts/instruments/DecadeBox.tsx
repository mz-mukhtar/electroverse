import { useState } from "react";
import * as core from "../../../core/instruments/decadeBox";
import { along, dots, type Point } from "../../../core/instruments/path";
import { format } from "../../../core/units";
import { DecadeDials } from "./Analogue";
import { Choice } from "./Knob";
import { HowItWorks, TryIt } from "./Panel";

const [BOX_X, UNKNOWN_X] = [272, 384];

function Front({ box }: { box: core.Box }) {
  const inBox = box.connected === "box";
  const x = inBox ? BOX_X : UNKNOWN_X;
  const hot = core.hottest(box) > core.RATING / 2;
  return (
    <svg viewBox="0 0 440 290" role="img" aria-label={`10 volts, an ammeter showing ${core.shown(box)} milliamperes, and ${inBox ? "the box" : "the unknown resistor"} in the circuit`}>
      <path className="wire" d="M40 130V50H70M328 50H290M40 154V262H272M272 262H384M272 220V262M384 220V262" />
      <path className="wire" d="M22 130H58" /><path className="wire" d="M30 154H50" />
      <text x="62" y="148">10 V</text>
      <rect className="lcd" x="70" y="16" width="220" height="66" rx="6" />
      <text className="digits" x="222" y="64" textAnchor="end">{core.shown(box)}</text><text className="unit" x="232" y="64">mA</text>
      {/* The switch between the two resistors. */}
      <path className="wire hot" d={`M328 50L${x} 104`} />
      <circle className="post minus" cx="328" cy="50" r="7" />
      {[BOX_X, UNKNOWN_X].map((cx) => <circle key={cx} className="lamp" cx={cx} cy="108" r="7" />)}
      <path className={inBox ? "wire hot" : "wire"} d={`M${BOX_X} 115V140`} /><path className={inBox ? "wire" : "wire hot"} d={`M${UNKNOWN_X} 115V140`} />
      <rect className={hot ? "piece glowing" : inBox ? "piece" : "piece idle"} x={BOX_X - 48} y="140" width="96" height="80" rx="4" />
      <rect className={inBox ? "piece idle" : "piece"} x={UNKNOWN_X - 48} y="140" width="96" height="80" rx="4" />
      <text x={BOX_X} y="174" textAnchor="middle">Box</text><text x={BOX_X} y="198" textAnchor="middle">{core.ohmsOf(box.dials)} Ω</text>
      <text x={UNKNOWN_X} y="174" textAnchor="middle">Unknown</text><text x={UNKNOWN_X} y="198" textAnchor="middle">? Ω</text>
      {hot && <path className="heat" d="M210 200q8 -14 0 -28t0 -28M194 200q8 -14 0 -28t0 -28" />}
    </svg>
  );
}

function Panel() {
  const [box, setBox] = useState(core.START);
  const watts = core.hottest(box);
  return (
    <TryIt tasks={core.TASKS} state={box} fault={core.faultOf(box)} onReset={() => setBox(core.recover)}>
      <div className="split-front">
        <div className="wide-drawing panel-art" data-scroll><Front box={box} /></div>
        <div>
          <div className="group">
            <h3>Decade box</h3>
            <DecadeDials dials={box.dials} onChange={(dials) => setBox({ ...box, dials })} />
          </div>
          <div className="group">
            <Choice label="In the circuit" value={box.connected} options={[["box", "Decade box"], ["unknown", "Unknown resistor"]]}
                    onChange={(connected) => setBox(core.connect(box, connected))} />
          </div>
          <div className="group">
            <dl className="readout">
              <div><dt>Most heat in one resistor of the box</dt><dd>{format(watts, "W")}</dd></div>
            </dl>
            <p className="off-note" role="status" style={{ minHeight: "2.6rem" }}>
              {watts > core.RATING / 2 && `They are made for ${format(core.RATING, "W")} at most. A little less resistance is too much.`}
            </p>
          </div>
        </div>
      </div>
    </TryIt>
  );
}

const LEFT = 90;
const tap = (n: number) => LEFT + 66 * n;
const ROW = 118;
const RESISTORS = Array.from({ length: core.MOST }, (_, i) => i);
const LOOP: Point[] = [[60, 300], [60, 218], [760, 218], [760, 352], [60, 352], [60, 300]];
const STEP_X = [110, 280, 450, 620];

function Film({ stage, progress }: { stage: number; progress: number }) {
  const { dials, moved } = core.film(stage, progress);
  const contact = tap(dials[1]);
  const ladder: Point[] = [[30, ROW], [contact, ROW], [contact, 60], [800, 60]];
  const joined = stage > 1;
  const ohms = core.ohmsOf(dials);
  return (
    <svg viewBox="0 0 860 370" role="img" aria-label="Ten resistors behind a dial, and four dials in series">
      <text x="30" y="26">Inside the × 100 dial: ten resistors of 100 Ω</text>
      <path className="line" d={`M30 ${ROW}H${tap(core.MOST)}M${contact} 60H800`} />
      {RESISTORS.map((i) => (
        <rect key={i} className={i < dials[1] ? "body now" : "body"} x={tap(i) + 11} y={ROW - 12} width="44" height="24" />
      ))}
      {[...RESISTORS, core.MOST].map((i) => (
        <g key={i}>
          <circle className="film-hole" cx={tap(i)} cy={ROW} r="5" />
          <text className={i === dials[1] ? undefined : "soft"} x={tap(i)} y={ROW + 34} textAnchor="middle" style={{ fontWeight: i === dials[1] ? 700 : 400 }}>{i}</text>
        </g>
      ))}
      <path className="line hot" strokeWidth="4" d={`M${contact} 60V${ROW - 8}M${contact - 7} ${ROW - 18}L${contact} ${ROW - 8}L${contact + 7} ${ROW - 18}`} />
      {stage > 0 && dots(12, moved).map((d, i) => { const [x, y] = along(ladder, d); return <circle key={i} className="charge" cx={x} cy={y} r="5" />; })}
      {!joined && <text className="letter" x="410" y="290" textAnchor="middle">{dials[1]} × 100 Ω = {dials[1] * 100} Ω</text>}

      <g opacity={joined ? 1 : 0.25}>
        <path className="line" d="M60 270V218H760V352H60V292" />
        <path className="line" strokeWidth="4" d="M40 270H80M50 292H70" /><text x="90" y="286">10 V</text>
        {joined && dots(16, moved).map((d, i) => { const [x, y] = along(LOOP, d); return <circle key={i} className="charge" cx={x} cy={y} r="5" />; })}
        {core.STEPS.map((step, i) => (
          <g key={step}>
            <rect className={joined && i === 1 ? "body now" : "body"} x={STEP_X[i]} y="194" width="120" height="48" rx="4" />
            <text x={STEP_X[i] + 60} y="224" textAnchor="middle">{dials[i]} × {step} Ω</text>
          </g>
        ))}
        {joined && <text className="letter" x="410" y="288" textAnchor="middle">{core.STEPS.map((step, i) => dials[i] * step).join(" + ")} = {ohms} Ω</text>}
        {joined && <text className="letter" x="410" y="322" textAnchor="middle">10 V ÷ {ohms} Ω = {format(core.SUPPLY / ohms, "A")}</text>}
      </g>
    </svg>
  );
}

export default function DecadeBox() {
  return (
    <>
      <Panel />
      <HowItWorks stages={core.BOX_STAGES}>{(stage, progress) => <Film stage={stage} progress={progress} />}</HowItWorks>
    </>
  );
}
