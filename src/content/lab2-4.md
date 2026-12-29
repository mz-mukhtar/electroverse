---
reviewed: false
circuits: output
---

## Aim

To plot the input and output characteristics of a bipolar junction transistor, and from them find its input resistance, output resistance and current gains.

## Before you start

You should know the structure of an npn transistor and its cut-off, active and saturation regions.

Look up the maximum ratings of the BC107, and draw the axes on which you will plot the two families of curves.

## Theory

A transistor has an emitter, a base and a collector. A small base current controls a much larger collector current. The extra power at the output comes from the supply, not from the transistor. In an npn transistor, a forward-biased base-emitter junction injects electrons into the thin base, and a reverse-biased base-collector junction collects them.

| Region | Base-emitter | Base-collector | Use |
|---|---|---|---|
| Cut-off | reverse | reverse | switch off |
| Active | forward | reverse | amplifier |
| Saturation | forward | forward | switch on |

In the active region

$$
I_C = I_S \left( e^{V_{BE} / (n V_T)} - 1 \right) \qquad I_E = I_C + I_B
$$

with $1 < n < 2$ and $V_T$ about 26 mV at room temperature.

The direct current gains are

$$
\beta_{dc} = \frac{I_C}{I_B} \qquad \alpha = \frac{I_C}{I_E} \qquad \beta = \frac{\alpha}{1 - \alpha}
$$

and at an operating point the small-signal values are slopes of the curves:

$$
r_i = \frac{\Delta V_{BE}}{\Delta I_B} \Big|_{V_{CE}} \qquad r_o = \frac{\Delta V_{CE}}{\Delta I_C} \Big|_{I_B} \qquad \beta_{ac} = \frac{\Delta I_C}{\Delta I_B} \Big|_{V_{CE}}
$$

The **input characteristic** is $I_B$ against $V_{BE}$ at fixed $V_{CE}$. It looks like that of a diode. The **output characteristic** is $I_C$ against $V_{CE}$ at fixed $I_B$.

## Circuit

The same circuit serves for both sets of curves. AB reads the base current and AC the collector current; both are positive into the transistor.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| Transistor | BC107 or BC109 | Q1, BC107 model |
| RB | 100 kΩ (decade box) | RB, 100 kΩ |
| Supplies | two d.c. supplies | VBB and VCC |
| Meters | voltmeters, mA and µA ammeters | VBE, VCE, AC, AB |

## Procedure

### Output characteristics

1. Open **Experiment** with the output circuit.
2. Set VBB to give $I_B$ = 0, 30, 60 and 90 µA in turn. For each, step VCC and record $I_C$ against $V_{CE}$. Watch the transistor's 300 mW limit.

### Input characteristics

3. Set $V_{CE}$ to 0, 1 and 3.5 V in turn. For each, vary VBB and record $I_B$ and $V_{BE}$ at about eight points. With $V_{CE}$ = 0, do not let $I_B$ exceed 250 µA. (For the other values the printed manual's limit sentence is unfinished; stay within the collector's ratings.)
4. Plot both families and find $r_i$, $r_o$, $\beta_{dc}$ and $\beta_{ac}$ at an operating point of your choice.

## Predict

Answer these before you run anything.

1. What is $I_C$ when $I_B$ is zero?
2. Why is the input curve for $V_{CE}$ = 0 so different from the other two?
3. In the active region, will $I_C$ be exactly constant as $V_{CE}$ rises?
4. Estimate $I_C$ at $I_B$ = 90 µA and check it against the power limit.
