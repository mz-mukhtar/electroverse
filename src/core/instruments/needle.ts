// The pointer of an analogue meter, as a share of its scale: 0 at the left end, 1 at the right.

/** How far past either end a pointer can go before it meets its stop. */
export const STOP = 0.06;

export const held = (share: number) => Math.min(1 + STOP, Math.max(-STOP, share));

/** Half the angle a scale covers, in degrees from straight up. */
export const SWING = 46;

export const angleOf = (share: number) => -SWING + 2 * SWING * held(share);

/** A smooth move from one value to another, over by 0.55 so that a paused stage shows its end. */
export function ease(from: number, to: number, progress: number): number {
  const t = Math.min(1, Math.max(0, progress / 0.55));
  return from + (to - from) * t * t * (3 - 2 * t);
}
