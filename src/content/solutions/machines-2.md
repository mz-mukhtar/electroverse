---
reviewed: false
---

## Given

Three units of 1 kVA, 220/110 V: 3 kVA. The readings below are what the bench's calculated model shows. They are not measurements.

## Method

Ratios from line voltages; no-load and short-circuit quantities per phase; efficiency from the two losses.

## Steps

1. **Ratios**, from the readings at rated primary voltage:

| Connection | V1 line | V2 line | V1 / V2 |
|---|---|---|---|
| Y-Y | 380 | 189.7 | 2.00 |
| Δ-Δ | 220 | 109.8 | 2.00 |
| Y-Δ | 380 | 109.5 | 3.47 |
| Δ-Y | 220 | 190.2 | 1.16 |

2. **No load**, Y-Y at 380 V: $I_0 = 0.228$ A, $W_1 = 69.6$ W, $W_2 = -10.0$ W, so $P_{oc} = 59.6$ W.

$$
\cos\varphi_0 = \frac{59.6}{\sqrt{3} \times 380 \times 0.228} = 0.397
$$

3. **Short circuit**, Y-Y at 4.545 A: 23.14 V line, $W_1 = 95.5$ W, $W_2 = 9.7$ W, so $P_{sh} = 105.2$ W. Per phase, $V = 23.14/\sqrt{3} = 13.36$ V.

$$
R_{sh} = \frac{105.2}{3 \times 4.545^2} = 1.70 \ \Omega, \qquad Z_{sh} = \frac{13.36}{4.545} = 2.94 \ \Omega, \qquad X_{sh} = 2.40 \ \Omega
$$

4. $\cos\varphi_{sh} = 105.2 / (\sqrt{3} \times 23.14 \times 4.545) = 0.578$.
5. **Efficiency** at unity power factor, $S = 3000$ VA. At $\beta = 0.25$ the losses are $0.0625 \times 105.2 + 59.6 = 66.2$ W and the output 750 W, so $\eta = 1 - 66.2/816.2 = 91.9$ %. In the same way for the other loads.

## Answers

| Quantity | Value |
|---|---|
| $P_{oc}$, $\cos\varphi_0$ | about 60 W, 0.397 |
| $P_{sh}$ at rated current | about 105 W |
| $R_{sh}$, $X_{sh}$ per phase, high-voltage side | 1.70 Ω, 2.40 Ω |
| Efficiency at unity pf, β = 0.25, 0.5, 0.75, 1 | 91.9, 94.6, 95.0, 94.8 % |
| Efficiency at 0.7 pf, β = 0.25, 0.5, 0.75, 1 | 88.8, 92.4, 93.0, 92.7 % |

The manual's efficiency formula prints $\cos\beta^2 P_{sh}$ where $\beta S \cos\varphi + \beta^2 P_{sh}$ is meant.
