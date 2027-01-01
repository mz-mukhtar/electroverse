---
reviewed: false
---

## Given

1 kVA, 220/110 V, 50 Hz, rated currents 4.55 A and 9.09 A. The readings below are what the bench's calculated model shows at these settings. They are not measurements.

## Method

Resistance by $V/I$ and the temperature rule; $R_c$ and $X_m$ from the open-circuit test; $R_{sh}$ and $X_{sh}$ from the short-circuit test; efficiency from the two losses.

## Steps

1. **Resistance.** The high-voltage winding takes 3.000 A at 2.139 V, so $R_{25} = 0.713$ Ω and $R_{75} = 0.713 \times 310/260 = 0.850$ Ω. The low-voltage winding reads 0.178 Ω, so 0.212 Ω at 75 °C. Referred to high voltage this is $4 \times 0.212 = 0.849$ Ω, the same as the primary.
2. **Open circuit** at 220 V: $I_0 = 0.229$ A, $P_0 = 20.0$ W, secondary 109.8 V. The ratio is $220 / 109.8 = 2.00$.

$$
\cos\varphi_0 = \frac{20.0}{220 \times 0.229} = 0.397
$$

3. $R_c = 220^2 / 20.0 = 2420$ Ω. The core-loss current is $220/2420 = 0.0909$ A, so $I_m = \sqrt{0.229^2 - 0.0909^2} = 0.210$ A and $X_m = 220/0.210 = 1047$ Ω.
4. **Short circuit** at 4.545 A: $V = 13.36$ V, $P = 35.1$ W.

$$
R_{sh} = \frac{35.1}{4.545^2} = 1.70 \ \Omega, \qquad Z_{sh} = \frac{13.36}{4.545} = 2.94 \ \Omega, \qquad X_{sh} = \sqrt{2.94^2 - 1.70^2} = 2.40 \ \Omega
$$

5. $R_{sh}$ agrees with twice the resistance of step 1.
6. **Efficiency** at 0.7 power factor: $\eta = 700x / (700x + 20.0 + 35.1 x^2)$. At $x = 0.25$ this is $175 / 197.2$. Greatest at $x = \sqrt{20.0/35.1} = 0.755$, where $\eta = 93.0$ %.
7. **Load test** at 9.09 A, with 109.8 V at no load. Resistive: $V_2 = 105.84$ V, $P_1 = 1017$ W, so $\eta = 105.84 \times 9.09 / 1017 = 94.6$ % and regulation $(109.8 - 105.8)/109.8 = 3.6$ %. At 0.7 lagging, 103.24 V: 6.0 %. At 0.7 leading, 110.83 V: −0.9 %, a rise.
8. **Core losses.** At 25 Hz $P_c = 8.50$ W and at 50 Hz $P_c = 20.0$ W, so $P_c/f$ is 0.34 and 0.40. The slope is $k_2 = 0.06/25 = 0.0024$ and $k_1 = 0.34 - 0.0024 \times 25 = 0.28$. At 50 Hz the hysteresis loss is $0.28 \times 50 = 14$ W and the eddy-current loss $0.0024 \times 50^2 = 6$ W.

## Answers

| Quantity | Value |
|---|---|
| Resistance at 75 °C, high and low voltage | 0.850 Ω, 0.212 Ω |
| $\cos\varphi_0$, $R_c$, $X_m$ (high-voltage side) | 0.397, 2420 Ω, about 1045 Ω |
| $R_{sh}$, $X_{sh}$ (high-voltage side) | 1.70 Ω, 2.40 Ω |
| Efficiency at 0.7 pf, ¼, ½, ¾, full load | 88.8, 92.4, 93.0, 92.7 % |
| Load of greatest efficiency | 0.755 of full load |
| Regulation at full load: unity, lagging, leading | 3.6, 6.0, −0.9 % |
| $k_1$, $k_2$ | 0.28, 0.0024 |

On a real transformer the core saturates, so the exciting current is peaked and $X_m$ falls as the voltage rises. This model's core is linear and does not show that.
