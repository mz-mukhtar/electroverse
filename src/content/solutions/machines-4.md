---
reviewed: false
---

## Given

A: 220/110 V, $Z_A = 1.7 + j2.4$ Ω at the high-voltage side. B: 220/110 V, or 220/112 V on its other tapping, $Z_B = 1.2 + j3.0$ Ω. Bus 220 V. The exciting branches are neglected.

## Method

Refer both impedances to the load side, then apply the divider of currents, and the difference of the voltages for the circulating current.

## Steps

1. With equal ratios, dividing by $2^2$: $Z_A = 0.425 + j0.600 = 0.735$ Ω at 54.7°, and $Z_B = 0.300 + j0.750 = 0.808$ Ω at 68.2°.
2. No load: the two secondaries give 110 V each, so SW2 has 0 V across it and no current circulates.
3. Load 6.05 Ω. The two impedances in parallel are $0.187 + j0.339$ Ω, and with the load $6.237 + j0.339$ Ω, that is 6.246 Ω.

$$
I_L = \frac{110}{6.246} = 17.61 \ \text{A}, \qquad V = 17.61 \times 6.05 = 106.5 \ \text{V}
$$

4. $|Z_A + Z_B| = 1.532$ Ω, so $I_A = 17.61 \times 0.808 / 1.532 = 9.28$ A and $I_B = 17.61 \times 0.735 / 1.532 = 8.45$ A. Their arithmetic sum is more than 17.61 A because they are not in phase.
5. B on 220/112: $112 - 110 = 2.0$ V across SW2. B's impedance referred through $(220/112)^2 = 3.858$ is $0.311 + j0.777$ Ω, so

$$
I_{circ} = \frac{2.0}{|0.736 + j1.377|} = 1.28 \ \text{A}
$$

6. Leads crossed: $110 + 110 = 220$ V across SW2. Closing it would drive about 140 A.
7. A Y-Y and a Y-Δ bank have secondaries 30° apart, so a difference voltage remains whatever the tappings.

## Answers

| Quantity | Value |
|---|---|
| Across SW2, equal ratios | 0 V |
| $I_A$, $I_B$, load current, load voltage at 6.05 Ω | 9.28 A, 8.45 A, 17.61 A, 106.5 V |
| Across SW2, B on 220/112 | 2.0 V |
| Circulating current, B on 220/112 | 1.28 A |
| Across SW2, leads crossed | 220 V |
