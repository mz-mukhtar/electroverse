---
reviewed: false
---

## Given

R1 = 1 kΩ, R2 = 10 kΩ, R3 = 100 kΩ, R4 = 1 Ω, C1 = 100 nF, C2 = 1 nF, V1 = 10 V, and a meter of 10 kΩ/V.

## Method

At DC the capacitors are open, leaving one series loop. A meter adds its resistance in parallel. For the response, treat the circuit as two impedance dividers.

## Steps

1. DC current $10 / 111 \text{ k}\Omega = 90.1$ µA, so V(R1) = 0.090 V, V(R2) = 0.901 V and V(R3) = 9.009 V.
2. On R3 the 10 V range is 100 kΩ and reads 8.20 V; the 100 V range is 1 MΩ and reads 8.92 V.
3. For 1 % error the meter needs 99 times the resistance it sees: 981 kΩ on R3, 901 kΩ on R2, 98 kΩ on R1.
4. With R3 open and R4 a wire:

$$
\frac{V_o}{V_i} = \frac{Z_a}{Z_a + 1/j \omega C_1} \cdot \frac{1}{1 + j \omega R_2 C_2} \qquad Z_a = R_1 \parallel \left( R_2 + \frac{1}{j \omega C_2} \right)
$$

5. The gain peaks near 5.3 kHz. Below, C1 blocks; above, C2 shorts the output.
6. The remaining values in the table come from this circuit with R3 and R4 included.

## Compared with the simulator

A linear circuit: the two agree closely.
