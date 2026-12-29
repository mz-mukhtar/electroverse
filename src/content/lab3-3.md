---
reviewed: false
circuits: dc, gain
---

## Aim

To study the emitter-coupled differential amplifier: its bias, differential gain, common-mode gain and rejection ratio.

## Before you start

You should know the hybrid model and the current-source circuit.

Design a small circuit that would measure $h_{fe}$ and $h_{ie}$ of T1 and T2 at $V_{CE}$ = 3 V and $I_C$ = 1 mA.

## Theory

A differential amplifier amplifies the difference of two inputs and rejects what they share. It can be coupled directly, so it works down to DC, and drift that affects both halves alike cancels. It is the input stage of operational amplifiers.

A **differential** input raises one transistor's current as much as it lowers the other's. The total, and so the voltage at the joined emitters, stays constant, and the emitter resistance plays no part. A **common-mode** input moves both together, and the emitter resistance opposes it.

For matched transistors, with $v_{id} = v_{i1} - v_{i2}$:

$$
A_d = \frac{v_{o1} - v_{o2}}{v_{id}} = -\frac{h_{fe} R_C}{h_{ie}}
$$

Taking one collector gives half as much,

$$
A_{du} = -\frac{h_{fe} R_C}{2 h_{ie}}
$$

(negative at T1's collector, positive at T2's), and with a tail resistance $R_E$ the single-ended common-mode gain and rejection ratio are

$$
A_c = -\frac{R_C}{2 R_E} \qquad \rho_u = \frac{h_{fe} R_E}{h_{ie}}
$$

With matched halves the common-mode signal cancels in $v_{o1} - v_{o2}$. In practice they are never exactly matched. In decibels, $\rho_{dB} = 20 \log_{10} |A_d / A_c|$.

A transistor used as a constant-current source makes a very large $R_E$ without a large supply voltage.

### Large signals

With tail current $I_o$,

$$
g_{md} = \frac{\Delta i_c}{\Delta (v_{b1} - v_{b2})} = \frac{I_o}{4 V_T}
$$

The output is linear for a few tens of millivolts of input and limits beyond about $2 V_T$, roughly 50 mV.

## Circuit

The first drawing is for the DC check, the second for the gains. T3 is the current source and TD, a transistor joined as a diode, steadies its bias. VOD reads $v_{o1} - v_{o2}$.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| RC | 2.2 kΩ, two | RC1, RC2 |
| R1, R2 | 100 kΩ, 120 kΩ, two of each | R1a, R1b, R2a, R2b |
| R3, R4, R5 | 82 kΩ, 33 kΩ, 1 kΩ | the same |
| C1, C2 | 10 µF | the same |
| Transistors | four BC107B | T1, T2, T3, TD |
| Supply | 9 V | VCC |
| Signal | 1 kHz, up to 40 mV peak to peak | VA, VB, VCM |

The design aims at $V_{CC}/2$ on the bases, $V_{CC}/4$ across each RC and a tail current of 2 mA.

## Procedure

1. Open **Experiment** and check the potentials at both bases, both emitters, T3's base and emitter and across TD.
2. Apply 1 kHz, 40 mV peak to peak, to the first input. Record $v_{o1}$, $v_{o2}$ and their difference, with their phases.
3. On **Show circuit**, where every part can be added, put a resistor in series with the input and adjust it until the signal at T1 is halved. That is the input resistance.
4. Plot $v_o$ against $v_i$ (X-Y), raising the input to about 400 mV peak to peak. Find the gain from the slope of the straight part and note where it bends.
5. Change the current through the source (the manual puts a variable resistor across R4 and TD) and see how the slope changes.
6. Apply the same signal to both inputs (sweep VCM) and measure the common-mode outputs.
7. Raise the differential input until the output is clearly limited.
8. Measure $h_{fe}$ and $h_{ie}$ of T1 and T2.

**To discuss:** Predict $A_d$, $A_c$ and $\rho$ from your parameters and compare. How would two supplies of 4.5 V change the circuit and its values?

## Predict

Answer these before you run anything.

1. Which collector's voltage falls when the first base rises?
2. How does the single-ended gain compare with the differential one?
3. Would replacing T3 with a resistor raise or lower the rejection ratio?
4. What does the output look like with 200 mV of input?
