---
reviewed: false
---

## Given

Direct on line the motor takes 25.7 A and gives 27.7 Nm at standstill. These are the figures of the calculated model.

## Method

Reduced voltage scales the direct values; a series impedance is worked with the equivalent circuit.

## Steps

1. **Star-delta**: $25.7/3 = 8.57$ A and $27.7/3 = 9.24$ Nm.
2. **Auto-transformer 65 %**: motor $0.65 \times 25.7 = 16.7$ A, supply $0.65^2 \times 25.7 = 10.9$ A, torque $0.4225 \times 27.7 = 11.7$ Nm.
3. **Auto-transformer 80 %**: 20.6 A, 16.5 A and 17.7 Nm.
4. **Reactor**, 8 Ω per line: the delta is equivalent to a star of one third the impedance; adding $j8$ gives 14.0 A, and the winding voltage that is left gives 8.16 Nm.
5. **Rotor resistance**, 5.4 Ω per phase, 21.6 Ω referred: 15.8 A and 41.1 Nm.
6. To halve the supply current of direct starting, $k = \sqrt{0.5} = 0.707$.

## Answers

| Method | Motor line A | Supply A | Torque Nm |
|---|---|---|---|
| Direct on line | 25.7 | 25.7 | 27.7 |
| Star-delta | 8.57 | 8.57 | 9.24 |
| Auto-transformer 65 % | 16.7 | 10.9 | 11.7 |
| Auto-transformer 80 % | 20.6 | 16.5 | 17.7 |
| Stator reactor | 14.0 | 14.0 | 8.16 |
| Rotor resistance | 15.8 | 15.8 | 41.1 |

Only rotor resistance raises the torque while lowering the current. The rotor is wound, with slip rings.
