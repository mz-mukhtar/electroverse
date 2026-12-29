---
reviewed: false
---

## Aim

To check Kirchhoff's current and voltage laws by measurement, and to find the Thevenin and Norton equivalents of a network.

## Before you start

You should know Ohm's law and how to combine resistors.

For the network with terminals a and b, calculate the open-circuit voltage, the resistance seen from the terminals with the source replaced by a short circuit, and the current a 100 Ω load would draw.

## Theory

### Kirchhoff's laws

The current law says that the currents at a node add to zero, counting those leaving as positive and those entering as negative:

$$
\sum I = 0
$$

The voltage law says that the voltages round any closed loop add to zero, counting a rise and a drop with opposite signs:

$$
\sum V = 0
$$

Choose a direction for every current and a polarity for every voltage before you measure. A negative reading then means that the real direction is the other one.

### Thevenin and Norton

Seen from two terminals, a network of sources and resistors behaves like one voltage source $V_{th}$ in series with one resistance $R_{th}$ (Thevenin), or one current source $I_N$ in parallel with the same resistance (Norton), where

$$
I_N = \frac{V_{th}}{R_{th}}
$$

$V_{th}$ is the voltage with the terminals open. $I_N$ is the current when they are shorted.

With a load $R_L$ you do not need the short circuit. From the open-circuit voltage $V_{th}$ and the loaded voltage $V_L$:

$$
R_{th} = R_L \left( \frac{V_{th}}{V_L} - 1 \right)
$$

and any load then draws

$$
I_L = \frac{V_{th}}{R_{th} + R_L}
$$

For the network here, with $R_1$ from the source to the middle node, $R_2$ from that node down and $R_3$ from it to terminal a:

$$
V_{th} = E \, \frac{R_2}{R_1 + R_2} \qquad R_{th} = R_3 + \frac{R_1 R_2}{R_1 + R_2}
$$

## Circuit

The first drawing is for Kirchhoff's laws. The others are the second network with nothing, a short circuit (through an ammeter) and a load across a and b. Terminal a is the right-hand end of $R_3$.

The reading under a resistor is positive for current from left to right, or from top to bottom.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| Source | 10 V | V1, 10 V |
| Kirchhoff network | 100, 330, 560, 470, 1000 and 220 Ω | R1 to R6, the same values |
| Thevenin network | 470, 330 and 220 Ω | R1, R2, R3, the same values |
| Load | 100 Ω | RL |
| Meters | one voltmeter, one ammeter | VM1, A1, and the reading under each part |

The meters on the bench are ideal. On a real bench, with only one ammeter, you would move it from element to element.

## Procedure

1. Open **Experiment** with the first circuit. Run it and record the current in, and the voltage across, every resistor, with their directions.
2. Check the current law at each node and the voltage law round each loop.
3. Choose the open-circuit drawing and record the voltage between a and b.
4. Choose the 100 Ω load and record the load voltage and current.
5. From these two measurements find $V_{th}$ and $R_{th}$.
6. As a check, which the manual does not ask for, measure the short-circuit current and compare it with $V_{th} / R_{th}$.
7. Build the Thevenin equivalent on the bench (set a source to $V_{th}$ and a series resistor to $R_{th}$), connect the same load and compare the readings with the original.

**To discuss:** How do the two laws follow from the conservation of charge and of energy? Can every voltage and current be written in terms of loop currents alone, or node voltages alone? Why must the original network and its equivalent have the same relation between terminal voltage and current? When would you use an equivalent?

## Predict

Answer these before you run anything.

1. In the first network, which two resistors must have the same voltage across them?
2. Which two resistors must carry the same current?
3. Will the voltage across a and b rise or fall when the load is connected?
4. Does any current flow in $R_3$ when a and b are open? What is the voltage across it?
