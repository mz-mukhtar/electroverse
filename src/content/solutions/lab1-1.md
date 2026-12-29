---
reviewed: false
---

## Given

Figure 1: R1 = 1 kΩ from the source, then R2 = 10 kΩ and R3 = 15 kΩ in parallel, with E = 7 V and 10 V. Figure 2: E1 = 6 V, E2 = 2.73 V, R4 = 2.2 kΩ, R5 = 1 kΩ, R6 = 1.5 kΩ.

## Method

Reduce the first circuit to one resistance. For the second, write Kirchhoff's current law at the middle node: one unknown voltage gives every current.

## Steps

1. Equivalent resistance of figure 1:

$$
R_{eq} = R_1 + \frac{R_2 R_3}{R_2 + R_3} = 1 + \frac{10 \times 15}{25} = 7 \text{ k}\Omega
$$

2. At 7 V, $I_1 = 7 / 7 \text{ k}\Omega = 1$ mA and $V_3 = E - I_1 R_1 = 6$ V, so $I_2 = 0.6$ mA and $I_3 = 0.4$ mA. At 10 V everything grows by 10/7.
3. The source delivers $E I_1$: 7.0 mW at 7 V and 14.3 mW at 10 V.
4. The manual asks for 6 mA in R2. That would need 70 V, so 0.6 mA (E = 7 V) is taken instead.
5. For figure 2, with $V$ the middle node in volts and resistances in kΩ:

$$
\frac{V - 6}{2.2} + \frac{V - 2.73}{1} + \frac{V}{1.5} = 0 \quad \Rightarrow \quad V = 2.573 \text{ V}
$$

6. $I_4 = 1.558$ mA, $I_5 = -0.157$ mA (it flows out of E2's positive terminal into the circuit) and $I_6 = 1.715$ mA. E1 supplies 9.35 mW and E2 0.43 mW.
7. Colour codes: R4 red red red, R5 brown black red, R6 brown green red.

## Compared with the simulator

A linear resistor circuit: the two agree to the digits shown.
