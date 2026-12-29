# ElectroVerse: hand calculations for 20 experiments

Dec 29, 2026 · @Mahi

Expected readings for Labs I to III, worked from the component values in the manuals, to check the app against.

## Before you use these numbers

### Fix or confirm these in the manuals

| Experiment | Problem | What this document uses |
| --- | --- | --- |
| I-1 | Asks for 6 mA in R2, which needs 70 V | 0.6 mA |
| I-3 | Bridge supply and galvanometer resistance not given | 5 V, 100 Ω |
| I-6 | Coil Q not given; text and figure disagree on the capacitor (680 pF or 1 µF) | Q = 100, 680 pF |
| I-6 | Radio question cannot be met with 150 kΩ already across the circuit | Stated in the section |
| II-2 | 100 Ω static test needs 81 V and 64 W; zener direction overloads it | Warnings in the section |
| II-3 | Zener never conducts at the set load with 6 Vrms | 8 Vrms suggested |
| II-6 | 200 kΩ decade box too small; hoe looks mistyped | Up to 500 kΩ; printed hoe |
| II-7 | Cπ = 9 pF does not match the transistor’s fT | Both values shown |
| III-1 | Emitter resistor R7 missing; 70 Ω does not remove crossover | 1 kΩ; 390 Ω |
| III-5 | Misprinted units (3.9 Ω, 10 F) | 3.9 kΩ, 10 nF |
| III-6 | R1 and R2 swapped in the text; CA given as 680 pF and 10 nF | Circuit values; both results |

### Assumptions

- Diodes and transistors are standard models, not your lab’s parts. BC107 gain is 260 unless a section states another value. The model cards used in the ngspice runs are listed below.
- Mains is 50 Hz. The rectifier source resistance is 0.5 Ω.
- The LM741 saturates at ±10.5 V.
- A difference of up to about 5% is normal for resistor circuits, and 10 to 30% where transistors or diodes set the value.

```spice
* 1N4001 and 6.2 V zener
.model D4001 D(IS=14.11n N=1.984 RS=33.89m IKF=94.81 CJO=25.89p M=.44 VJ=.3245 TT=5.7u BV=75 IBV=10u)
.model DZ D(IS=1e-12 N=1.1 BV=6.2 IBV=1m RS=5)
* BC107 (set BF to the gain a section states)
.model QN NPN(IS=1.8e-14 BF=260 VAF=80 RB=10 RC=1 CJE=11p CJC=4p TF=0.6n)
* Push-pull output pair, Lab III experiment 1
.model Q2 NPN(IS=1e-13 BF=100 VAF=100 RB=5 RC=0.2 CJE=120p CJC=50p TF=1n)
.model Q3 PNP(IS=1e-13 BF=100 VAF=100 RB=5 RC=0.2 CJE=120p CJC=60p TF=2n)
```

### How they were checked

- **Also simulated in ngspice:** the DC circuits of Lab I experiments 1 to 3; Lab II experiments 1 to 7; Lab III experiments 1 to 3.
- **Formulas only:** Lab I experiments 4 to 7; Lab III experiments 4 to 6.
- Nothing has been measured on real hardware. Before the app marks an experiment as available, have someone who has run the lab read its numbers.

## Lab I: circuits and measurements

### 1. DC measurements and colour code

R1 = 1 kΩ, R2 = 10 kΩ, R3 = 15 kΩ. In figure 1, R1 is in series with R3 ∥ R2.

```latex
R_{eq}=R_1+\frac{R_2R_3}{R_2+R_3}=1+6=7\,k\Omega \qquad I_1=\frac{E}{R_{eq}} \qquad V_3=E-I_1R_1
```

| E | I1 | I2 | I3 | V1 | V2 = V3 | Source power |
| --- | --- | --- | --- | --- | --- | --- |
| 7 V | 1.00 mA | 0.60 mA | 0.40 mA | 1.00 V | 6.00 V | 7.0 mW |
| 10 V | 1.43 mA | 0.86 mA | 0.57 mA | 1.43 V | 8.57 V | 14.3 mW |

