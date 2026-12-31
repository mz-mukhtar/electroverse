/** A phone, upright or on its side. bench.css has the same query. */
export const PHONE = "(max-width: 699px), (pointer: coarse) and (max-height: 500px)";

export const onPhone = () => typeof window !== "undefined" && !!window.matchMedia?.(PHONE).matches;

/** How far a board zooms out: on a phone far enough for the widest circuit, elsewhere React Flow's own half. */
export const minZoom = () => (onPhone() ? 0.1 : 0.5);
