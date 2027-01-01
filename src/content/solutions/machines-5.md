---
reviewed: false
---

## Given

380 V delta, 50 Hz, 4 poles. Per phase: $R_1 = 8.4$, $R_2' = 7.2$, $X_1 = X_2' = 10.5$, $X_m = 240$, $R_c = 3900$ Ω. These are the assumed values of a calculated model.

## Method

Replace the stator and exciting branch by their Thévenin equivalent, then use the torque formula.

## Steps

1. $n_s = 60 \times 50 / 2 = 1500$ rpm and $\omega_s = 157.1$ rad/s.
2. The Thévenin equivalent seen from the rotor is $V_{th} = 363$ V behind $7.72 + j10.28$ Ω.
3. The greatest torque is at

$$
s_{max} = \frac{R_2'}{\sqrt{R_{th}^2 + (X_{th} + X_2')^2}} = \frac{7.2}{22.17} = 0.325
$$

4. Its size is

$$
T_{max} = \frac{3 V_{th}^2}{2 \omega_s (R_{th} + 22.17)} = 42.1 \ \text{Nm}
$$

5. At standstill, $s = 1$: $T = 3 \times 363^2 \times 7.2 / (157.1 \times (14.92^2 + 20.78^2)) = 27.7$ Nm.
6. For the greatest torque at standstill the rotor circuit must be 22.17 Ω referred, so 14.97 Ω must be added: $14.97 / 4 = 3.74$ Ω in each rotor phase.

## Answers

| Quantity | Value |
|---|---|
| Greatest motoring torque | 42.2 Nm at slip 0.325 |
| Starting torque | 27.7 Nm |
| Resistance per rotor phase for greatest torque at starting | 3.74 Ω |
| Rated point | 1427 rpm, slip 0.049, 15.1 Nm |
