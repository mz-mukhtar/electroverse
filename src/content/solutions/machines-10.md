---
reviewed: false
---

## Given

$R_1 = 1.2$ Ω, $R_2 = 1.4$ Ω, no brush drop. Load 25 Ω.

## Method

One node, the bus bar: the generators' currents add up to the load current.

## Steps

1. With $E_1 = E_2 = 230$ V:

$$
V \left( \frac{1}{1.2} + \frac{1}{1.4} + \frac{1}{25} \right) = \frac{230}{1.2} + \frac{230}{1.4}, \qquad V = 224.2 \ \text{V}
$$

2. $I_1 = (230 - 224.2)/1.2 = 4.83$ A and $I_2 = (230 - 224.2)/1.4 = 4.14$ A. The machine with the smaller resistance takes more.
3. No load with $E_2 = 220$ V: $I = 10 / 2.6 = 3.85$ A, out of G1 and into G2.
4. G1 floats when $V = E_1 = 230$ V. Then G2 alone gives $230/25 = 9.2$ A, so $E_2 = 230 + 9.2 \times 1.4 = 242.9$ V.
5. Crossed leads would put $230 + 220 = 450$ V round 2.6 Ω, about 170 A.

## Answers

| Quantity | Value |
|---|---|
| Bus voltage, $I_1$, $I_2$ at 230 V each | 224.2 V, 4.83 A, 4.14 A |
| Circulating current, 230 V and 220 V | 3.85 A |
| $E_2$ at which G1 floats | 242.9 V |