The manual asks for 6 mA in R2. That needs 70 V, so use 0.6 mA (E = 7 V).

Figure 2 (E1 = 6 V, E2 = 2.73 V), with V the voltage of the middle node:

```latex
\frac{V-6}{2.2}+\frac{V-2.73}{1}+\frac{V}{1.5}=0 \;\Rightarrow\; V=2.573\,V
```

I4 = 1.558 mA (through R4, 3.427 V), I5 = −0.157 mA (through R5, flows out of E2), I6 = 1.715 mA (through R6, 2.573 V). E1 supplies 9.35 mW, E2 supplies 0.43 mW. Colour codes: R4 red red red, R5 brown black red, R6 brown green red.

### 2. KVL, KCL, Thevenin and Norton

Figure 3, 10 V source. 1 kΩ ∥ 220 Ω = 180.3 Ω; that plus 560 + 470, all in parallel with 330 Ω, is 259.3 Ω; total 359.3 Ω.

| Resistor | 100 Ω | 330 Ω | 560 Ω | 470 Ω | 1 kΩ | 220 Ω |
| --- | --- | --- | --- | --- | --- | --- |
| Voltage | 2.783 V | 7.217 V | 3.339 V | 2.803 V | 1.075 V | 1.075 V |
| Current | 27.83 mA | 21.87 mA | 5.96 mA | 5.96 mA | 1.08 mA | 4.89 mA |

Figure 4:

```latex
V_{th}=10\cdot\frac{330}{800}=4.125\,V \qquad R_{th}=220+\frac{470\cdot330}{800}=413.9\,\Omega \qquad I_N=9.97\,mA
```

With 100 Ω across a-b: I = 8.03 mA, V = 0.803 V.

### 3. Wheatstone bridge

R1 = R2 = 100 Ω, R3 ≈ 200 Ω. Balance: R4 = R3·R2/R1 = 200 Ω. Thevenin resistance seen by the galvanometer: R1∥R3 + R2∥R4 = 133.3 Ω.

```latex
V_{oc}=E\left(\frac{R_3}{R_1+R_3}-\frac{R_4}{R_2+R_4}\right) \qquad I_G=\frac{V_{oc}}{R_{th}+R_G}
```

Assumed E = 5 V and RG = 100 Ω (the manual gives neither). Both readings scale with E.

| Change in R4 | 0.1 Ω | 0.2 Ω | 0.5 Ω | 1.0 Ω |
| --- | --- | --- | --- | --- |
| Voc (magnitude) | 0.555 mV | 1.110 mV | 2.773 mV | 5.537 mV |
| IG (magnitude) | 2.38 µA | 4.76 µA | 11.88 µA | 23.72 µA |

### 4. Oscilloscope

1 kHz, 10 V peak with 5 V offset: DC reading 5 V; AC-only RMS 7.07 V; true RMS with offset 8.66 V.

Phase shift at 1 kHz, output across R in a series RC: θ = arctan(1/ωRC).

| R, C | Phase lead | VR / V | Time shift |
| --- | --- | --- | --- |
| 500 Ω, 1 µF | 17.7° | 0.953 | 49 µs |
| 2 kΩ, 0.1 µF | 38.5° | 0.782 | 107 µs |
| 1 kΩ, 0.01 µF | 86.4° | 0.063 | 240 µs |

Use the third pair for the near-90° step. Lissajous against 1 kHz on X: 0.1, 0.5, 1, 2, 5, 10 kHz give vertical-to-horizontal frequency ratios 1:10, 1:2, 1:1, 2:1, 5:1, 10:1.

### 5. RC and RL transients

C = 8 µF, R = 1 MΩ, so τ = 8 s. A 20 µA peak needs E = 20 V.

