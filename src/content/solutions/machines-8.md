---
reviewed: false
---

## Given

$R_1 = 8.4$ Ω per phase at 75 °C, from the DC test. The readings are those of the calculated model, not measurements.

## Method

Exciting branch from the no-load test, series branch from the blocked-rotor test, output from the generator's meters.

## Steps

1. **No load** at 380 V: $I_0 = 2.63$ A, $P_0 = 219$ W. The line of $P_0$ against $V^2$ meets zero at about 60 W.
2. $I_{ph} = 2.63/\sqrt{3} = 1.52$ A and $P_{cu0} = 3 \times 1.52^2 \times 8.4 = 58$ W, so $P_{Fe} = 219 - 60 - 58 = 101$ W.
3. $R_c = 3 \times 380^2 / 101 = 4280$ Ω, $I_c = 0.089$ A, $I_m = 1.516$ A and $X_m = 251$ Ω.
4. **Blocked rotor** at 4.99 A: 73.7 V and 374 W. $I_{ph} = 2.88$ A.

$$
R_{sc} = \frac{374}{3 \times 2.88^2} = 15.0 \ \Omega, \qquad Z_{sc} = \frac{73.7}{2.88} = 25.6 \ \Omega, \qquad X_{sc} = 20.7 \ \Omega
$$

5. $R_2' = 15.0 - 8.4 = 6.6$ Ω and $X_1 = X_2' = 10.4$ Ω.
6. **Load**, with 22 Ω on the generator: 380 V, 4.87 A, 2594 W, 1429.5 rpm, $V_a = 197.9$ V, $I_a = 9.00$ A, $I_f = 0.900$ A, $R_f = 220$ Ω.

$$
P_{out} = 197.9 \times 9.00 + 9.00^2 \times 1.2 + 0.900^2 \times 220 + 80 = 2136 \ \text{W}
$$

7. Efficiency $2136 / 2594 = 82.3$ %, slip $(1500 - 1429.5)/1500 = 4.7$ %, torque $2136 / 149.7 = 14.3$ Nm, power factor $2594 / (\sqrt{3} \times 380 \times 4.87) = 0.81$.

## Answers

| Quantity | Value |
|---|---|
| Mechanical loss | 60 W |
| $R_c$, $X_m$ | about 4280 Ω and 251 Ω by this method |
| $R_{sc}$, $X_{sc}$ | 15.0 Ω, 20.7 Ω |
| $R_2'$, $X_1 = X_2'$ | 6.6 Ω, 10.4 Ω |
| At 22 Ω load: output, efficiency, slip, torque | 2136 W, 82.3 %, 4.7 %, 14.3 Nm |

The approximate method gives $R_c$ about 10 % above, and $R_2'$ about 8 % below, the values the model is built on (3900 Ω and 7.2 Ω).
