---
reviewed: false
---

## Aim

To connect three single-phase units as a three-phase transformer in four ways, to find the ratio of each, to do no-load, short-circuit and load tests, and to work out the efficiency.

## Before you start

**Three-phase voltage can kill.** Connect the supply last and disconnect it first, have the variac at zero when you switch on, and never change a connection while it is live. Short-circuit the low-voltage side only with the supply at zero.

The manual gives no ratings, so the ratings here are assumed typical values. Write down the line and phase voltages of a star and of a delta winding.

## Theory

In a star connection the line voltage is $\sqrt{3}$ times the winding's voltage and the line current equals the winding's current. In a delta connection the voltages are equal and the line current is $\sqrt{3}$ times the winding's. So the line voltage ratio of a bank depends on how each side is joined: in Y-Y and Δ-Δ it is the ratio of one unit, and in Y-Δ and Δ-Y it is $\sqrt{3}$ times larger or smaller.

A delta-delta bank can keep running with one unit taken out, as open delta, at about 58 % of its rating.

Three-phase power is read with two wattmeters. Their sum is the total power. Below a power factor of 0.5 one of them reads backwards and counts as negative.

No load and short circuit give, for one phase,

$$
\cos\varphi_0 = \frac{P_{oc}}{\sqrt{3} V_1 I_0}, \qquad R_{sh} = \frac{P_{sh}}{3 I_{ph}^2}, \qquad Z_{sh} = \frac{V_{ph}}{I_{ph}}, \qquad X_{sh} = \sqrt{Z_{sh}^2 - R_{sh}^2}
$$

and the efficiency at a share $\beta$ of rated current is

$$
\eta = 1 - \frac{\beta^2 P_{sh} + P_{oc}}{\beta S \cos\varphi + \beta^2 P_{sh} + P_{oc}}
$$

with $S$ the three-phase rating, $P_{oc}$ the no-load loss at rated voltage and $P_{sh}$ the short-circuit loss at rated current.

## Circuit

The diagram on the bench redraws for the connection and the test.

## Apparatus

| In the manual | Here |
|---|---|
| Transformer bank, or one three-phase unit | three 1 kVA, 220/110 V units |
| Three-phase autotransformer | the three-phase variac |
| Voltmeters, ammeters, two wattmeters | the meters under the diagram |
| Resistors and capacitor as load | the load selector and its setting |

## Procedure

1. Read the nameplate. Do not exceed the rated voltages or currents.
2. For each of Y-Y, Δ-Δ, Y-Δ and Δ-Y, apply rated voltage to the primary, read the secondary voltage and find the ratio.
3. **No load.** Raise the primary from 0.5 to 1.2 of rated voltage. At each step record the voltages, the current and both wattmeters. Plot the current, power and power factor against voltage.
4. **Short circuit.** With the secondary shorted, raise the voltage until the current is 0.5, 0.75 and 1.0 of rated. Find the resistance, reactance and power factor.
5. **Load.** At rated primary voltage, raise the load in steps with a resistive load, then with a 0.7 capacitive one. Plot the secondary voltage against load current.
6. Work out the efficiency at ¼, ½, ¾ and full load and plot it against output power.

## Predict

Answer these before you switch on.

1. What decides the voltage ratio of a three-phase transformer?
2. Why is a star-star transformer seldom used with neutrals that are not earthed?
3. Why is a delta tertiary winding added to a star-star transformer?
4. Can that tertiary winding supply a load?
5. Compare one three-phase transformer with three single-phase ones.
6. Where does the flux go in a three-limb three-phase core?
