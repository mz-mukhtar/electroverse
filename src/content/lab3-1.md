---
reviewed: false
circuits: dc, signal
---

## Aim

To study a complementary-symmetry push-pull power amplifier: its bias, its gain and crossover distortion.

## Before you start

You should know the emitter follower, the classes of amplifier and load lines.

Explain why class B is used for large signals and why the two output transistors should be matched. Derive expressions for output power, input power, power lost, efficiency and the greatest possible efficiency in class B.

## Theory

**Class A** keeps current flowing in the output transistor all the time. Distortion is low, but power is wasted even with no signal.

**Class B** uses an npn and a pnp emitter follower. One supplies the load on positive half cycles and the other on negative ones. Each rests at cut-off ($I_C \approx 0$, $V_{CE}$ at its cut-off value), so little power is used without a signal.

A transistor does not conduct until $V_{BE}$ reaches about 0.6 V, so in class B there is a part of each cycle where neither conducts. This is **crossover distortion**.

**Class AB** biases both slightly on, with a voltage between the two bases, here the drop across the resistor $R_{cd}$:

$$
V_{B2} - V_{B3} = I R_{cd}
$$

where $I$ is the current in the chain. As the transistors warm, $V_{BE}$ falls and the standing current rises, which warms them further.

The efficiency and the power lost are

$$
\eta = \frac{P_o}{P_i} \qquad P_{loss} = P_i - P_o
$$

## Circuit

The first drawing is for the DC measurements, the second for the signal tests. T1 drives the output pair T2 and T3, and C4 couples their junction to the load R6.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| R1, R2, R3, R4, R5 | 18 kΩ, 220 Ω, 1.8 kΩ, 4.7 kΩ, 1.8 kΩ | the same |
| R6 (load) | 1 kΩ | R6 |
| R7 | in the figure, no value | 1 kΩ, chosen for this app |
| Rcd | 0 or 70 Ω | Rcd, opens at 70 Ω |
| C1, C2, C3, C4 | 10, 10, 220, 470 µF | the same |
| T1, T2, T3 | BC107, BD237, BD234 | models of the same |
| Supply | 12 V | VCC |
| Ammeter | in series with the amplifier, for the supply current | AC, which reads the current of T2 only |
| Loudspeaker | 8 Ω | not available |

## Procedure

1. Open **Experiment** with the DC circuit. Record the ammeter with Rcd short-circuited (set it to the smallest value allowed) and with 70 Ω.
2. Record the DC potentials of each transistor's base, emitter and collector. The output emitters should be near half the supply.
3. Apply 1 kHz of at most 100 mV. Record the waveforms at the collector of T1, the emitter of T1, the base of T2 and across the load.
4. The manual finds the input resistance with a decade resistor between generator and input. On **Show circuit**, where every part can be added, put a resistor there and adjust it until the signal at the input is halved.
5. Raise the input until the output distorts, and note the current.
6. With 50 mV, sketch the output for Rcd = 0 and for 70 Ω. Then find a value of Rcd that removes the crossover distortion.
7. The manual's listening tests with a loudspeaker cannot be done here.

## Predict

Answer these before you run anything.

1. About what voltage must there be between the two bases for both output transistors to be on?
2. Is the voltage across 70 Ω enough for that?
3. What does crossover distortion look like on a sine wave?
4. Does the output have the same phase as the input?
