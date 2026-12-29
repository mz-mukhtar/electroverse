---
reviewed: false
---

## Given

VCC = 9 V, R1 = 120 kΩ, R2 = 56 kΩ, RC = 1.8 kΩ, RE = 1 kΩ, RB = 1 MΩ, β = 260, VBE = 0.65 V.

## Method

Replace the divider by its Thevenin equivalent and write the voltage law round the base loop.

## Steps

1. Divider bias:

$$
V_B = 9 \times \frac{56}{176} = 2.86 \text{ V} \qquad R_{th} = 38.2 \text{ k}\Omega \qquad I_E = \frac{V_B - 0.65}{R_E + R_{th}/(\beta + 1)} = 1.93 \text{ mA}
$$

2. $V_C = 9 - 1.92 \times 1.8 = 5.54$ V and $V_{CE} = 3.6$ V.
3. Base-resistor bias: $I_B = (9 - 0.65) / (1 \text{ M}\Omega + 261 \text{ k}\Omega) = 6.62$ µA, $I_C = 1.72$ mA, $V_C = 5.90$ V, $V_E = 1.73$ V.
4. Changing β from 160 to 450 moves the divider circuit's current only from 1.79 to 2.04 mA, but the other from 1.21 to 2.61 mA.
5. Gain at 1 kHz: $g_m (R_C \parallel R_L) = 74 \text{ mS} \times 1.69 \text{ k}\Omega \approx 126$.
6. The output swings for 10, 20 and 30 mV are reference values for the circuit; the 2 V peak target is reached only with visible distortion.

Preparation 4.2, a design for 12 V and 10 mA, is left to you.

## Compared with the simulator

The bias agrees closely: the emitter resistor makes it insensitive to the transistor.
