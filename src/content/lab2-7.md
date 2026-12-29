---
reviewed: false
circuits: without, with
---

## Aim

To find how the gain and phase of a common-emitter amplifier change with frequency, and how a capacitor from collector to base changes its bandwidth.

## Before you start

You should know the hybrid-π model and the Miller effect.

Predict the mid-band gain and the two cut-off frequencies from your measured $h_{ie}$ and $h_{fe}$, with $C_\pi$ = 9 pF and $C_\mu$ = 4 pF. Prepare semi-logarithmic paper from 10 Hz to 1 MHz.

## Theory

The hybrid-π parameters do not depend on frequency well below the transition frequency $f_T$. They relate to the hybrid ones by

$$
g_m = \frac{q I_C}{k T} \qquad r_\pi \approx \frac{h_{fe}}{g_m} \qquad r_x \approx h_{ie} - r_\pi
$$

Let $R_B = R_1 \parallel R_2$, $R_{ac} = R_C \parallel R_L$, $R_i = R_B \parallel (r_x + r_\pi)$ and $R'_S = R_S \parallel R_B$.

### Mid frequencies

All the capacitors can be ignored, and

$$
A_{mid} = \frac{e_o}{e_s} = -\frac{g_m r_\pi R_{ac}}{r_x + r_\pi} \, \frac{R_i}{R_S + R_i}
$$

### Low frequencies

$C_E$ is chosen to set the lower cut-off:

$$
f_l = \frac{b}{2 \pi R_E C_E} \qquad b = 1 + \frac{(1 + g_m r_\pi) R_E}{R'_S + r_x + r_\pi}
$$

This holds if the other two capacitors are large enough:

$$
C_1 > \frac{10 R_E C_E}{b (R_S + R_i)} \qquad C_2 > \frac{10 R_E C_E}{b (R_C + R_L)}
$$

### High frequencies

Miller's theorem replaces $C_\mu$ by an input and an output capacitance, with $C_w$ the wiring and probe capacitance:

$$
C_i = C_\pi + (1 + g_m R_{ac}) C_\mu \qquad C_o = C_w + \left( 1 + \frac{1}{g_m R_{ac}} \right) C_\mu
$$

When the input time constant dominates,

$$
f_h \approx \frac{1}{2 \pi C_i \left[ r_\pi \parallel (r_x + R'_S) \right]}
$$

A capacitor $C$ added from collector to base acts in parallel with $C_\mu$ and lowers $f_h$. The bandwidth is $f_h - f_l$.

### Current gain and transition frequency

$$
A_{ie} = \frac{h_{fe} - j \omega r_\pi C_\mu}{1 + j \omega r_\pi (C_\pi + C_\mu)} \qquad f_\beta = \frac{1}{2 \pi r_\pi (C_\pi + C_\mu)}
$$

For $C_\pi \gg C_\mu$, $f_T \approx h_{fe} f_\beta \approx f_\alpha$.

## Circuit

Without and with C. CP stands for the oscilloscope probe.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| R1, R2, R3, RE | 120 kΩ, 56 kΩ, 1.8 kΩ, 1 kΩ | the same |
| RS, RL | 3.9 kΩ, 27 kΩ | the same |
| C1, C2, CE | 10 µF, 4.7 µF, 220 µF | the same |
| C (collector to base) | 27 pF (the parts list calls it CE) | C |
| Probe | 13 pF | CP |
| Supply | 9 V | VCC |
| Transistor | BC107B | BC107 model with a gain of 300 |
| Signal | 10 mV peak to peak | VS, 5 mV peak |

## Procedure

1. Open **Experiment**. Check that the bias is near $V_{CE}$ = 3.5 V and $I_C$ = 2 mA.
2. At 1 kHz measure the mid-band gain, for 10 mV and then 20 mV peak to peak.
3. Keeping the input constant, plot gain from 10 Hz to 1 MHz without C, then with it. Find the cut-off frequencies.
4. Plot the phase between $e_s$ and $e_o$ without C. The manual does this with a Lissajous figure, $e_s$ on Y and $e_o$ on X; the sweep also gives it directly.
5. Plot the gain in decibels and mark both bandwidths.

**To discuss:** Compare with your predictions and explain the differences. The manual quotes $f_T$ = 170 MHz: is that consistent with $C_\pi$ = 9 pF?

## Predict

Answer these before you run anything.

1. What is the phase between output and source at mid-band?
2. Which capacitor decides the lower cut-off?
3. Why does a few picofarads between collector and base matter so much?
4. Will adding C change the mid-band gain?
