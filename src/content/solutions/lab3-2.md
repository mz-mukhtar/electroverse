---
reviewed: false
---

## Given

VCC = 12 V, R3 = 100 kΩ, R4 = 27 kΩ, R5 = 4.7 kΩ, R6 = 33 Ω, R7 = 1.8 kΩ, β = 260, and a 600 Ω source (assumed). Type II has RD from collector to base instead of the divider.

## Method

Find the bias, then estimate each gain from how much emitter resistance is left unbypassed.

## Steps

1. Divider bias: VB = 2.55 V, IE = 0.99 mA, VC = 7.35 V, VE = 1.82 V, VCE = 5.53 V.
2. $r_e = 25.9 \text{ mV} / 0.99 \text{ mA} = 26$ Ω.
3. C4 across R6 + R7: $A \approx 4700 / 26 = 180$. C4 removed: $A \approx 4700 / (26 + 1833) = 2.5$. C4 across R7 only: $A \approx 4700 / (26 + 33) = 80$.
4. The input resistance rises as more resistance is left in the emitter; the output resistance stays near R5.
5. Type II: for VCE = 5 V, IE = 1.07 mA and RD is about 1.06 MΩ.

The table's gains, resistances and cut-off frequencies are reference values obtained by simulating the circuit beforehand; the estimates above show why they come out as they do. Upper limits come from the transistor alone, so wiring capacitance lowers them on a real bench. Preparation 4.5 is not worked, because its figure is unclear.

## Compared with the simulator

The type II readings are taken with RD as the bench opens it, 1 MΩ, not the 1.06 MΩ that the reference values assume. Set RD to 1.06 MΩ and the input resistance agrees closely; the output resistance and upper cut-off stay a few percent apart, from the transistor model's output resistance and capacitance.
