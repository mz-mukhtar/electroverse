---
reviewed: false
circuits: dc, colpitts, hartley
---

## Aim

To study the Colpitts and Hartley LC oscillators.

## Before you start

You should know the common-emitter amplifier and LC resonance.

Calculate R1, R2 and RC for $V_{CC}$ = 12 V, RE = 2.5 kΩ, a divider current of 0.08 mA, $V_{BE}$ = 0.7 V, $V_E$ = 2 V and $V_{CE}$ = 4.5 V. Explain what CB, CC and CE do. Calculate the frequency and feedback factor for every tank below.

## Theory

An LC oscillator is usually a single transistor whose feedback comes from a resonant circuit of three reactances. Two are of the same kind and the third of the opposite kind. At resonance their sum is zero and a large current circulates.

The feedback factor is the ratio of the two like reactances, and the amplifier must make up for it:

$$
|\beta| = \frac{X_{feedback}}{X_{output}} \qquad |A| \geq \frac{1}{|\beta|}
$$

The voltages at the two ends of the tank are opposite in phase, so an inverting stage gives the phase condition.

### Colpitts

Two capacitors, $C_A$ at the collector end and $C_B$ at the base end, with the inductance $L$ across both:

$$
f_0 = \frac{1}{2 \pi \sqrt{L C_{eq}}} \qquad C_{eq} = \frac{C_A C_B}{C_A + C_B} \qquad |\beta| = \frac{C_A}{C_B}
$$

### Hartley

A tapped inductance, $L_A$ at the collector end and $L_B$ at the base end, with the capacitance $C$ across both:

$$
f_0 = \frac{1}{2 \pi \sqrt{L_{eq} C}} \qquad L_{eq} = L_A + L_B \qquad |\beta| = \frac{L_B}{L_A}
$$

These are values for an unloaded tank. The transistor and its bias resistors make real frequencies differ a little, and the base takes current, so the feedback voltage you measure in the running oscillator can be noticeably smaller than $|\beta|$ predicts.

## Circuit

In order: the DC check, the Colpitts oscillator and the Hartley oscillator. In the Hartley circuit RE1 and RE2 are the two sides of the emitter potentiometer.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| R1, R2 | 120 kΩ and 39 kΩ in figure 2 (the text swaps them) | open as the text gives them; see the first step |
| RC, RE | 6.8 kΩ, 2.5 kΩ variable | RC, RE |
| CB (coupling), CC, CE | 100 nF, 100 nF, 47 µF | the same |
| CA, CB (tank) | 680 pF, 10 nF | CA, CB2 |
| LA, LB | 6.9 mH, 3.6 mH | LA, LB |
| Supply | 12 V | VCC |

## Procedure

1. Open **Experiment** and set R1 = 120 kΩ and R2 = 39 kΩ. Check the DC operating point.
2. Run the Colpitts oscillator. Adjust RE for the best waveform and measure frequency and output, with both coils, then with LA shorted, then with LB shorted.
3. Break the loop, drive the input with a sine at $f_0$, and plot the feedback voltage against the input up to 2 V peak to peak.
4. With 0.5 V peak to peak, plot the feedback voltage against frequency from 20 to 100 kHz.
5. Run the Hartley oscillator. Adjust RE and measure with both capacitors, then with CA shorted, then with CB shorted.
6. Repeat step 4 for the Hartley tank from 30 to 100 kHz.

**To discuss:** Why do the measured frequencies differ from the calculated ones? Compare the two oscillators. What kind of feedback is used?

## Predict

Answer these before you run anything.

1. Does shorting one coil raise or lower the Colpitts frequency?
2. Which Colpitts case needs the most gain?
3. Do CB and CC change the frequency noticeably?
4. What happens to the oscillation if almost all of RE is bypassed?
