---
reviewed: false
---

## Aim

To connect two transformers in parallel and to find how they share a load.

## Before you start

**Mains voltage can kill.** Connect the supply last, and have the switches SW2 and the load switch open when you close SW1. Never change a lead while it is live, and never close SW2 without first reading the voltage across it.

You should know the equivalent circuit of a transformer from its short-circuit test.

## Theory

For parallel operation the transformers need

1. equal voltage ratios, or a circulating current flows at no load,
2. the same phase sequence and no phase displacement between their secondaries, so a Y-Y and a Y-Δ bank cannot be paralleled,
3. the same polarity, or their voltages add around the loop and the current is nearly that of a short circuit,
4. for sharing in step with their ratings, series impedances inversely proportional to the ratings, with the same ratio of $X$ to $R$.

With unequal ratios the difference of the secondary voltages drives a current through both series impedances:

$$
I_{circ} = \frac{\Delta V}{|Z_A + Z_B|}
$$

With equal ratios the load current divides inversely as the impedances:

$$
\frac{I_A}{I_B} = \frac{|Z_B|}{|Z_A|}
$$

Refer both impedances to the load side by dividing by the square of the turns ratio.

## Circuit

The diagram shows the two units, switch SW2 with a voltmeter across it, and the load. The exciting branches are left out of the model.

## Apparatus

| In the manual | Here |
|---|---|
| Transformers, two | A and B, on the nameplate |
| Autotransformer and switches | SW1 is the power switch; SW2 and the load switch are on the bench |
| AC ammeters and voltmeters | the meters under the diagram |
| Load resistors | the load resistance |

## Procedure

1. Read both nameplates and choose the tappings that give equal ratios.
2. With SW2 and the load switch open, close SW1.
3. Measure the voltage across SW2. If it is nearly zero, close SW2 and read the circulating current.
4. Close the load switch and increase the load by lowering the resistance. Record $I_A$, $I_B$ and $I_L$ and plot $I_A$ and $I_B$ against $I_L$.
5. Put B on its other tapping and repeat steps 2 and 3.
6. See what the voltmeter across SW2 reads with B's leads crossed, and with a star-delta partner.

## Predict

Answer these before you switch on.

1. When is the circulating current of two single-phase transformers in parallel zero?
2. Can transformers of different kVA ratings be run in parallel?
3. What happens if the secondary terminals are joined with the wrong polarity?
4. With the help of a phasor diagram, say whether a Y-Δ and a Δ-Y transformer can be run in parallel.
