import { lazy, Suspense, useState, type ComponentType } from "react";
import credits from "virtual:photo-credits";
import components from "../../labs/components";
import { PartIcon } from "../bench/PartNode";
import { hrefOf } from "../links";
import { Mark } from "../Logo";
import { startTour } from "../tour";
import { ChipPicture } from "./ChipPicture";
import { ColourCode } from "./ColourCode";
import { PAGES } from "./content";
import { Drawing } from "./Drawing";
import { groupsOf, ITEMS, usedIn, type Item } from "./list";
import "./parts.css";

// Markdown and the formula fonts are only downloaded for a written page.
const PartText = lazy(() => import("./PartText"));
// Each instrument is its own download.
const INSTRUMENTS: Record<string, ComponentType> = {
  oscilloscope: lazy(() => import("./instruments/Oscilloscope")),
  multimeter: lazy(() => import("./instruments/Multimeter")),
  "power-supply": lazy(() => import("./instruments/PowerSupply")),
  "function-generator": lazy(() => import("./instruments/FunctionGenerator")),
  breadboard: lazy(() => import("./instruments/Breadboard")),
  "decade-box": lazy(() => import("./instruments/DecadeBox")),
  galvanometer: lazy(() => import("./instruments/Galvanometer")),
  "ammeter-voltmeter": lazy(() => import("./instruments/Meters")),
};

export const partHref = (id?: string, bench?: boolean) =>
  ["#/components", id, id && bench && "try"].filter(Boolean).join("/");

/** Symbols with pin names inside. */
const CHIPS = new Set(["timer-555", "d-flip-flop", "one-shot", "counter"]);
/** Captions for more than one symbol. */
const SYMBOLS: Record<string, string> = {
  switch: "One-way, two-way and intermediate switches",
  "ammeter-voltmeter": "Their symbols in a circuit",
};

const KINDS = [["component", "Components"], ["equipment", "Equipment"]] as const;

/** The item's circuit symbol, if it has one. */
function Icon({ item: { symbol, drawing }, width, height }: { item: Item; width: number; height: number }) {
  if (symbol) return <PartIcon type={symbol} width={width} height={height} />;
  return drawing ? <Drawing name={drawing} width={width} height={height} /> : null;
}

/** The item's photo with its credit. While the file is missing: our own drawing of it, or a space. */
function Photo({ item }: { item: Item }) {
  const [missing, setMissing] = useState(false);
  const credit = credits[item.id];
  if (missing && item.id === "counter")
    return <figure className="photo"><ChipPicture /><figcaption>A drawing, not a photo: the 4029 from above. Pin 1 is beside the notch.</figcaption></figure>;
  if (missing) return <figure className="photo"><p>Photo coming soon</p></figure>;
  return (
    <figure className="photo">
      <img src={`/photos/${item.id}.jpg`} alt={item.name} onError={() => setMissing(true)} />
      {credit && (
        <figcaption>
          Photo: {credit.author},{" "}
          {credit.licenceUrl ? <a href={credit.licenceUrl}>{credit.licence}</a> : credit.licence},{" "}
          <a href={credit.source}>Wikimedia Commons</a>
        </figcaption>
      )}
    </figure>
  );
}

function Overview() {
  return (
    <article>
      <h1>Components and equipment</h1>
      <p className="lede">Meet what you will handle before you build with it.</p>
      {KINDS.map(([kind, heading]) => (
        <section key={kind}>
          <h2>{heading}</h2>
          {groupsOf(kind).map((group) => (
            <section key={group}>
              <h3>{group}</h3>
              <ul className="tiles">
                {ITEMS.filter((i) => i.group === group).map((item) => (
                  <li key={item.id} className={CHIPS.has(item.id) ? "chip" : undefined}>
                    <a href={partHref(item.id)}>
                      {item.icon ? <Drawing name={item.icon} width={64} height={40} /> : <Icon item={item} width={64} height={40} />}
                      <strong>{item.name}</strong>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </section>
      ))}
    </article>
  );
}

function Page({ item }: { item: Item }) {
  const content = PAGES[item.id];
  const used = usedIn(item);
  const tried = components.experiments.some((e) => e.id === item.id);
  const Instrument = INSTRUMENTS[item.id];
  return (
    <article className="part-page">
      <h1>{item.name}</h1>
      {!content.reviewed && <p className="draft" role="note">Draft, not yet checked</p>}
      <div className="pictures" data-tour="part">
        <Photo item={item} />
        {(item.symbol || item.drawing) && (
          <figure className={CHIPS.has(item.id) ? "symbol chip" : "symbol"}>
            <Icon item={item} width={190} height={item.symbol === "resistor" ? 70 : item.id === "switch" || (item.symbol && CHIPS.has(item.id)) ? 190 : 120} />
            <figcaption>{SYMBOLS[item.id] ?? "Its symbol in a circuit"}</figcaption>
          </figure>
        )}
      </div>
      {item.id === "resistor" && <ColourCode />}
      {Instrument && <Suspense fallback={<p>Loading the instrument…</p>}><Instrument /></Suspense>}
      <div className="text">
        <Suspense fallback={<p>Loading the page…</p>}>
          <PartText content={content} />
        </Suspense>
      </div>
      <div className="next">
        {tried && <a className="button" href={partHref(item.id, true)}>Try it on the bench</a>}
        {used.length ? (
          <details className="used" open={used.length <= 4}>
            <summary>Used in {used.length} {used.length === 1 ? "experiment" : "experiments"}</summary>
            <ul>{used.map((e) => <li key={e.id}><a href={hrefOf(e.lab, e.id)}>{e.title}</a></li>)}</ul>
          </details>
        ) : <p className="used">Not used in an experiment yet.</p>}
      </div>
    </article>
  );
}

/** #/components and #/components/<id>. */
export function Components({ item }: { item?: string }) {
  const chosen = ITEMS.find((i) => i.id === item);
  return (
    <div className={chosen ? "parts" : "parts overview"}>
      {chosen && (
        <nav className="partlist" aria-label="Components and equipment">
          {KINDS.map(([kind, heading]) => (
            <div key={kind}>
              <h2>{heading}</h2>
              {ITEMS.filter((i) => i.kind === kind).map((i) => (
                <a key={i.id} href={partHref(i.id)} aria-current={i.id === chosen.id ? "page" : undefined}>{i.name}</a>
              ))}
            </div>
          ))}
        </nav>
      )}
      {chosen ? <Page key={chosen.id} item={chosen} /> : <Overview />}
    </div>
  );
}

/** #/components/<id>/try: the component's circuit on the whole bench. */
export function TryBench({ item }: { item: string }) {
  const chosen = ITEMS.find((i) => i.id === item)!;
  const View = components.View;
  return (
    <>
      <header className="exbar">
        <div className="lead">
          <a className="home" href="#/" aria-label="ElectroVerse home"><Mark /></a>
          <div className="name">
            <nav aria-label="Breadcrumb"><a href={partHref(item)} title="Back to the component">{chosen.name}</a></nav>
            <h1>Try the {chosen.name.toLowerCase()} on the bench</h1>
          </div>
        </div>
        <button className="outline" onClick={startTour}>Show me around</button>
      </header>
      <main className="bench">
        <View key={item} selected={item} />
      </main>
    </>
  );
}
