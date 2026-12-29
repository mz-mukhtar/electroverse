---
reviewed: false
circuits: shift, wien-net, wien-amp, phase-osc, wien-osc, square
---

## Aim

To study the phase-shift and Wien bridge oscillators and a square-wave generator.

## Before you start

You should know op-amp amplifiers and RC frequency response.

Plot gain and phase of both feedback networks against $\omega RC$ from 0.1 to 10 on semi-logarithmic paper. Calculate both oscillation frequencies for 3.9 kΩ and 10 nF.

## Theory

An oscillator is an amplifier of gain $A$ whose output returns to its input through a network $\beta$. It sustains an output with no input when the loop gain is one:

$$
A \beta = 1
$$

that is, $|A| |\beta| = 1$ and the phases add to zero (or a full turn). In practice the loop gain is made a little larger than one so that the oscillation starts, and it grows until the amplifier's limits bring the effective value back to one. Overdriving adds harmonics to the output.

### Phase-shift oscillator

Three sections, each a series capacitor and a resistor to ground, with $x = \omega RC$:

$$
|\beta| = \frac{1}{\sqrt{1 + \dfrac{26}{x^2} + \dfrac{13}{x^4} + \dfrac{1}{x^6}}}
$$

$$
\beta = \frac{1}{\left( 1 - \dfrac{5}{x^2} \right) - j \left( \dfrac{6}{x} - \dfrac{1}{x^3} \right)}
$$

The phase shift is 180° when $6x^2 = 1$:

$$
f_0 = \frac{1}{2 \pi R C \sqrt{6}} \qquad \beta = -\frac{1}{29}
$$

So an inverting amplifier needs a gain of at least 29, which makes $R_f \geq 29 R$.

### Wien bridge oscillator

A series RC followed by a parallel RC gives

$$
|\beta| = \frac{1}{\sqrt{9 + \left( \dfrac{1}{x} - x \right)^2}} \qquad \varphi = \arctan \frac{1/x - x}{3}
$$

The phase is **zero** at

$$
f_0 = \frac{1}{2 \pi R C}
$$

where $\beta = 1/3$. A non-inverting amplifier of gain 3 completes it. (The printed manual gives this frequency "when the phase is 90°".)

### Square-wave generator

The op-amp switches between its limits as the capacitor charges towards the threshold set by two equal resistors. For ideal switching,

$$
f = \frac{1}{2 R_f C \ln 3}
$$

## Circuit

In order: the phase-shift network, the Wien network, the Wien amplifier alone, the two oscillators and the square-wave generator.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| R | 3.9 kΩ in the figures (the list says 3.9 Ω) | 3.9 kΩ |
| C | 10 nF in the figures (the text says 10 µF) | 10 nF |
| Gain resistor | 5.6 kΩ in the figure (the list says 56 kΩ) | R1 or Rg, 5.6 kΩ |
| Rf | 0 to 200 kΩ | Rf |
| Op-amp | LM741 on ±12 V | LM741 model |

In the oscillators the supplies switch on at time zero, which starts them.

## Procedure

1. Open **Experiment** and sweep both networks. Read gain and phase at 0.1, 0.5, 1, 2 and 10 times $f_0$ and add them to your plots. Find where each phase condition is met.
2. Run the phase-shift oscillator. Start with too much gain (distorted output) and reduce Rf until the output is clean and steady. Measure frequency and amplitude.
3. With the network disconnected, measure the gain of the amplifier at that frequency.
4. Repeat steps 2 and 3 for the Wien bridge oscillator.
5. Plot output against input for the Wien amplifier up to 12 V peak to peak, add the line for its feedback network, and find the operating point where they cross.
6. In the square-wave generator, vary Rf and find the lowest and highest frequency that still give a square wave.

**To discuss:** Why do the measured frequencies and gains differ from the calculated ones? How many transistor emitter stages would each oscillator need?

## Predict

Answer these before you run anything.

1. Which oscillator has the higher frequency with the same R and C?
2. What happens if Rf is a little below 29 R?
3. What limits the frequency of the square wave at small Rf?
