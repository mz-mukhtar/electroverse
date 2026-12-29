---
reviewed: false
---

## Aim

To measure current and voltage in a direct-current circuit with meters, to read resistor colour codes, and to check the measurements against calculation.

## Before you start

You should know Ohm's law, Kirchhoff's laws and how to combine resistors in series and in parallel.

Work out these before you come to the circuit:

1. The values of $R_1$ (brown, black, red), $R_2$ (brown, black, orange) and $R_3$ (brown, green, orange).
2. The colour codes of $R_4$ = 2.2 kΩ, $R_5$ = 1 kΩ and $R_6$ = 1.5 kΩ.
3. The currents $I_4$, $I_5$ and $I_6$ in the second circuit.

## Theory

### The three meters

An **ammeter** goes in series with a branch, so that the whole branch current passes through it. Its resistance is very small. Never connect it across a component or a source: the voltage there would drive a large current through the meter and could destroy it. (The printed manual has lost the word "never" here.)

A **voltmeter** goes across the two points whose potential difference you want. Its resistance is high, so that it draws little current.

An **ohmmeter** measures a resistor that has been taken out of its circuit.

A multimeter combines the three with a selector switch. Check its position and range before you connect it.

### Resistor colour code

The first two bands are digits, the third is the power of ten to multiply by, and the fourth is the tolerance.

| Colour | Digit | Multiplier |
|---|---|---|
| Black | 0 | $10^0$ |
| Brown | 1 | $10^1$ |
| Red | 2 | $10^2$ |
| Orange | 3 | $10^3$ |
| Yellow | 4 | $10^4$ |
| Green | 5 | $10^5$ |
| Blue | 6 | $10^6$ |
| Violet | 7 | $10^7$ |
| Grey | 8 | $10^8$ |
| White | 9 | $10^9$ |

Tolerance: gold ±5 %, silver ±10 %, no band ±20 %.

Yellow, violet, orange, gold is $47 \times 10^3$ Ω = 47 kΩ ±5 %. The printed manual gives 4.7 kΩ for these colours, which would need a red third band.

### The first circuit

$R_2$ and $R_3$ are in parallel, and $R_1$ is in series with the pair:

$$
R_{eq} = R_1 + \frac{R_2 R_3}{R_2 + R_3}
$$

$$
I_1 = \frac{E}{R_{eq}} \qquad V_1 = I_1 R_1 \qquad V_2 = V_3 = E - V_1
$$

$$
I_2 = \frac{V_2}{R_2} \qquad I_3 = \frac{V_3}{R_3}
$$

The source supplies the power

$$
P = E I_1
$$

### The second circuit

Call the voltage of the node joining the three resistors $V_n$, measured from the negative terminals of the sources. Kirchhoff's current law there, with $I_4$ and $I_5$ positive from left to right and $I_6$ positive downwards, is

$$
I_4 = I_5 + I_6
$$

$$
\frac{E_1 - V_n}{R_4} = \frac{V_n - E_2}{R_5} + \frac{V_n}{R_6}
$$

The first source supplies $E_1 I_4$. Current $I_5$ flows into the positive terminal of the second source, so that source supplies $-E_2 I_5$. A negative current turns this into power delivered.

## Circuit

In both drawings, the reading under a resistor is positive for current from left to right, or from top to bottom.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| Source $E$ | variable, up to 10 V | V1, opens at 10 V |
| $R_1$, $R_2$, $R_3$ | colour coded | 1 kΩ, 10 kΩ, 15 kΩ |
| $R_4$, $R_5$, $R_6$ | 2.2 kΩ, 1 kΩ, 1.5 kΩ | the same |
| $E_1$, $E_2$ | 6 V, 2.73 V | the same |
| Meters | multimeters | voltmeter VM1, ammeter A1, and the reading under each part |

The meters on the bench are ideal: the ammeter has no resistance and the voltmeter draws no current. There is no ohmmeter and there is no switch.

## Procedure

1. Open **Experiment** with the first circuit. Run it and record the current in, and the voltage across, each resistor, and the source voltage.
2. The manual asks you to raise $E$ until $R_2$ carries about 6 mA. Calculate the voltage that would need before you try. The source is limited to 10 V, so set $E$ to 7 V and repeat the measurements.
3. On a real bench, compare the source voltage before and after you close the switch, and explain any difference. The simulated source is ideal and has no switch, so say what you would expect from a real one.
4. On a real bench, switch off, take each resistor out and measure it with the ohmmeter.
5. Enter measured and calculated values side by side. Calculate the equivalent resistance, draw the equivalent circuit, and find the power the source supplies.
6. Check Kirchhoff's current law at the node joining the resistors, and the voltage law round a loop through $E$.
7. Repeat with the second circuit. Find the power supplied by each source and the power lost in $R_6$, and draw an equivalent circuit.

## Predict

Answer these before you run anything.

1. Which of $R_2$ and $R_3$ carries more current, and in what ratio?
2. What source voltage would put 6 mA through $R_2$?
3. In the second circuit, which way does the current through $R_5$ really flow? Which source is delivering power?
4. If a real ammeter has some resistance, will its reading be too high or too low?
