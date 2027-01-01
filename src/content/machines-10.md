---
reviewed: false
---

## Aim

To connect two shunt generators in parallel on a bus bar, and to move the load from one to the other.

## Before you start

**Never close a paralleling switch without first reading the voltmeter across it.** Crossed polarity is a short circuit round the two armatures. Have every switch open and both fields at zero before the prime movers start.

You should know what it means for a generator to float on a bus bar.

## Theory

Two generators may be joined when their terminal voltages are equal and their polarities match. On the bus bar

$$
V_L = I_L R_L = E_1 - I_1 R_1 = E_2 - I_2 R_2
$$

A generator supplies current only while its EMF is above the bus voltage. With $E = V_L$ it **floats**: it neither gives nor takes. Below it, it takes current and runs as a motor. Each field rheostat sets its machine's EMF, and so its share of the load.

With no load and unequal EMFs a current circulates:

$$
I_{circ} = \frac{E_1 - E_2}{R_1 + R_2}
$$

In this experiment the brush drop is neglected.

## Circuit

Each generator reaches the bus bar through an ammeter and a switch, with a voltmeter across G2's switch.

## Apparatus

| In the manual | Here |
|---|---|
| Two DC generators | G1 and G2, on the nameplate |
| Two induction motors as prime movers | started with the Switch on button |
| DC voltmeters and ammeters | the meters |
| Load resistor | the load resistance and its switch |

## Procedure

1. With all switches open, start the prime movers.
2. Bring G1 to rated voltage and close SW1. G1 is the bus generator.
3. Adjust G2 until the voltmeter across SW2 reads nearly zero, which checks voltage and polarity together.
4. Close SW2: G2 floats.
5. Close the load switch. Raise G2's field so that it takes some of the load, and record $I_1$ and $I_2$.
6. Raise it until G2 carries all the load and G1 floats. Open SW1.

## Predict

Answer these before you switch on.

1. Which type of excitation suits DC generators that run in parallel, and why?
2. What happens to a generator whose EMF falls below the bus voltage?
