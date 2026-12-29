---
reviewed: false
---

## Given

Figure 3: a 10 V source with 100, 330, 560, 470, 1000 and 220 Ω. Figure 4: 10 V, 470 Ω, 330 Ω and 220 Ω, with terminals a and b.

## Method

Combine resistors from the far end to find the total current, then divide it back through the network. For figure 4, find the open-circuit voltage and the resistance seen from a and b.

## Steps

1. 1 kΩ and 220 Ω in parallel make 180.3 Ω. Adding 560 and 470 gives 1210.3 Ω, which in parallel with 330 Ω is 259.3 Ω. With the 100 Ω the total is 359.3 Ω.
2. The source current is $10 / 359.3 = 27.83$ mA, so the 100 Ω drops 2.783 V and the 330 Ω has 7.217 V.
3. The 330 Ω takes 21.87 mA and the right-hand branch 5.96 mA, which splits into 1.08 mA (1 kΩ) and 4.89 mA (220 Ω).
4. Thevenin and Norton:

$$
V_{th} = 10 \times \frac{330}{800} = 4.125 \text{ V} \qquad R_{th} = 220 + \frac{470 \times 330}{800} = 413.9 \text{ }\Omega \qquad I_N = \frac{V_{th}}{R_{th}} = 9.97 \text{ mA}
$$

5. With 100 Ω across a and b:

$$
I_L = \frac{4.125}{413.9 + 100} = 8.03 \text{ mA} \qquad V_L = 0.803 \text{ V}
$$

## Compared with the simulator

A linear resistor circuit: the two agree to the digits shown.
