---
reviewed: false
---

## Given

R = 3.9 kΩ, C = 10 nF, gain resistor 5.6 kΩ.

## Method

Each oscillator runs where its feedback network has the right phase, with just enough gain to make up its loss.

## Steps

1. Phase-shift oscillator:

$$
f = \frac{1}{2 \pi R C \sqrt6} = 1666 \text{ Hz} \qquad R_f = 29 R = 113 \text{ k}\Omega
$$

2. Wien bridge:

$$
f = \frac{1}{2 \pi R C} = 4081 \text{ Hz} \qquad R_f = 2 \times 5.6 = 11.2 \text{ k}\Omega
$$

3. The Wien amplifier alone is the straight line $V_{out} = 3 V_{in}$.
4. Square-wave generator, $f = 1 / (2 R_f C \ln 3)$: 228 Hz at 200 kΩ, 910 Hz at 50 kΩ, 4.55 kHz at 10 kΩ. The 741's slew rate brings the last down to about 3.6 kHz.

## Compared with the simulator

The networks alone agree exactly. The running oscillators come out slightly low, because the op-amp's limited bandwidth adds phase lag and its output clips.
