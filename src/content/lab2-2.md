---
reviewed: false
circuits: forward, reverse, oscillogram, reversed
---

## Aim

To measure the current-voltage characteristic of a rectifier diode, to compare it with the diode equation, and to display the characteristic of a zener diode on an oscilloscope.

## Before you start

You should know how a p-n junction conducts under forward and reverse bias, and what zener breakdown is.

Read the whole procedure and check the current ratings: the 1N4001 carries 1 A on average, and the zener diode has a voltage of 6.2 V ±5 % with a repetitive peak of 250 mA.

## Theory

Pure silicon conducts poorly. Adding a group III element gives **p-type** material, in which holes carry most of the current. Adding a group V element gives **n-type** material, with electrons as the majority carriers. Where the two meet, carriers diffuse across and leave a **depletion region** with a potential barrier.

Reverse bias widens the region, and only a very small saturation current flows. Forward bias lowers the barrier, and the current grows exponentially. Too much of either can destroy the diode.

The ideal diode equation is

$$
i = I_s \left( e^{v / (\eta V_T)} - 1 \right) \qquad V_T = \frac{k T}{q}
$$

with $k = 1.38 \times 10^{-23}$ J/K and $q = 1.602 \times 10^{-19}$ C. At 20 °C, $V_T$ is about 25.3 mV (the manual's "252 mV" has lost its decimal point), and at the simulator's 27 °C about 25.9 mV. The factor $\eta$ allows for the difference between a real diode and the ideal one.

In forward conduction, where the 1 can be ignored,

$$
\ln i = \ln I_s + \frac{v}{\eta V_T}
$$

so a plot of $\ln i$ against $v$ has slope $1/(\eta V_T)$ and meets the axis at $\ln I_s$. If you plot $\log_{10} i$ instead, multiply the slope by 2.303 first. At high current the voltage across the diode's bulk resistance bends the line.

The **dynamic resistance** is the reciprocal of the slope of the characteristic:

$$
r_f = \frac{\eta V_T}{i} \approx \frac{25 \, \eta}{i}
$$

with $r_f$ in ohms when $i$ is in milliamperes.

A **zener diode** is made to work in reverse breakdown, where its voltage is nearly constant over a wide range of current. Its dynamic resistance there is $r_z$.

## Circuit

In order: the forward and reverse measurements, the oscillogram circuit as the manual draws it, and the same circuit with the zener diode turned round.

In the oscillogram circuit, plot the voltage across R3 on X and the voltage across R4 (which is 1 Ω, so volts read as amperes) on Y. With the zener as drawn, positive Y is its forward current. Turned round, positive Y is breakdown current.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| D1, D2 | 1N4001 | 1N4001 model |
| D3 | zener, 6.2 V | 6.2 V zener model |
| Resistors | 100 Ω, 4.7 Ω, 39 Ω, 180 Ω, 1 Ω | the same |
| Supplies | low-voltage d.c. and a.c. | V1, and VS at 50 Hz |
| Instruments | current meter, oscilloscope, ohmmeter | A1, VM1, the scope; no ohmmeter |

## Procedure

### Static characteristic

1. On a real bench, use an ohmmeter to find the anode and cathode, and note the resistance in each direction. It depends on the current the meter drives.
2. Open **Experiment** with the forward circuit. Raise V1 slowly and record the diode voltage and current at 1, 2, 3, 4, 6, 10, 16, 25, 40, 60, 80, 100, 160, 250, 400, 600 and 800 mA. **Never exceed 1 A.**
3. Choose the reverse circuit and record the current at 2, 4, 6, 8 and 10 V.

### Zener oscillogram

4. Run the oscillogram circuit. Look at the source voltage and at the voltage across R3 against time.
5. Tick **X-Y** and set the channels as described above. Use a source of 4 V RMS (5.66 V peak), then 6 V RMS (8.49 V peak), and sketch the whole display each time.
6. Compare with the circuit in which the zener is turned round.

**To discuss:** Plot both directions of the diode characteristic and draw an equivalent circuit for the diode. Find $I_s$ and $\eta$ from a semi-logarithmic plot and compare $I_s$ with the reverse current. Draw the load line for the largest source voltage. How does your oscillogram differ from a true static characteristic?

## Predict

Answer these before you run anything.

1. Roughly what forward voltage will the diode have at 1 mA, and will it double at 100 mA?
2. Does the reverse current change much between 2 and 10 V?
3. Which side of the zener characteristic can you see with a 4 V RMS source, in each orientation?
4. What source voltage would be needed to drive 800 mA through 100 Ω, and what power would the resistor take?