```latex
i(t)=20\,e^{-t/8}\,\mu A \qquad v_C(t)=20\,(1-e^{-t/8})\,V
```

| t (s) | 0 | 3 | 6 | 9 | 12 | 15 | 18 | 24 | 30 | 60 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| i (µA) | 20 | 13.75 | 9.45 | 6.49 | 4.46 | 3.07 | 2.11 | 1.00 | 0.47 | 0.01 |
| vC (V) | 0 | 6.25 | 10.55 | 13.51 | 15.54 | 16.93 | 17.89 | 19.00 | 19.53 | 19.99 |
| vC with 10 MΩ meter (V) | 0 | 6.15 | 10.21 | 12.91 | 14.69 | 15.87 | 16.65 | 17.51 | 17.89 | 18.18 |

The last row assumes a 10 MΩ voltmeter (final 18.18 V, τ = 7.27 s). The RL part is a square-wave demonstration with τ = L/R; the manual gives no values.

### 6. Series and parallel resonance

L = 1 mH, C = 680 pF, 100 kΩ series resistor, 600 Ω generator, 5 Vpp.

```latex
f_0=\frac{1}{2\pi\sqrt{LC}}=193.0\,kHz \qquad X_L=X_C=1213\,\Omega
```

The coil’s own Q is not given. The curves below assume Qcoil = 100 (12.1 Ω winding).

| Parallel circuit | Peak output | Bandwidth | Loaded Q | Q with ideal coil |
| --- | --- | --- | --- | --- |
| 100 kΩ only | 2.73 Vpp | 4.25 kHz | 45 | 83 |
| Extra 10 kΩ across LC | 0.42 Vpp | 27.7 kHz | 7.0 | 7.5 |

| f (kHz) | XL (Ω) | XC (Ω) | Parallel Vo (Vpp) | With 10 kΩ (Vpp) | Series: V across L+C (mVpp) | VL (mVpp) | VC (mVpp) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 100 | 628 | 2341 | 0.043 | 0.042 | 85.1 | 31 | 116 |
| 140 | 880 | 1672 | 0.092 | 0.090 | 39.4 | 44 | 83 |
| 180 | 1131 | 1300 | 0.426 | 0.300 | 8.4 | 56 | 65 |
| 193 | 1213 | 1213 | 2.733 | 0.421 | 0.6 | 60 | 60 |
| 220 | 1382 | 1064 | 0.229 | 0.202 | 15.8 | 69 | 53 |
| 260 | 1634 | 900 | 0.100 | 0.097 | 36.5 | 81 | 45 |
| 300 | 1885 | 780 | 0.066 | 0.065 | 54.9 | 94 | 39 |

Series current stays at 49.7 µApp (VR = 4.97 Vpp) because 100 kΩ dominates.

Radio question (1 MHz, 10 kHz bandwidth, 500 µH, Q = 200): loaded Q must be 100, so total parallel resistance must be 314 kΩ. The coil alone is 628 kΩ, so add 628 kΩ. If the manual’s 150 kΩ is already across the circuit, Q is only 38.5 and no added resistor can reach 10 kHz.

### 7. Periodic waveforms

10 Vpp (5 V peak), 200 Hz, 2.2 kΩ and 3.3 kΩ in series. V2 is taken across 3.3 kΩ, so its peak is 3 V.

| Wave | V2 RMS | V2 average | i RMS | i average |
| --- | --- | --- | --- | --- |
| Sine | 2.12 V | 0 (1.91 V rectified) | 0.643 mA | 0 |
| Triangle | 1.73 V | 0 (1.50 V rectified) | 0.525 mA | 0 |
| Square | 3.00 V | 0 (3.00 V rectified) | 0.909 mA | 0 |
| Full-wave rectified sine | 2.12 V | 1.91 V | 0.643 mA | 0.579 mA |

