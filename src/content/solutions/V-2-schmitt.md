---
reviewed: false
---

## Given

$R_1$ = 470 Ω and $R_D$ = 1 kΩ. The simplified gate has $V_x$ = 1.4 V, $V_H$ = 3.4 V and $V_L$ = 0.2 V. The input is a sine from 0 to 5 V at 1 kHz.

The manual gives no range for $R_D$, so 1 kΩ is our choice.

## Method

No current flows into the gate, so the current in $R_1$ is the current in $R_D$. Put the first gate's input at $V_x$ and solve for $V_{in}$, once with the output low and once with it high.

## Steps

1. Equal currents: $(V_{in} - V_x) / R_1 = (V_x - V_{out}) / R_D$, so $V_{in} = V_x + (R_1 / R_D)(V_x - V_{out})$.
2. Output low: $V_{in1} = 1.4 + 0.47 \times (1.4 - 0.2) = 1.96$ V.
3. Output high: $V_{in2} = 1.4 + 0.47 \times (1.4 - 3.4) = 0.46$ V.
4. Hysteresis: $0.47 \times 3.2 = 1.50$ V.
5. For 2.2 kΩ the ratio is 0.214, so $V_{in1} = 1.66$ V and $V_{in2} = 0.97$ V. A larger $R_D$ gives less hysteresis.
6. Smallest $R_D$: the input never goes below 0, so $V_{in2}$ must be above 0. This needs $R_1 / R_D < 1.4 / 2.0$, or $R_D > 671$ Ω. At 560 Ω the output goes high and stays there.
7. Largest $R_D$: this gate has none. The hysteresis only shrinks towards zero.

## Compared with the simulator

The model has the same three voltages as the calculation, so they agree. A real 7400 does not agree as well. A low TTL input sends out as much as 1.6 mA, which flows through $R_1$ and $R_D$ and moves both switching voltages. The manual says the same of its own formula. A real gate's high level also falls as it supplies more current.
