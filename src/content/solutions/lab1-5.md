---
reviewed: false
---

## Given

C = 8 µF, R = 1 MΩ, a peak current of 20 µA wanted, and optionally a voltmeter of 10 MΩ.

## Method

A step into R and C gives an exponential with time constant RC. A voltmeter across C makes a divider with R and shortens the time constant.

## Steps

1. $E = 20 \text{ µA} \times 1 \text{ M}\Omega = 20$ V and $\tau = RC = 8$ s.
2. Then

$$
i(t) = 20 \, e^{-t/8} \text{ µA} \qquad v_C(t) = 20 \left( 1 - e^{-t/8} \right) \text{ V}
$$

3. At one time constant, for example, $i = 20 \times 0.368 = 7.36$ µA and $v_C = 12.64$ V.
4. With the 10 MΩ meter the final voltage is $20 \times 10/11 = 18.18$ V and $\tau' = (1 \parallel 10) \text{ M}\Omega \times 8 \text{ µF} = 7.27$ s.
5. The RL part is a demonstration on a square wave with $\tau = L/R$; the manual gives no values.

## Compared with the simulator

The one row that can differ is the current at 60 s: it is so small that the reference is rounded to a single digit, 0.01 µA.
