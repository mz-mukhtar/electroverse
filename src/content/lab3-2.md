---
reviewed: false
circuits: dc, c4, none, r7, type2
---

## Aim

To see how negative feedback changes an amplifier's gain, input and output resistance and bandwidth.

## Before you start

You should know the common-emitter amplifier and Bode plots.

Draw the four kinds of feedback as block diagrams, and make a table of what each does to input and output resistance. List the advantages and disadvantages of feedback.

## Theory

Feedback returns part of the output to the input. **Negative** feedback subtracts it. With an amplifier of gain $A = v_o / v_{in}$ and a feedback network $\beta = v_f / v_o$,

$$
v_s = v_{in} + v_f
$$

so the gain with feedback is

$$
A_f = \frac{v_o}{v_s} = \frac{A}{1 + \beta A}
$$

The **sacrifice factor** is the gain given up:

$$
S = \frac{A}{A_f} = \frac{v_s}{v_{in}} = 1 + \beta A
$$

When $\beta A \gg 1$, $A_f \approx 1/\beta$: the gain depends on the feedback network and hardly on the transistor. The connections are called series-series, series-parallel, parallel-series and parallel-parallel, and each affects the input and output resistance differently.

An unbypassed emitter resistor $R_E$ is series feedback:

$$
A \approx -\frac{R_C}{r_e + R_E} \qquad r_e \approx \frac{V_T}{I_E}
$$

A resistor from collector to base is parallel feedback from the output voltage.

### Input and output resistance

With $v_1$ applied through $R_1$ and $v_{in}$ reaching the input, and with $v_{oo}$ the open-circuit output and $v_{out}$ the output with load $R_L$:

$$
R_i = R_1 \frac{v_{in}}{v_1 - v_{in}} \qquad R_o = R_L \frac{v_{oo} - v_{out}}{v_{out}}
$$

Accuracy is best when each voltage is halved, and then the resistance equals the one you added.

### Bandwidth from a square wave

For a single RC limit, the time between 10 % and 90 % is $2.2 RC$, so

$$
f_2 = \frac{0.35}{t_r} \qquad f_1 = \frac{0.35}{t_f}
$$

where $t_r$ is the rise time of the low-pass part and $t_f$ the time the high-pass part takes to decay from 90 % to 10 %.

## Circuit

In order: the DC check, C4 across R6 and R7, C4 removed, C4 across R7 only, and the second type of feedback with RD from collector to base.

## Apparatus

The manual's parts list numbers its components differently from its figures. The bench follows the figures.

| Part | On this bench |
|---|---|
| Bias resistors R3, R4 | 100 kΩ, 27 kΩ |
| Collector resistor R5 | 4.7 kΩ |
| Emitter resistors R6, R7 | 33 Ω, 1.8 kΩ |
| C1, C2, C4 | 0.2 µF, 10 µF, 680 µF |
| RD (decade) | RD |
| Supply | 12 V |
| Source resistance | RS, 600 Ω, chosen for this app |

## Procedure

1. Open **Experiment** and, with no signal, read $V_B$, $V_E$ and $V_{CE}$.
2. With C4 across R6 and R7, find the gain at 1 kHz, the input and output resistance, and the two half-power frequencies. Keep the output undistorted.
3. Remove C4 and repeat.
4. Connect C4 across R7 only and repeat.
5. For the second circuit, adjust RD until $V_{CE}$ = 5 V, then repeat steps 1 and 2 with C4 left in place.

**To discuss:** Which kind of feedback does each circuit use? How do gain, bandwidth and resistances move together?

## Predict

Answer these before you run anything.

1. Which of the three positions of C4 gives the most gain? Which the least?
2. Which gives the widest bandwidth?
3. Roughly what gain do you expect with no capacitor?
4. Does feedback from R6 raise or lower the input resistance?
