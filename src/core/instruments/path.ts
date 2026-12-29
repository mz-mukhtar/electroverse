// Points along a line of segments, for things that move along wires.

export type Point = readonly [number, number];

export const lengthOf = (points: readonly Point[]) =>
  points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);

/** The point a share of the way along, from 0 to 1. */
export function along(points: readonly Point[], share: number): Point {
  let left = Math.min(1, Math.max(0, share)) * lengthOf(points);
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= size && size > 0) return [a[0] + ((b[0] - a[0]) * left) / size, a[1] + ((b[1] - a[1]) * left) / size];
    left -= size;
  }
  return points[points.length - 1];
}

/** Evenly spaced shares, moved on by a distance and wrapped round: dots of current in a wire. */
export const dots = (count: number, moved: number) =>
  Array.from({ length: count }, (_, i) => {
    const at = (i / count + moved) % 1;
    return at < 0 ? at + 1 : at;
  });
