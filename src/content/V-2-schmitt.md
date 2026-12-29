---
reviewed: false
---

## Aim

To make a Schmitt trigger from two NAND gates, and to find the two input voltages at which it switches.

## Before you start

You should know the truth table of a NAND gate, and how two resistors share a voltage.

Work out the two switching voltages for $R_1$ = 470 Ω and $R_D$ = 1 kΩ.

## Theory

A NAND gate with its inputs joined is an inverter. Two of them in a row give back the logic level that went in. A resistor $R_D$ from the output to the input turns the pair into a **Schmitt trigger**.

The first gate changes state when its input reaches $V_x$, about 1.4 V for TTL. If the gate draws no current, its input lies on the divider $R_1$, $R_D$ between $V_{in}$ and $V_{out}$.

While the output is low, at $V_L$, the input has to rise to

$$
V_{in1} = V_x + \frac{R_1}{R_D} (V_x - V_L)
$$

Once the output is high, at $V_H$, the input has to fall to

$$
V_{in2} = V_x - \frac{R_1}{R_D} (V_H - V_x)
$$

$V_{in2}$ is always below $V_{in1}$. The difference is the **hysteresis**:

$$
V_{in1} - V_{in2} = \frac{R_1}{R_D} (V_H - V_L)
$$

Between the two voltages the output keeps its last state, so a slow or noisy input still gives clean edges. The printed manual takes $V_L$ as zero, which makes its $V_{in1}$ a little higher.

If $R_D$ is too small, $V_{in2}$ falls below the lowest input. The output then goes high once and stays there.

### An astable from two gates

The manual also describes, without values, a square wave generator made from two gates in a row. A capacitor joins the output of the second gate back to the input of the first, and a resistor joins that input to the output of the first gate.

A second input of the first gate starts and stops it. At 0 the circuit rests with its output low. At 1 the output goes high, and the capacitor carries the jump to the first gate's input. That voltage then falls through the resistor until it passes the switching voltage. Both gates change, the capacitor carries the jump down, and the voltage climbs back. This repeats, at a rate set by R and C.

It is not on the bench, because the manual gives no values and no procedure for it.

## Circuit

Each gate has both inputs joined. As in the manual, the gates' supply pins are not drawn. Here the 5 V is inside the gate.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| Gates | two of the four in an SN7400 | two simplified NAND gates |
| R1 | no value in this figure; 470 Ω elsewhere on the same board | 470 Ω |
| RD | decade resistance, no range given | 1 kΩ, our choice |
| Input | function generator, 0 to 5 V, 1 kHz | the same |

## Procedure

1. Open **Experiment**, build the circuit, check it and run it. Compare the output with the input.
2. Tick **X-Y** with the input on CH1 and the output on CH2, to see the hysteresis as a loop.
3. Read the input voltage where the output goes high, and where it goes low.
4. Change RD to 2.2 kΩ, then to 4.7 kΩ. What happens to the two voltages?
5. Make RD smaller, in steps from 1 kΩ. Find the smallest value at which the output still switches.

The manual looks for the values of RD that give 4 V peak to peak. This gate swings by 3.2 V at most, so look for the values at which it still switches.

## Predict

Answer these before you run anything.

1. At which input voltage does the output go high, and at which does it go low?
2. Does a larger RD give more hysteresis or less?
3. What does the output do if RD is 560 Ω?
