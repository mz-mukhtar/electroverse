---
reviewed: false
---

## Given

220 V, 1500 rpm, 9 A. Brush drop 2 V. Series winding effect 0.015 A and armature reaction 0.004 A of field current per armature ampere. The readings are those of the calculated model, not measurements.

## Method

Resistance by $V/I$; the characteristics from $V = E - I_a R - 2$, with $E$ read from the open-circuit curve at the effective field current.

## Steps

1. **Resistances** at 25 °C: armature 1.006 Ω, shunt field 184.5 Ω, series field 0.126 Ω. Multiplied by $310/260$: 1.20, 220 and 0.150 Ω.
2. **Open circuit.** Rising: 34.3 V at 0.05 A, 58.3 V at 0.1 A, 167.9 V at 0.5 A, 220.0 V at 0.934 A. Falling back to zero leaves 12 V, against 6 V before the field was first raised.
3. The tangent at the start of the curve has a slope of about 620 Ω: the critical resistance.
4. **At 9 A** the armature and brushes take $9 \times 1.2 + 2 = 12.8$ V, and armature reaction cancels $9 \times 0.004 = 0.036$ A of field current.
5. **Separately excited at 9 A:** effective field $0.934 - 0.036 = 0.898$ A, where $E = 218.9$ V, so $V = 218.9 - 10.8 - 2 = 206.1$ V. Regulation $(220 - 206.1)/206.1 = 6.7$ %.
6. To hold 220 V at 9 A: $E = 220 + 10.8 + 2 = 232.8$ V needs 1.073 A effective, so $I_f = 1.109$ A.
7. A shunt generator cannot give 220 V at 9 A with this field winding, so its constant voltage is taken as 200 V.

## Answers

| Terminal voltage (V) | 0 A | 3 A | 6 A | 9 A |
|---|---|---|---|---|
| Separately excited | 220.0 | 215.4 | 210.7 | 206.1 |
| Shunt | 220.1 | 212.8 | 205.2 | 197.0 |
| Cumulative compound, long shunt | 221.7 | 219.5 | 217.3 | 215.0 |
| Differential compound, long shunt | 218.0 | 202.6 | 182.3 | 145.1 |
| Series | 6.0 | 21.2 | 34.3 | 45.7 |

Field current for constant voltage at 9 A: 1.109 A separately excited at 220 V, 0.884 A shunt at 200 V, 0.751 A cumulative at 200 V.
