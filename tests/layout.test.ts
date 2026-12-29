import { describe, expect, it } from "vitest";
import { sizeOf, terminalsOf } from "../src/ui/bench/PartNode";
import { circuits } from "../src/ui/setups";

const SETUPS = circuits().flatMap(({ id, setups }) => setups.map((setup) => [`${id} ${setup.id}`, setup] as const));
// A terminal is 10 across. Closer than this, one hides the other or is hard to hit.
const CLEAR = 20;
const HALF = 5;

it("covers every circuit on the bench", () => expect(SETUPS.length).toBeGreaterThan(100));

describe.each(SETUPS)("%s", (_, setup) => {
  const { layout, circuit: { parts } } = setup;
  const pins = parts.flatMap((part) => {
    const at = layout[part.id];
    return terminalsOf(part.type, at.rotate ?? 0).map(({ pin, x, y }) => ({ part: part.id, pin, x: at.x + x, y: at.y + y }));
  });

  it("keeps the terminals of different parts apart, so that each can be wired", () => {
    const close = pins.flatMap((a, i) => pins.slice(i + 1)
      .filter((b) => a.part !== b.part && Math.hypot(a.x - b.x, a.y - b.y) < CLEAR)
      .map((b) => `${a.part}.${a.pin} and ${b.part}.${b.pin}`));
    expect(close).toEqual([]);
  });

  it("puts no part over another part's terminal", () => {
    const covered = pins.flatMap((a) => parts
      .filter(({ id, type }) => {
        const [x, y] = [a.x - layout[id].x, a.y - layout[id].y];
        return id !== a.part && Math.min(x, y) > -HALF && Math.max(x, y) < sizeOf(type) + HALF;
      })
      .map(({ id }) => `${a.part}.${a.pin} under ${id}`));
    expect(covered).toEqual([]);
  });

  // Otherwise the tray, which looks for a free place, would put one of them somewhere else.
  it("lets no two parts overlap", () => {
    const boxes = parts.map(({ id, type }) => ({ id, ...layout[id], size: sizeOf(type) }));
    const over = boxes.flatMap((a, i) => boxes.slice(i + 1)
      .filter((b) => a.x < b.x + b.size && b.x < a.x + a.size && a.y < b.y + b.size && b.y < a.y + a.size)
      .map((b) => `${a.id} and ${b.id}`));
    expect(over).toEqual([]);
  });
});