Preliminary answers: for i = Ip sin ωt, average power is Ip²R/2 and RMS is Ip/√2. For v = V0 + Vp sin ωt, average is V0 and RMS is √(V0² + Vp²/2).

## Lab II: devices and amplifiers

Transistor and diode values here depend on device models, so expect real bench readings to differ by 10 to 30%.

### 1. Basic measurements (figure 6)

DC: C1 blocks, so 10 V drives R3, R2, R1 and R4 in series: I = 90.1 µA, VR1 = 0.090 V, VR2 = 0.901 V, VR3 = 9.009 V.

Meter loading on R3 (10 kΩ/V): 10 V range reads 8.20 V, 100 V range reads 8.92 V. For 1% error the meter needs at least 981 kΩ (R3), 901 kΩ (R2), 98 kΩ (R1).

Transfer function for preparation 5.4 (R3 open, R4 short):

```latex
\frac{V_o}{V_i}=\frac{Z_a}{Z_a+1/j\omega C_1}\cdot\frac{1}{1+j\omega R_2C_2} \qquad Z_a=R_1 \parallel \left(R_2+\frac{1}{j\omega C_2}\right)
```

| f | 100 Hz | 500 Hz | 1 kHz | 5 kHz | 10 kHz | 50 kHz | 100 kHz |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Gain, full circuit | 0.057 | 0.270 | 0.479 | 0.826 | 0.774 | 0.300 | 0.157 |
| Gain (dB) | −25.0 | −11.4 | −6.4 | −1.7 | −2.2 | −10.5 | −16.1 |
| Phase (°) | 86 | 71 | 55 | 2 | −20 | −69 | −79 |
| Gain, simplified | 0.063 | 0.299 | 0.529 | 0.901 | 0.830 | 0.303 | 0.157 |

Maximum gain 0.827 at 5.3 kHz. With 1 Vpp at 5 kHz: VR1 = 0.94, VR2 = 0.27, VR3 = 0.83 Vpp. With 10 Vpp at 1 kHz, current through R1 is 5.27 mApp (sine) and about ±10 mA at the edges (square). Square-wave output rise time and fall time: about 12.5 µs.

| Resistance | 100 Hz | 1 kHz |
| --- | --- | --- |
| Ri, output shorted | 15.9 kΩ | 1.83 kΩ |
| Ri, output open | 15.9 kΩ | 1.88 kΩ |

Output resistance at 1 kHz: 9.65 kΩ.

### 2. Diode and zener characteristics

1N4001 static curve, fed through 100 Ω:

| IF (mA) | 1 | 2 | 4 | 10 | 25 | 60 | 100 | 250 | 400 | 800 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| VF (V) | 0.57 | 0.61 | 0.65 | 0.69 | 0.74 | 0.79 | 0.82 | 0.87 | 0.90 | 0.95 |
| Supply E (V) | 0.67 | 0.81 | 1.04 | 1.69 | 3.24 | 6.79 | 10.8 | 25.9 | 40.9 | 81.0 |

**Safety:** 800 mA through 100 Ω needs 81 V and burns 64 W in the resistor. On a real bench use a low-value power resistor for the high-current points. Reverse current from 2 to 10 V is about 14 nA.

Oscillogram circuit (figure 7), 50 Hz:

| Zener direction | es | VE range (V) | Peak forward current | Peak breakdown current |
| --- | --- | --- | --- | --- |
| As drawn | 4 Vrms | −4.05 to 2.96 | 367 mA | 0 |
| As drawn | 6 Vrms | −6.25 to 4.51 | 623 mA | 3 mA |
| Reversed | 4 Vrms | −1.23 to 4.79 | 86 mA | 0 |
| Reversed | 6 Vrms | −1.61 to 6.97 | 146 mA | 106 mA |

As drawn, the zener’s forward current passes its 250 mA rating and breakdown barely appears. Reverse D3.

### 3. Rectifiers, filters and regulation

6 Vrms, 50 Hz (peak 8.49 V).

