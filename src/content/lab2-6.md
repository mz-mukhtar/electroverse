---
reviewed: false
circuits: part1, gain, ro
---

## Aim

To measure $h_{ie}$ and $h_{fe}$ of a transistor at one operating point, and to find the gains and resistances of a common-emitter amplifier.

## Before you start

You should know the hybrid model of a transistor.

Calculate $R_{in}$, $R_o$, $A_v$ and $A_i$ of the amplifier for $h_{ie}$ = 4.3 kΩ, $h_{re}$ = 2.2 × 10⁻⁴, $h_{fe}$ = 300 and $h_{oe}$ = 3.6 × 10⁻⁶ S. Explain how you would measure an amplifier's input and output resistance.

## Theory

The common-emitter hybrid equations are

$$
e_i = h_{ie} i_b + h_{re} e_o \qquad i_c = h_{fe} i_b + h_{oe} e_o
$$

With $R_B = R_1 \parallel R_2$ and $R_{ac} = R_C \parallel R_L$, and neglecting the very small terms,

$$
R_{in} \approx R_B \parallel h_{ie} \qquad A_v = \frac{e_o}{e_i} \approx -\frac{h_{fe} R_{ac}}{h_{ie}}
$$

$$
A_i = \frac{i_L}{i_1} = A_v \frac{R_{in}}{R_L} \approx -\frac{h_{fe} R_C R_B}{(R_L + R_C)(R_B + h_{ie})} \qquad R_o \approx R_C
$$

The minus signs mean that the output is inverted. Measured from the source voltage,

$$
A_{vs} = \frac{e_o}{e_s} = A_v \frac{R_{in}}{R_S + R_{in}}
$$

### Measuring $h_{ie}$ and $h_{fe}$

Both are defined with the output short-circuited, so use a collector resistor much smaller than $1/h_{oe}$. Drive the base through a large resistor $R_S$. If $R_S$ and $R_B$ are both much larger than $h_{ie}$, the base current is about $e_s / R_S$, and

$$
h_{ie} \approx \frac{e_i}{e_s} R_S \qquad h_{fe} \approx -\frac{e_o}{e_s} \, \frac{R_S}{R_C}
$$

(The printed manual states the conditions for these two the wrong way round in places.) The other two parameters are too small to measure this way.

## Circuit

In order: measuring $h_{ie}$ and $h_{fe}$, the amplifier with ammeters for its input and load currents, and the output resistance.

AI reads current into the amplifier and AL current from the output into RL, so their ratio comes out negative. In the last circuit VT drives the output with the source silent.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| RS | 390 kΩ, then 3.9 kΩ | the same |
| RC | 250 Ω, then 1.8 kΩ | the same |
| Rv, Rb | 200 kΩ decade box, 82 kΩ | the same; Rv may be set higher |
| R1, R2, RE, RL | 120 kΩ, 56 kΩ, 1 kΩ, 3.9 kΩ | the same |
| C1, C2, CE | 10 µF, 10 µF, 220 µF | the same |
| Supply | 4 V, then 9 V | VCC |
| Transistor | BC107B | BC107 model |
| Signal | 1 kHz | VS, VT |

## Procedure

1. Open **Experiment** with the first circuit. Vary Rv until $V_{CE}$ = 3.5 V, where $I_C$ is 2 mA. You will need more than the manual's 200 kΩ.
2. Apply 1 kHz and adjust the source so that $e_o$ is 0.2 V peak to peak. Record $e_s$, $e_i$ and $e_o$. Repeat for 0.3 and 0.4 V.
3. In the amplifier circuit, check the base, emitter and collector potentials. If $V_{CE}$ is far from 3.5 V, adjust RE.
4. Apply 1 kHz, keeping $e_o$ below 1 V peak to peak. Record $e_s$, $e_i$, $e_o$ and the two currents. Repeat for another source level.
5. Find the output resistance, either with the test source or from $e_o$ with no load and with 3.9 kΩ.

**To discuss:** Find $\beta_{dc}$ and compare it with $h_{fe}$ (the manual's step 5.1 does not record the currents you need, so read them too). Calculate the four quantities from your measured $h_{ie}$ and $h_{fe}$ and compare with direct measurement. Is the collector current within 2.00 ± 0.35 mA? Draw the amplifier's Thevenin equivalent.

## Predict

Answer these before you run anything.

1. Will the output be in phase with the input?
2. If the load is removed, does the voltage gain rise or fall?
3. Is the input resistance larger or smaller than $h_{ie}$?
