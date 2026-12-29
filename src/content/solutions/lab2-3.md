---
reviewed: false
---

## Given

6 V RMS at 50 Hz (8.49 V peak), 0.5 Ω source resistance, R1 = 18 Ω, R3 = 56 Ω, C1 = C2 = 1000 µF, and a 6.2 V zener.

## Method

Take 0.8 V for each conducting diode. The capacitor discharges almost linearly between peaks, and the RC section divides both the DC and, more strongly, the ripple.

## Steps

1. Bridge with C1, load $R'_L = 18 + 56 = 74$ Ω:

$$
E_{1dc} = \frac{E_{1m}}{1 + \dfrac{1}{4 f C_1 R'_L}} = \frac{6.89}{1 + 1/14.8} = 6.45 \text{ V}
$$

2. Ripple factor $\gamma_1 = V_r / (2 \sqrt3 E_{1dc}) = 0.039$.
3. After the filter, $E_{2dc} = 6.45 \times 56/74 = 4.88$ V and

$$
\gamma_2 = \frac{\gamma_1}{2 \omega C_2 (R_1 \parallel R_3)} = 0.0045
$$

4. Doubling C1 about halves the ripple.
5. Regulation: the load is 1 kΩ in parallel with (56 Ω + Rx). At 6 V RMS and Rx = 54 Ω there is not enough voltage to reach 6.2 V, so the zener does not conduct. At 8 V RMS it holds about 6.65 V with 56 mA in the zener.

The ripple and regulation figures in the table that have no formula above are reference values for this circuit with typical diode models.

## Compared with the simulator

A real diode's drop changes with current, so these simple estimates are a few percent out. The one row that can differ by more is the zener current at Rx = 200 Ω: the zener is only just starting to conduct, and 0.06 mA is rounded to one digit.