| Circuit | Vdc | Ripple (Vpp) |
| --- | --- | --- |
| Half wave, 56 Ω | 2.28 V | 7.59 |
| Half wave + 1000 µF | 6.44 V | 1.93 |
| Half wave + 2000 µF | 6.72 V | 1.02 |
| Centre tap, 56 Ω (6 V each half) | 4.57 V | 7.59 |
| Centre tap + 1000 µF | 6.98 V | 0.94 |
| Bridge, no capacitor, 18 + 56 Ω | e1 3.89, e2 2.95 V | 6.82, 5.16 |
| Bridge + C1 only | e1 6.28, e2 4.75 V | 0.64, 0.48 |
| Bridge + C1, C2 (π filter) | e1 6.27, e2 4.74 V | 0.63, 0.047 |
| Bridge + 2000 µF, no C2 | e1 6.33, e2 4.79 V | 0.32, 0.25 |

Hand values for preparation 4.3 (diode drop 0.8 V each):

```latex
E_{1dc}=\frac{E_{1m}}{1+\frac{1}{4fC_1(R_1+R_L)}}=6.45\,V \qquad \gamma_1=\frac{V_r}{2\sqrt3\,E_{1dc}}=0.039 \qquad E_{2dc}=4.88\,V \qquad \gamma_2=0.0045
```

Regulation with the 6.2 V zener. Load is 1 kΩ ∥ (56 Ω + Rx).

| Rx | E2 dc | Zener current (average) |
| --- | --- | --- |
| 0 Ω | 4.68 V | 0 |
| 54 Ω | 5.45 V | 0 |
| 200 Ω | 6.07 V | 0.06 mA |
| 500 Ω | 6.27 V | 4.6 mA |
| 1 kΩ | 6.31 V | 8.3 mA |

**6 Vrms is too low to regulate at the manual’s load.** At Rx = 54 Ω, use 8 Vrms: E2 = 6.65 V, zener current 56 mA.

### 4. Transistor characteristics (BC107, β = 260)

| IB | IC at VCE = 1 V | 5 V | 10 V |
| --- | --- | --- | --- |
| 0 | 0 | 0 | 0 |
| 30 µA | 7.8 mA | 8.2 mA | 8.7 mA |
| 60 µA | 15.7 mA | 16.4 mA | 17.4 mA |
| 90 µA | 23.5 mA | 24.6 mA | 26.1 mA |

Saturation is below about 0.2 V. At 90 µA keep VCE under 12 V (300 mW limit).

| IB (µA) | 5 | 10 | 30 | 60 | 150 | 250 |
| --- | --- | --- | --- | --- | --- | --- |
| VBE at VCE = 0 | 0.50 | 0.52 | 0.55 | 0.57 | 0.59 | 0.61 |
| VBE at VCE = 1 or 3.5 V | 0.65 | 0.67 | 0.69 | 0.71 | 0.74 | 0.75 |

### 5. Biasing and stability

VCC = 9 V. Divider bias (figure 5), by hand with VBE = 0.65 V:

```latex
V_B=9\cdot\frac{56}{176}=2.86\,V \quad R_{th}=38.2\,k\Omega \quad I_E=\frac{V_B-0.65}{R_E+R_{th}/(\beta+1)}=1.93\,mA \quad V_C=5.54\,V
```

Base-resistor bias (figure 4): IB = 6.62 µA, IC = 1.72 mA, VC = 5.90 V, VE = 1.73 V.

| β | IC, figure 5 | VCE | IC, figure 4 | VCE |
| --- | --- | --- | --- | --- |
| 160 | 1.79 mA | 3.98 V | 1.21 mA | 5.60 V |
| 260 | 1.93 mA | 3.60 V | 1.78 mA | 4.02 V |
| 450 | 2.04 mA | 3.30 V | 2.61 mA | 1.69 V |

