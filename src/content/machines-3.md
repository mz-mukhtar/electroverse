---
reviewed: false
---

## Aim

To find the phase displacement between the primary and secondary line voltages of a transformer, and so its connection group, by polarity tests and voltmeter readings.

## Before you start

**Three-phase voltage can kill.** Connect the supply last, have the variac at zero when you switch on, and never move a lead while it is live.

You should be able to draw the phasor diagrams of star and delta windings.

## Theory

Two windings on the same limb share its flux, so their voltages are either in phase or opposite, depending on how they are wound and which end is called the start. In a three-phase transformer the way the phases are joined adds steps of 30°.

The **connection group** says the angle as a clock: the high-voltage line voltage is the minute hand at 12, the low-voltage one is the hour hand, and each hour is 30° of lag. Y/Y 12 is in step, Y/Y 6 is opposite, Y/Δ 11 leads by 30°.

Join terminal U to terminal u, apply a three-phase voltage to U, V, W and measure from v and w to V and W. With $V$ the low-voltage line voltage and $K = V_{UV} / V_{uv}$:

| Group | vV | vW | wV | wW |
|---|---|---|---|---|
| Y/Y 12 | $V(K-1)$ | $V\sqrt{1-K+K^2}$ | $V\sqrt{1-K+K^2}$ | $V(K-1)$ |
| Y/Y 6 | $V(K+1)$ | $V\sqrt{1+K+K^2}$ | $V\sqrt{1+K+K^2}$ | $V(K+1)$ |
| Y/Δ 11 | $V\sqrt{1-\sqrt{3}K+K^2}$ | $V\sqrt{1+K^2}$ | as vV | as vV |
| Y/Δ 5 | $V\sqrt{1+\sqrt{3}K+K^2}$ | $V\sqrt{1+K^2}$ | as vV | as vV |

**DC polarity test.** Put a battery and switch on H1-H2 and a centre-zero voltmeter on the secondary. If it kicks up scale as the switch closes, the terminal on its + lead has the polarity of H1.

**AC polarity test.** Join H1 to secondary terminal 1, apply a voltage $V_1$ to H1-H2 and measure $V_2$ from H2 to terminal 2. If $V_2 < V_1$ the voltages oppose and terminal 1 is X1. If $V_2 > V_1$ they add and terminal 1 is X2.

## Circuit

The diagram shows the terminals and the phasors. For an unknown transformer the connections inside are not shown.

## Apparatus

| In the manual | Here |
|---|---|
| Transformer with marked terminals | the transformer of the three tests |
| DC supply and switch | the DC polarity test |
| Three-phase supply | the three-phase variac |
| AC and DC voltmeters | the meters under the diagram |

## Procedure

1. **DC polarity.** Close the switch and note the direction of the kick. Mark the terminal.
2. **AC polarity.** Apply rated voltage and compare $V_2$ with $V_1$.
3. **Known groups.** Choose Y/Y 12 and record the readings. Do the same for Y/Y 6, Y/Δ 11 and Y/Δ 5, and for Y/Δ 1 and 7. Compare with the formulas and draw each vector diagram.
4. **Unknown group.** Choose the unknown transformer, record, and identify its group from the readings.
5. Show how the windings are joined to give Y/Δ 1, and draw its vector diagram.

## Predict

Answer these before you switch on.

1. Which three conditions must two transformers meet to be run in parallel?
2. In Y/Y 12 with $K = 2$, which of the four voltages are equal to the low-voltage line voltage?
3. How do the readings change when the starts and ends of all secondary windings are exchanged?
