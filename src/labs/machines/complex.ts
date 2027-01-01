// The little complex arithmetic the AC models need.

export interface C {
  re: number;
  im: number;
}

export const c = (re: number, im = 0): C => ({ re, im });
export const add = (a: C, b: C) => c(a.re + b.re, a.im + b.im);
export const sub = (a: C, b: C) => c(a.re - b.re, a.im - b.im);
export const mul = (a: C, b: C) => c(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const scale = (a: C, k: number) => c(a.re * k, a.im * k);
export const div = (a: C, b: C) => {
  const d = b.re * b.re + b.im * b.im;
  return c((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};
export const abs = (a: C) => Math.hypot(a.re, a.im);
export const conj = (a: C) => c(a.re, -a.im);
export const parallel = (a: C, b: C) => div(mul(a, b), add(a, b));
/** A length and an angle in degrees. */
export const polar = (r: number, degrees: number) =>
  c(r * Math.cos((degrees * Math.PI) / 180), r * Math.sin((degrees * Math.PI) / 180));
