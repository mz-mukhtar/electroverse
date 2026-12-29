---
reviewed: false
---

## Aim

To measure the peak, RMS and average values of common waveforms with an oscilloscope and meters.

## Before you start

You should know how to integrate a sine and a straight line, and Ohm's law.

For $i(t) = I_p \sin\omega t$ in a resistor $R$, find the average power and the RMS current. For $v(t) = V_0 + V_p \sin\omega t$, find the average and RMS values.

## Theory

A quantity that changes periodically and reverses direction is **alternating**. A **pulsating** one stays on one side of zero and returns to zero. A **fluctuating** one stays on one side and never reaches zero.

The period $T$ is the time for one cycle, the frequency is $f = 1/T$, and the angular frequency is $\omega = 2\pi f$.

The average over one period is

$$
V_{av} = \frac{1}{T} \int_0^T v(t) \, dt
$$

The **RMS** (effective) value is the direct voltage that would heat a resistor equally:

$$
V_{rms} = \sqrt{\frac{1}{T} \int_0^T v^2(t) \, dt}
$$

For peak value $V_p$:

| Waveform | Average | RMS |
|---|---|---|
| Sine | $0$ | $V_p / \sqrt{2}$ |
| Triangle | $0$ | $V_p / \sqrt{3}$ |
| Square | $0$ | $V_p$ |
| Full-wave rectified sine | $2 V_p / \pi$ | $V_p / \sqrt{2}$ |

Across the divider, and through it,

$$
V_2 = V \, \frac{R_2}{R_1 + R_2} \qquad I = \frac{V_2}{R_2}
$$

## Circuit

The four drawings differ only in the source.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| $R_1$, $R_2$ | 2.2 kΩ, 3.3 kΩ | R1, R2 |
| Signal generator | 10 V peak to peak at 200 Hz | V1, 5 V peak |
| Full-wave rectified sine | peak to peak not stated | a 5 V peak sine with **full-wave rectified** ticked |
| Meters | oscilloscope, d.c. voltmeter, a.c. ammeter | the plot and its table, VM1, A1 |

## Procedure

1. Open **Experiment** with the sine and run it. Read the peak of $V_2$ from the plot.
2. Read its RMS and average values from the meters and the table, and the RMS current from A1.
3. Repeat with the triangle wave and the square wave.
4. Repeat with the full-wave rectified sine.
5. Calculate every value and compare. A plain alternating wave averages to zero, so if your meter shows a non-zero "average" for one, ask what it really measures.

## Predict

Answer these before you run anything.

1. Put the sine, triangle and square waves in order of RMS value for the same peak.
2. Which of the four waveforms has an average that is not zero?
3. Will rectifying the sine change its RMS value?