| RE | 0.9 kΩ | 0.95 kΩ | 1.0 kΩ | 1.05 kΩ | 1.1 kΩ |
| --- | --- | --- | --- | --- | --- |
| IC, figure 5 (mA) | 2.11 | 2.01 | 1.93 | 1.85 | 1.78 |
| IC, figure 4 (mA) | 1.82 | 1.80 | 1.78 | 1.76 | 1.74 |

At 1 kHz (figure 5), gain is about 126 (gm × RC∥RL). Simulated output for a peak input of 10 mV: +1.09/−1.29 V; 20 mV: +1.90/−2.69 V; 30 mV: +2.36/−3.71 V. The 2 Vp target is reached only with visible distortion. Preparation 4.2 (design for 12 V, 10 mA) is an open design task and is not worked here.

### 6. h-parameters and amplifier resistances

Preparation 4.2 with hie = 4.3 kΩ, hfe = 300, hre = 2.2×10⁻⁴, hoe = 3.6×10⁻⁶:

| Quantity | Hand value | Simulated |
| --- | --- | --- |
| Rin | 3.80 kΩ | 3.72 kΩ |
| Av (load 3.9 kΩ) | −87.2 | 90.3 (size) |
| Ai | −84.9 |  |
| Ro | 1.82 kΩ | 1.73 kΩ |
| eo/es (Rs = 3.9 kΩ) | −43.0 | 44.1 (size) |

DC point for part 2 (β = 300): VB = 2.62 V, VE = 1.97 V, VC = 5.47 V, VCE = 3.51 V, IC = 1.96 mA. Open-load gain eo/ei = 130.

Part 1 (Rs = 390 kΩ, Rc = 250 Ω, IC = 2 mA). The es column uses β = 260; with the manual’s hfe = 300 it would read 1.05, 1.58 and 2.10 Vpp.

| eo (Vpp) | es (Vpp) | ei (mVpp) |
| --- | --- | --- |
| 0.2 | 1.21 | 10.3 |
| 0.3 | 1.82 | 15.5 |
| 0.4 | 2.42 | 20.7 |

To get IC = 2 mA the base resistance Rv + 82 kΩ must be about 435 kΩ at β = 260. A decade box limited to 200 kΩ gives 3.1 mA instead, so allow up to 500 kΩ.

### 7. Frequency response

With the manual’s Cπ = 9 pF, Cμ = 4 pF, 13 pF probe, hie = 4.3 kΩ, hfe = 300:

| Case | Mid gain eo/es | Lower cut-off | Upper cut-off |
| --- | --- | --- | --- |
| No C | 58.6 (35.4 dB) | 30 Hz | 164 kHz (manual 152 kHz) |
| C = 27 pF | 58.6 (35.4 dB) | 30 Hz | 21.9 kHz (manual 20 kHz) |

| f | 10 Hz | 30 Hz | 100 Hz | 1 kHz | 10 kHz | 20 kHz | 100 kHz | 1 MHz |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dB, no C | 25.3 | 32.3 | 35.0 | 35.4 | 35.3 | 35.3 | 34.0 | 19.6 |
| dB, with C | 25.3 | 32.3 | 35.0 | 35.4 | 34.5 | 32.7 | 22.0 | 2.2 |
| Phase, no C (°) | 256 | 227 | 197 | 181 | 177 | 173 | 149 | 99 |

From the manual’s capacitances: fT = 854 MHz, fβ = 2.85 MHz, fα = 857 MHz. The data sheet says fT = 170 MHz, which means Cπ is near 67 pF, not 9 pF. With 67 pF the upper cut-off is 146 kHz.

## Lab III: amplifiers, op-amps and oscillators

Input voltages for the amplifiers are peak values unless marked pp.

### 1. Push-pull amplifier

VCC = 12 V. The emitter resistor R7 is missing from the manual’s value list, so 1 kΩ is assumed.

