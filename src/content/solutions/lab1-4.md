---
reviewed: false
---

## Given

A 1 kHz sine of 10 V peak on 5 V of offset; a series RC with the output across R at 1 kHz; two sines for Lissajous figures.

## Method

For the offset sine, mean and alternating parts add in squares. For the RC circuit, the current leads the source by an angle set by R and the capacitor's reactance.

## Steps

1. Mean 5 V, alternating RMS $10 / \sqrt2 = 7.07$ V, total RMS $\sqrt{5^2 + 7.07^2} = 8.66$ V.
2. For each pair:

$$
\theta = \arctan \frac{1}{\omega R C} \qquad \frac{V_R}{V} = \frac{\omega R C}{\sqrt{1 + (\omega R C)^2}} \qquad \Delta t = \frac{\theta}{360^\circ} \times 1 \text{ ms}
$$

3. 500 Ω and 1 µF: $\omega RC = 3.14$, so $\theta = 17.7°$, ratio 0.953, 49 µs.
4. 2 kΩ and 0.1 µF: $\omega RC = 1.26$: 38.5°, 0.782, 107 µs.
5. 1 kΩ and 0.01 µF: $\omega RC = 0.063$: 86.4°, 0.063, 240 µs. Use this pair for the near-90° display.
6. Against 1 kHz on X, signals of 0.1, 0.5, 1, 2, 5 and 10 kHz give frequency ratios 1:10, 1:2, 1:1, 2:1, 5:1 and 10:1.

## Compared with the simulator

Linear circuits and ideal sources: the two agree to the digits shown.
