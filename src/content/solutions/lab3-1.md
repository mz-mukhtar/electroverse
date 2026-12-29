---
reviewed: false
---

## Given

VCC = 12 V, R1 = 18 kΩ, R4 = 4.7 kΩ, R2 = 220 Ω, R3 = R5 = 1.8 kΩ, R7 = 1 kΩ (missing from the manual's list, assumed), Rcd = 0, 70 or 390 Ω.

## Method

The divider sets T1's base, its emitter current follows, and the chain R3, Rcd, R5 sets the two output bases about half the supply.

## Steps

1. $V_{B1} \approx 2.46$ V, $V_{E1} = 1.81$ V, so $I_{E1} = 1.81$ mA and $V_{C1} = 12 - 1.81 \times 0.22 = 11.6$ V.
2. The output bases and emitters sit near 6 V. The supply current is about 5.7 mA.
3. The first stage's gain is about 12.
4. Voltage between the bases: $12 \times R_{cd} / (3600 + R_{cd})$, that is 0.23 V at 70 Ω and 1.17 V at 390 Ω.
5. Two junctions need about 1.2 V to conduct, so 70 Ω leaves both output transistors off and the crossover distortion stays. About 390 Ω turns them on, with 0.7 mA idle current.
6. With an 8 Ω speaker, 2 V peak to peak is 62.5 mW, the 470 µF capacitor cuts off at 42 Hz and class B can reach 78.5 % at best.

The output swings for each Rcd are reference values for this circuit.

## Compared with the simulator

The bench uses the same transistor models as the reference values.