DC: VB1 = 2.46 V, VE1 = 1.81 V, IE1 = 1.81 mA, VC1 = 11.6 V, output-stage bases and emitters all at 6.0 V, supply current 5.7 mA. First-stage gain is about 12.

| Resistor between bases (Rcd) | Voltage between bases | Output at 50 mV in | Output at 100 mV in |
| --- | --- | --- | --- |
| 0 Ω | 0 V | 0.13 Vpp | 0.55 Vpp |
| 70 Ω (manual) | 0.23 V | 0.20 Vpp | 0.65 Vpp |
| 390 Ω (suggested) | 1.17 V | 0.86 Vpp | 1.31 Vpp |

**The manual’s 70 Ω leaves both output transistors off**, so crossover distortion stays. About 390 Ω biases them on (idle current 0.7 mA). Outputs above are into 1 kΩ. With an 8 Ω speaker: 2 Vpp is 62.5 mW, the 470 µF capacitor cuts off at 42 Hz, and the class B efficiency limit is 78.5%.

### 2. Feedback amplifier

DC, divider bias (β = 260): VB = 2.55 V, IE = 0.99 mA, VC = 7.35 V, VE = 1.82 V, VCE = 5.53 V. Type II (collector-to-base resistor): RD ≈ 1.06 MΩ gives VCE = 5 V, with IE = 1.07 mA.

Simulated at 1 kHz with a 600 Ω source (assumed):

| Case | Gain vo/vi | Gain vo/vs | Rin | Ro | Bandwidth |
| --- | --- | --- | --- | --- | --- |
| C4 across R6 + R7 | 169 | 154 | 5.4 kΩ | 4.4 kΩ | 141 Hz to 708 kHz |
| C4 removed | 2.5 | 2.4 | 20.4 kΩ | 4.65 kΩ | 38 Hz to 12 MHz |
| C4 across R7 only | 77 | 72 | 9.1 kΩ | 4.5 kΩ | 85 Hz to 1.4 MHz |
| Type II | 178 | 154 | 3.2 kΩ | 4.2 kΩ | 229 Hz to 676 kHz |

Upper limits come from the transistor model alone; wiring capacitance will lower them. Preparation 4.5 is not worked because its figure is unclear.

### 3. Differential amplifier

DC (simulated): VB = 4.72 V, VC1 = VC2 = 6.64 V, common emitter 4.08 V, tail current 2.16 mA (design value 2 mA).

| Quantity | Manual’s formulas (hie 7 kΩ, hfe 300) | Simulated |
| --- | --- | --- |
| Differential gain, between collectors | 94.3 | 88.7 |
| Differential gain, one collector | 47.1 | 44.3 |
| CMRR | 952 (59.6 dB) | about 18 000 (85 dB) |

The CMRR gap comes from the tail current source: the manual treats it as about 22 kΩ (1/hoe), but R5 makes it far higher. Mismatched transistors will lower the bench value. With 40 mVpp on one input: about 1.8 Vpp at one collector, 3.5 Vpp between collectors.

### 4. Operational amplifier (LM741, ±12 V)

Output is assumed to saturate at ±10.5 V.

| Inverting case | R1, Rf | Output | Linear for | 16 Vpp input gives |
| --- | --- | --- | --- | --- |
| a | 50 kΩ, 100 kΩ | −2 V1 | V1 within ±5.25 V | clipped at ±10.5 V |
| b | 50 kΩ, 50 kΩ | −V1 | V1 within ±10.5 V | ±8 V |
| c | 100 kΩ, 50 kΩ | −0.5 V1 | whole ±12 V sweep | ±4 V |

| Summer | Gain 1 | Gain 2 |
| --- | --- | --- |
| V1 = −1.5 V, V2 = −2.8 V | +4.3 V | +8.6 V |
| V1 = −4.5 V, V2 = +3.5 V | +1.0 V | +2.0 V |

Preparation 2.4, output −(3V1 + 4V2): Rf = 100 kΩ, input resistors 33.3 kΩ and 25 kΩ.

