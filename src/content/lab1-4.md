---
reviewed: false
circuits: offset, phase, lissajous, triangles
---

## Aim

To use an oscilloscope to measure voltage, time, phase difference and frequency ratio.

## Before you start

You should know what peak, peak-to-peak, mean and RMS values are, and how a capacitor's reactance depends on frequency.

Calculate the phase shift of the RC circuit for each of the three pairs of values in the procedure, and sketch what you expect to see on the screen for them, for the Lissajous figures and for the two triangle waves.

## Theory

### The instrument

A cathode ray oscilloscope shows how a voltage changes with time. Its main parts are the cathode ray tube, vertical and horizontal amplifiers, a time base and power supplies. In the tube, an electron gun makes a narrow beam, two pairs of plates deflect it, and a phosphor screen glows where it lands.

For plates of length $l$ a distance $d$ apart, a distance $L$ from the screen, a deflecting voltage $V_d$ and an accelerating voltage $V_a$, the spot moves

$$
D = \frac{l L V_d}{2 d V_a}
$$

The deflection sensitivity is $S = D / V_d$ and the deflection factor is $G = 1/S$.

The time base applies a sawtooth to the horizontal plates, so that the spot crosses the screen at a steady speed. **Triggering** starts each sweep at the same point of the signal, so that the picture stands still.

### Measuring

A voltage is a height on the screen times the volts per division. A time is a width times the time per division, and the frequency is the reciprocal of the period.

For a sine of peak $V_p$ on a direct voltage $V_0$, the mean is $V_0$ and

$$
V_{rms,ac} = \frac{V_p}{\sqrt{2}} \qquad V_{rms} = \sqrt{V_0^2 + \frac{V_p^2}{2}}
$$

### Phase by time interval

If corresponding points of two sines of period $T$ are $\Delta t$ apart,

$$
\theta = 360^\circ \times \frac{\Delta t}{T}
$$

### Phase by Lissajous figure

Put $x = X \cos \omega t$ on the horizontal input and $y = Y \cos(\omega t + \theta)$ on the vertical one. The spot draws a tilted ellipse, and

$$
\sin\theta = \frac{A}{Y} = \frac{C}{X} \qquad \cos\theta = \frac{B}{Y} = \frac{D}{X}
$$

where $A$ is the height where the ellipse crosses $x = 0$, $C$ the width where it crosses $y = 0$, $B$ the height at the far right, and $D$ the horizontal position of the top. The printed manual uses $A$ without marking it on its figure. The figure alone does not say which signal leads.

### Frequency ratio

With sines of different frequencies, count the points where the figure touches a horizontal line at the top, $N_h$, and a vertical line at the side, $N_v$. Then

$$
\frac{f_{vertical}}{f_{horizontal}} = \frac{N_h}{N_v}
$$

### The RC circuit

With the output taken across $R$, the output leads the input:

$$
\frac{V_R}{V} = \frac{\omega R C}{\sqrt{1 + (\omega R C)^2}} \qquad \theta = \arctan \frac{1}{\omega R C}
$$

with $\omega = 2 \pi f$.

## Circuit

In order: a sine with a direct offset, the RC phase-shift circuit, the two sources for Lissajous figures, and the two triangle sources.

## Apparatus

| Item | In the manual | On this bench |
|---|---|---|
| Signal for steps 1 to 4 | 1 kHz sine, 10 V peak, 5 V offset | VS1, the same |
| Source for the RC circuit | 1 kHz, amplitude not given | 5 V peak, chosen for this app |
| $R$ and $C$ | 500 Ω and 1 µF, 2 kΩ and 0.1 µF, 1 kΩ and 0.01 µF | R1 and C1 |
| Triangle waves | 5 V peak, periods 1 ms and 0.5 ms | VY and VX |
| Meter | vacuum-tube voltmeter | VM1, which shows RMS and mean |
| Oscilloscope | dual trace with X, Y and Z inputs | the scope under the circuit, with no Z input |

The resistors and sources that carry the Lissajous and triangle signals are only there to complete the circuit.

## Procedure

1. Open **Experiment**, choose the offset sine and run it. Look at the voltage across R1.
2. Find the peak value and the direct level from the plot, and compare them with the meter readings.
3. On a real oscilloscope, also try each control and note what it does.
4. Choose the RC circuit. Run it with the source on CH1 and the voltage across R1 on CH2.
5. Find the phase from the time between the zero crossings. Then tick **X-Y** and find it again from the ellipse.
6. Repeat for the other two pairs of $R$ and $C$. An AC sweep at 1 kHz alone gives the exact gain and phase.
7. Choose the Lissajous circuit. Keep VX at 1 kHz and set VY to 100, 500, 1000, 2000, 5000 and 10000 Hz in turn. Sketch each figure and check the frequency ratio.
8. The manual's intensity (Z input) method of comparing frequencies cannot be done here.
9. Choose the triangle waves, put VX on the X axis and VY on the Y axis, and sketch the path of the spot.

## Predict

Answer these before you run anything.

1. Will the meter's RMS reading of the offset sine be larger or smaller than 7.07 V?
2. Which of the three $RC$ pairs gives a phase shift closest to 90°? What happens to the size of the output then?
3. What does the X-Y display look like for two equal sines in phase? And 90° apart?
4. How many times will the figure touch the top edge when VY is at twice the frequency of VX?
