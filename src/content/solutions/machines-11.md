---
reviewed: false
---

## Given

220 V, $R_a = 1.2$ Ω, series winding 0.15 Ω, brush drop 2 V, field current 0.883 A. The readings are those of the calculated model, not measurements.

## Method

Ohm's law in the armature circuit, with the back EMF from the speed.

## Steps

1. **Starting** with no resistance: $(220 - 2)/1.2 = 182$ A, twenty times the rated current. For 18 A: $R = 218/18 - 1.2 = 10.9$ Ω.
2. **No load** at 1500 rpm: at 220 V, $I_a = 0.550$ A, so $V I - I^2 R = 120.6$ W. At 120 V, with $I_f$ about 0.26 A to hold the speed, 0.66 A and about 79 W. The line through them against $V^2$ meets zero at 61 W, the mechanical loss.
3. **Shunt motor at 9 A:** $E_b = 220 - 9 \times 1.2 - 2 = 207.2$ V, 1451 rpm, and $T = 207.2 \times 9 / (2\pi \times 1451/60) = 12.27$ Nm.
4. Speed regulation from 1500 to 1451 rpm: $(1500 - 1451)/1451 = 3.4$ %.
5. With 5 Ω added: $E_b = 220 - 9 \times 6.2 - 2 = 162.2$ V and 1136 rpm.

## Answers

| Motor | Speed at 0.55 A | Speed at 9 A | Torque at 9 A | Regulation |
|---|---|---|---|---|
| Shunt | 1500 rpm | 1451 rpm | 12.27 Nm | 3.4 % |
| Cumulative compound | 1494 rpm | 1366 rpm | 12.95 Nm | 9.4 % |
| Differential compound | 1505 rpm | 1545 rpm | 11.45 Nm | −2.6 % |

Starting current with no starter 182 A; least starter 10.9 Ω; mechanical loss 60 W.
