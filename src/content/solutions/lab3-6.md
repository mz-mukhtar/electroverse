---
reviewed: false
---

## Given

LA = 6.9 mH, LB = 3.6 mH, CA = 680 pF, CB = 10 nF, and the bias resistors the way round that the circuit figure shows: R1 = 120 kΩ, R2 = 39 kΩ.

## Method

The frequency is the tank's resonance. The feedback factor is the ratio of the two like reactances.

## Steps

1. Bias: VB = 2.94 V, VE = 2.29 V, IE = 0.92 mA, VC = 5.76 V.
2. $f_0 = 1 / (2 \pi \sqrt{LC})$. Colpitts, both coils: $L = 10.5$ mH and $C = CA \cdot CB/(CA + CB) = 637$ pF give 61.6 kHz. LA shorted 105 kHz, LB shorted 75.9 kHz.
3. Hartley, both capacitors: 61.6 kHz. CA shorted (10 nF alone) 15.5 kHz; CB shorted (680 pF alone) 59.6 kHz.
4. Feedback: Colpitts CA/CB = 0.068, so the gain needed is 14.7; Hartley LB/LA = 0.52.
5. Preparation 4.2: RC ≈ 6.8 kΩ, R2 ≈ 35 kΩ, R1 ≈ 120 kΩ. Preparation 4.4 states CA = 10 nF, which gives 21.96 kHz with both coils.

## Compared with the simulator

The formula treats the tank as unloaded. Here the transistor drives it far harder than it needs and clips, and RC and the base resistors load it, so the Colpitts frequencies come out higher. Adjust RE, as the manual says, for a cleaner wave.