Non-inverting gains are 3, 2 and 1.5. The DC case with gain 2 is linear for V1 within ±5.25 V. A 16 Vpp input clips in all three.

Integrator (R1 = 500 Ω, Rf = 100 kΩ, C = 10 nF):

| Input | Output |
| --- | --- |
| Sine, 10 Vpp, 5 kHz | 63.7 Vpp ideal, so it clips |
| Square, 1 Vpp, 0.5 kHz | clips |
| Square, 1 Vpp, 5 kHz | 10 Vpp triangle |
| Square, 1 Vpp, 50 kHz | 1 Vpp triangle |

Open-loop gain, with A ≈ 300·Vo/(V1 − Vo) and V1 = 10 Vpp:

| f | 100 Hz | 1 kHz | 10 kHz | 100 kHz |
| --- | --- | --- | --- | --- |
| Vo (Vpp) | 9.98 | 9.56 | 3.14 | 0.33 |
| Gain A | 10 000 (80 dB) | 1000 (60 dB) | 100 (40 dB) | 10 (20 dB) |

### 5. RC oscillators

R = 3.9 kΩ, C = 10 nF.

```latex
f_{PS}=\frac{1}{2\pi RC\sqrt6}=1666\,Hz \;\;(R_f=29R=113\,k\Omega) \qquad f_{W}=\frac{1}{2\pi RC}=4081\,Hz \;\;(R_f=2\times5.6=11.2\,k\Omega)
```

| Phase-shift network, ωRC | 0.1 | 0.408 (f0) | 0.5 | 1 | 2 | 10 |
| --- | --- | --- | --- | --- | --- | --- |
| Vo/Vin | 0.0009 | 0.0345 | 0.052 | 0.156 | 0.347 | 0.890 |
| Phase lead (°) | 242 | 180 | 168 | 129 | 95 | 32 |

| Wien network, f/f0 | 0.1 | 0.5 | 1 | 2 | 10 |
| --- | --- | --- | --- | --- | --- |
| Vo/Vin | 0.097 | 0.298 | 0.333 | 0.298 | 0.097 |
| Phase (°) | +73 | +27 | 0 | −27 | −73 |

The Wien amplifier alone is a straight line, Vout = 3 Vin, over the 0 to 12 Vpp range.

Square-wave generator:

```latex
f=\frac{1}{2R_fC\ln 3}
```

Rf = 200 kΩ gives 228 Hz, 50 kΩ gives 910 Hz, 10 kΩ gives 4.55 kHz. These are ideal values. The 741’s slow slew rate rounds the edges above a few kHz, so at 10 kΩ expect about 3.6 kHz.

### 6. LC oscillators

DC: VB = 2.94 V, VE = 2.29 V, IE = 0.92 mA, VC = 5.76 V. LA = 6.9 mH, LB = 3.6 mH, CA = 680 pF, CB = 10 nF.

| Oscillator | Condition | f0 |
| --- | --- | --- |
| Colpitts | both coils | 61.6 kHz |
| Colpitts | LA shorted | 105 kHz (outside the 20 to 100 kHz sweep) |
| Colpitts | LB shorted | 75.9 kHz |
| Hartley | both capacitors | 61.6 kHz |
| Hartley | CA shorted | 15.5 kHz |
| Hartley | CB shorted | 59.6 kHz |

Feedback ratio: Colpitts CA/CB = 0.068 (gain needed 14.7), Hartley LB/LA = 0.52. Preparation 4.2: RC ≈ 6.8 kΩ, R2 ≈ 35 kΩ, R1 ≈ 120 kΩ. Preparation 4.4 states CA = 10 nF, which gives 21.96 kHz with both coils.

The f0 values are ideal. For Hartley, adjust RE to lower the gain, as the manual says, or it oscillates in bursts; transistor loading then puts f0 a few percent low.
