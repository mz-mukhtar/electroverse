---
reviewed: false
circuits: dc, meter-r3, current-sine, square, ri-open, ro
---

## Aim

To practise basic measurements: direct and alternating voltages and currents, rise and fall times, frequency response, and input and output resistance.

## Before you start

You should know the voltage divider rule, Thevenin's theorem and how a capacitor behaves for direct and alternating signals.

Prepare the following:

1. The direct voltage across R1, R2 and R3.
2. The lowest voltmeter resistance that keeps the error of each of those readings within 1 %.
3. The reading across R3 with a 10 kΩ/V meter on its 10 V and its 100 V range.
4. An expression for $V_o / V_i$, with R3 left open and R4 replaced by a wire, and from it the gain and phase from 100 Hz to 100 kHz on semi-logarithmic paper.
5. The input resistance at 100 Hz and 1 kHz, with the output open and with it shorted.

## Theory

### Voltmeter loading

A voltmeter of resistance $R_M$ across a resistor $R$ changes what it measures. If the rest of the circuit, seen from that resistor, leaves $R_{th}$ across the meter's terminals, then

$$
\frac{V_{read}}{V_{true}} = \frac{R_M}{R_M + R_{th}}
$$

For a single loop of total resistance $R_{loop}$,

$$
R_{th} = \frac{R (R_{loop} - R)}{R_{loop}}
$$

A meter rated in ohms per volt has $R_M$ equal to that rating times the full-scale voltage of the range.

### Time, frequency and phase

On the screen, a time is the number of divisions times the time per division. A phase shift is $360^\circ \times \Delta t / T$. For a Lissajous figure made from two frequencies, with $N_h$ points touching a horizontal line and $N_v$ touching a vertical one,

$$
\frac{f_{vertical}}{f_{horizontal}} = \frac{N_h}{N_v}
$$

The printed manual states this as $f_V V_T = f_H V_T$, which is a misprint.

### Current with an oscilloscope

An oscilloscope measures voltage. Put a small resistor in the current path, on the ground side, and

$$
i = \frac{v_{R4}}{R_4}
$$

### Rise and fall time

The rise time is the time the output takes to go from 10 % to 90 % of its step, and the fall time the reverse.

### Gain against frequency

The gain is $A = V_o / V_i$, a number with a size and a phase at each frequency. Keep the input constant while you measure, and check that the output is not distorted.

### Input and output resistance

With a known resistor $R_1$ in series with the input, and $V_1$ before it and $V_2$ after it,

$$
R_i = R_1 \, \frac{V_2}{V_1 - V_2}
$$

With $V_3$ the unloaded output and $V_4$ the output with a load $R_2$,

$$
R_o = R_2 \, \frac{V_3 - V_4}{V_4}
$$

Choose $R_1$ and $R_2$ near the values you expect. On this bench you can instead divide a voltage by the current that an ammeter reads.

## Circuit

In order: the circuit for direct readings, a voltmeter's resistance RM across R3, the current measurement, the square-wave test, the input resistance with the output open, and the output resistance.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| R1, R2, R3 | 1 kΩ, 10 kΩ, 100 kΩ | the same |
| R4 | 1 Ω in the circuit (10 Ω in the parts list) | 1 Ω |
| C1, C2 | 100 nF, 1 nF | the same |
| V1 | 10 V | 10 V |
| Signal $V_i$ | 1 V peak to peak 5 kHz; 10 V peak to peak 1 kHz sine and square | VIN |
| Meters | multimeter and oscilloscope | the readings under each part, ammeter A1, the scope and the AC sweep |

## Procedure

1. Open **Experiment**. With no signal applied, find the direct voltage across R1, R2 and R3.
2. Add the voltmeter resistance RM across R3 and then across R1 and R2. Try each resistance you calculated, and the two meter ranges.
3. Add the 1 V peak to peak, 5 kHz signal and measure again. What changes?
4. Apply 10 V peak to peak at 1 kHz and find the current in R1. Repeat with a square wave and sketch the current.
5. Measure the rise and fall times of the output with the square wave.
6. Sweep from 100 Hz to 100 kHz. Plot gain and phase, and find the frequency of greatest gain.
7. Find the input resistance and the output resistance.

**To discuss:** What did the added signal do to your direct readings? Could an ordinary AC multimeter have measured the sine current and the square-wave current? Why do your calculated and measured curves differ?

## Predict

Answer these before you run anything.

1. Which of the three resistors will a 10 kΩ/V voltmeter disturb most?
2. Will a higher meter range give a reading closer to the true value? Why?
3. What kind of filter does this circuit make? What happens to the gain at very low and very high frequencies?
4. With a square wave in, what shape do you expect the current in R1 to have?
