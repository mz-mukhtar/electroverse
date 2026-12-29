---
reviewed: false
---

## Aim

To learn how a direct-current bridge measures resistance, and how small a change in resistance it can show.

## Before you start

You should be able to use Ohm's law, Kirchhoff's laws, the voltage divider rule and Thevenin's theorem.

Prepare a table with a column for the change in the unknown resistance, one for the galvanometer current, one for the voltage across the galvanometer and one for the open-circuit voltage. You will fill it in twice, once for each supply voltage.

## Theory

A bridge compares an unknown resistance with known ones. You read it at **balance**, when the detector shows nothing. Because you only look for zero, the result does not depend on how well the detector is calibrated.

The Wheatstone bridge has two voltage dividers across one source: $R_1$ above $R_3$, and $R_2$ above $R_4$. Call the junction of $R_1$ and $R_3$ point $c$, and the junction of $R_2$ and $R_4$ point $d$. The galvanometer is connected between them.

### Balance

The bridge is balanced when no current flows through the galvanometer, so $V_{cd} = 0$. The drops across $R_1$ and $R_2$ are then equal:

$$
I_1 R_1 = I_2 R_2
$$

With no current in the middle branch, each side is a simple series circuit:

$$
I_1 = I_3 = \frac{E}{R_1 + R_3} \qquad I_2 = I_4 = \frac{E}{R_2 + R_4}
$$

The printed manual has a misprint here: its first fraction shows $R_2$ where $R_3$ belongs.

Putting these together gives the balance condition:

$$
R_1 R_4 = R_2 R_3 \qquad \text{so} \qquad R_4 = R_3 \, \frac{R_2}{R_1}
$$

$R_1$ and $R_2$ are the **ratio arms** and $R_3$ is the **standard arm**. If $R_4$ is the unknown, adjust $R_3$ until the detector reads zero and then work out $R_4$. The source voltage does not appear in the result.

### Near balance

Change $R_4$ a little and the bridge goes out of balance. Seen from the galvanometer, the rest of the circuit can be replaced by its Thevenin equivalent. With no resistance in series with the source, the open-circuit voltage from $d$ to $c$ is:

$$
V_{oc} = E \left( \frac{R_4}{R_2 + R_4} - \frac{R_3}{R_1 + R_3} \right)
$$

$$
R_{th} = \frac{R_1 R_3}{R_1 + R_3} + \frac{R_2 R_4}{R_2 + R_4}
$$

The galvanometer, with resistance $R_G$, then carries

$$
I_G = \frac{V_{oc}}{R_{th} + R_G}
$$

### Sensitivity

The **current sensitivity** is the change in galvanometer current for a small change in the unknown:

$$
S_I = \frac{\Delta I_G}{\Delta R_x}
$$

The **voltage sensitivity** is the matching change in the voltage $V_G = I_G R_G$ across the galvanometer while it is connected:

$$
S_V = \frac{\Delta V_G}{\Delta R_x} = S_I \, R_G
$$

$V_G$ is not the same as $V_{oc}$: with the galvanometer connected it draws current, so $V_G$ is smaller.

A higher source voltage raises both. A galvanometer with less resistance draws more current. One with more resistance has more voltage across it.

A real galvanometer is read in scale divisions. If it moves $C_i$ millimetres for each microampere, the sensitivity in divisions per ohm is $C_i \, \Delta I_G / \Delta R_x$, with the divisions in place of millimetres. The simulator has no scale, so work in amperes.

## Circuit

The first drawing has the galvanometer (ammeter **A1**) with its resistance **RG**. The second replaces them with a voltmeter, which draws no current, so it reads $V_{oc}$.

A1 reads positive when current flows from point $d$ to point $c$. VM1 reads $V_d - V_c$. Both are positive when $R_4$ is made larger than its balance value. The bench measures the voltage across **RG** the other way round, from $c$ to $d$, so that reading is then negative: its size is $V_G$.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| DC source $E$ | value not given | 5 V, chosen for this app |
| $R_1$ | 100 Ω | 100 Ω |
| $R_2$ | equal to $R_1$ | 100 Ω |
| $R_3$, decade resistance box | first set near 200 Ω | 200 Ω to start |
| Unknown $R_4$ | value not given | 200 Ω, chosen for this app |
| Galvanometer and its resistance $R_G$ | value not given | ammeter A1 and 100 Ω, chosen for this app |
| Voltmeter | not listed | used for the second drawing |

The manual also shows a resistor in series with the source and mentions two switches. It gives no value for the resistor and the switches are not in its drawings, so this bench has neither.

## Procedure

1. Open **Experiment** and choose the circuit with the galvanometer.
2. Set $R_3$ a little below and then a little above 200 Ω. Run each time and note which way the current flows.
3. Adjust $R_3$ until the galvanometer reads zero. Record $R_1$, $R_2$ and $R_3$, and work out $R_4$.
4. To measure other unknowns, give $R_4$ three or four different values and balance the bridge for each. A classmate can set them so that you do not know them.
5. Return to balance. Raise $R_4$ above its balance value in steps of 0.1 Ω, up to 1 Ω. At each step record the current in **A1** and the voltage across **RG**. That voltage is $V_G$, and $S_V$ comes from it.
6. Switch to the circuit with the voltmeter and repeat the steps. It reads the open-circuit voltage $V_{oc}$, which is a different quantity from $V_G$.
7. Raise $E$ and repeat steps 5 and 6.
8. Plot $I_G$ and $V_G$ against $\Delta R_x$. The slopes are $S_I$ and $S_V$.

The manual asks for the detector voltage without saying whether the galvanometer stays connected. Here $S_V$ is taken with it connected. Compare $V_G$ with $V_{oc}$ and explain the difference.

**To discuss:** How accurate can this way of measuring resistance be, and what limits it? Do the sensitivities from your plots agree with your calculations?

## Predict

Answer these before you run anything.

1. With $R_1 = R_2$, what must $R_3$ be, compared with $R_4$, for balance?
2. If $R_3$ is set too high, which point is at the higher voltage, $c$ or $d$?
3. If you double $E$, what happens to the balance value of $R_3$? What happens to the sensitivities?
4. Which will be larger for the same $\Delta R_x$: the voltage with the galvanometer connected, or without it? Why?
5. Derive $S_I$ and $S_V$ for a small change in $R_4$ near balance.
