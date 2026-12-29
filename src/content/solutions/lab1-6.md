---
reviewed: false
---

## Given

L = 1 mH, C = 680 pF, 100 kΩ from a 600 Ω generator of 5 V peak to peak. The coil's Q is not given: 100 is assumed, a winding of 12.1 Ω.

For the radio question: a signal at 1000 kHz with a bandwidth of 10 kHz, a coil of 500 µH with a Q of 200, and 150 kΩ given as the effective resistance across the parallel LC.

## Method

Find the resonant frequency and the reactance there. For the parallel circuit, turn the winding resistance into a parallel one and collect every resistance in parallel.

## Steps

1. Resonance:

$$
f_0 = \frac{1}{2 \pi \sqrt{LC}} = 193.0 \text{ kHz} \qquad X_L = X_C = 1213 \text{ }\Omega
$$

2. The coil as a parallel resistance: $1213^2 / 12.1 = 121.5$ kΩ.
3. Parallel circuit: $R_{tot} = 100.6 \parallel 121.5 = 55.0$ kΩ, so $Q = 55.0 / 1.213 = 45$ and $BW = 193 / 45 = 4.25$ kHz. The peak output is $5 \times 121.5 / 222.1 = 2.73$ V peak to peak.
4. With 10 kΩ across LC: $Q = 7.0$, $BW = 27.7$ kHz, peak 0.42 V.
5. With an ideal coil Q would be 83, and 7.5 with the 10 kΩ.
6. Series circuit: the current stays near $5 / 100.6 \text{ k}\Omega = 49.7$ µA peak to peak, because 100 kΩ dominates. At resonance L and C cancel, leaving $49.7 \text{ µA} \times 12.1 \text{ }\Omega = 0.6$ mV.
7. Radio question: 10 kHz at 1 MHz needs a loaded Q of 100, a total of 314 kΩ. The coil alone is 628 kΩ, so add 628 kΩ. With the manual's 150 kΩ already there, Q is only 38.5 and no added resistor can reach 10 kHz.

## Compared with the simulator

A linear circuit with the assumed coil resistance: the two agree closely.
