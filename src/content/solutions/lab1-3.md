---
reviewed: false
---

## Given

R1 = R2 = 100 Ω, R3 = 200 Ω, R4 the unknown near 200 Ω. The manual gives no supply or galvanometer resistance: E = 5 V and RG = 100 Ω are assumed.

## Method

Balance comes from the two dividers being equal. Off balance, replace the bridge by its Thevenin equivalent seen from the galvanometer.

## Steps

1. Balance: $R_4 = R_3 R_2 / R_1 = 200$ Ω.
2. Thevenin resistance:

$$
R_{th} = R_1 \parallel R_3 + R_2 \parallel R_4 = 66.7 + 66.7 = 133.3 \text{ }\Omega
$$

3. Open-circuit voltage and galvanometer current:

$$
V_{oc} = E \left( \frac{R_4}{R_2 + R_4} - \frac{R_3}{R_1 + R_3} \right) \qquad I_G = \frac{V_{oc}}{R_{th} + R_G}
$$

4. For 1 Ω above balance: $V_{oc} = 5 (201/301 - 200/300) = 5.537$ mV and $I_G = 5.537 / 233.4 = 23.72$ µA.
5. Both grow in step with the change in R4 and with E. The sensitivity is about 23.7 µA per ohm and, across the galvanometer, 2.37 mV per ohm.

## Compared with the simulator

A linear circuit: the two agree to the digits shown.
