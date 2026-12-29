---
reviewed: false
circuits: parallel, parallel-10k, series, radio
---

## Aim

To find the resonant frequency, bandwidth and quality factor of parallel and series LC circuits, and to see how the two reactances change with frequency.

## Before you start

You should know the reactance of a coil and of a capacitor, and what a 3 dB bandwidth is.

Calculate the resonant frequency of 1 mH and 680 pF. Taking the generator's output resistance as 600 Ω, estimate $Q$ and the bandwidth of the parallel circuit with and without 10 kΩ across it. Work out the radio question at the end.

## Theory

The reactances are

$$
X_L = \omega L \qquad X_C = -\frac{1}{\omega C} \qquad \omega = 2 \pi f
$$

They cancel at the resonant frequency

$$
f_0 = \frac{1}{2 \pi \sqrt{L C}}
$$

The **bandwidth** is the distance between the two frequencies where the response is $1/\sqrt{2}$ of its value at resonance, and

$$
BW = \frac{f_0}{Q}
$$

### The coil

A real coil has a winding resistance $r$. Its own quality factor is $Q_{coil} = \omega_0 L / r$. Near resonance, when $Q_{coil}$ is large, it acts like an ideal coil with a resistance $R_p$ in parallel:

$$
R_p \approx \frac{(\omega_0 L)^2}{r}
$$

### Parallel resonance

The generator, with output resistance $R_G$, feeds the LC circuit through a large resistor $R_1$. Seen from the LC circuit, all the resistances are in parallel:

$$
R_{tot} = (R_1 + R_G) \parallel R_p \parallel R_2
$$

(leave out $R_2$ when it is not connected). Then

$$
Q = \frac{R_{tot}}{\omega_0 L}
$$

The output is greatest at resonance, where it is

$$
\frac{V_o}{V_i} = \frac{R_p \parallel R_2}{R_G + R_1 + (R_p \parallel R_2)}
$$

### Series resonance

Here $R_1$, the coil and the capacitor are in series. At resonance the current is greatest and the voltage across L and C together is smallest:

$$
I = \frac{V_i}{R_G + R_1 + r} \qquad V_{LC} = I r
$$

The quality factor of the whole loop is

$$
Q = \frac{\omega_0 L}{R_G + R_1 + r}
$$

The voltages across the coil and the capacitor are 90° from the voltage across the resistor and opposite to each other.

## Circuit

In order: parallel resonance, the same with 10 kΩ across it, series resonance, and the radio question. In the series circuit VMC reads across the capacitor, VML across the coil and VM1 across both.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| Coil | 1 mH, resistance to be measured | L1 with RL = 12.1 Ω, chosen for this app |
| Capacitor | 680 pF in the text, 1 µF in the figures | C1, 680 pF |
| Series resistor | 100 kΩ | R1 |
| Parallel resistor | 10 kΩ | R2 |
| Generator | 5 V peak to peak in the text, 10 V in the figures | VS1, 5 V peak to peak, with RG = 600 Ω |
| Oscilloscope and bridge ohmmeter | yes | the gain plot and the meters; no ohmmeter |

## Procedure

1. Open **Experiment** with the parallel circuit and run the AC sweep. Find the resonant frequency, where the output is greatest.
2. Read the output from half to one and a half times that frequency, every 10 to 20 kHz. Plot it, and find the cut-off frequencies and bandwidth.
3. Repeat with 10 kΩ across the LC circuit.
4. Choose the series circuit. Read the current and the voltages across R1, the capacitor, the coil, and both together, every 20 kHz.
5. From the voltages and the current, calculate $X_C$, $X_L$ and their sum, plot them against frequency, and estimate $L$ and $C$.
6. Plot the current against frequency and look for its cut-off frequencies. Compare what you find with the $Q$ you calculate for this loop. The manual expects a bandwidth here; decide whether there is one.
7. Find the coil's $Q$ at resonance from its resistance.
8. **Radio question.** A parallel circuit with a 500 µH coil of $Q$ = 200 must receive 1 MHz with a bandwidth of 10 kHz. What resistance must be added across it? The manual also states that 150 kΩ is already across the circuit; check whether the requirement can then be met.

**To discuss:** Why does a resistor across the circuit change the bandwidth? What is the 100 kΩ resistor for, and what would a smaller or larger one do? Where does each kind of resonance find practical use?

## Predict

Answer these before you run anything.

1. Will adding 10 kΩ make the parallel resonance sharper or broader?
2. At resonance, why is the voltage across L and C in series not quite zero?
3. Can the voltage across the resistor ever exceed the source voltage? (The manual suggests that it can between 250 and 350 kHz.) Can the voltage across the capacitor?
