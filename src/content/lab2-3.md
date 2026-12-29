---
reviewed: false
circuits: half, half-c, centre, bridge, bridge-pi, regulation
---

## Aim

To build and test a direct-current supply: rectification, filtering and zener regulation.

## Before you start

You should know how diodes conduct and how a capacitor discharges.

For a 6 V RMS, 50 Hz source, calculate the ripple factors and direct voltages before and after the RC filter, with C1 = C2 = 1000 µF, R1 = 18 Ω and a 56 Ω load. Decide how you will read the direct value, peak value and ripple from a waveform.

## Theory

### Rectification

With ideal diodes and a peak load voltage $E_m$, a **half-wave** rectifier gives

$$
e_L = \frac{E_m}{\pi} \left( 1 + \frac{\pi}{2} \sin\omega t - \frac{2}{3} \cos 2\omega t - \frac{2}{15} \cos 4\omega t - \dots \right)
$$

and a **full-wave** rectifier

$$
e_L = \frac{2 E_m}{\pi} \left( 1 - \frac{2}{3} \cos 2\omega t - \frac{2}{15} \cos 4\omega t - \dots \right)
$$

The constant term is the direct value. The **ripple factor** $\gamma$ is the RMS value of everything else divided by the direct value: 1.21 for half-wave and 0.48 for full-wave. With diode resistance $r_f$ and load $R_L$, the efficiencies are

$$
\eta_{half} = \frac{4}{\pi^2} \, \frac{R_L}{R_L + r_f} \qquad \eta_{full} = \frac{8}{\pi^2} \, \frac{R_L}{R_L + r_f}
$$

at most 40.5 % and 81.1 %. A full-wave rectifier can use a centre-tapped winding with two diodes, or a single winding with a bridge of four. Real diodes drop part of a volt each, two in series in a bridge, so measured values are lower than these.

### Capacitor filter

The capacitor charges near each peak and discharges through $R'_L = R_1 + R_L$ in between. For a full-wave rectifier, a supply period $T$ and $R'_L C_1 \gg T$,

$$
V_{ripple,pp} = \frac{E_{1m} T}{2 R'_L C_1} \qquad E_{1dc} = E_{1m} \left( 1 - \frac{T}{4 R'_L C_1} \right) \qquad \gamma_1 \approx \frac{T}{4 \sqrt3 \, R'_L C_1}
$$

A larger capacitor lowers the ripple but raises the peak current in the diodes, which must stay within their rating. Each diode must also withstand the peak inverse voltage.

### RC π filter

A series resistor $R_1$ and a second capacitor $C_2$ reduce the ripple further. If $R_1$ and $R_L$ are much larger than the reactance of $C_2$ at the ripple frequency $2\omega$,

$$
\gamma_2 = \frac{\gamma_1}{2 \omega C_2 \, (R_1 \parallel R_L)}
$$

The direct value across the load is $E_{1dc} R_L / (R_1 + R_L)$.

### Zener regulator

With a series resistance $R_0$, a zener of voltage $V_Z$ and slope resistance $r_z$, and load current $I_2$,

$$
E_{2} = \frac{r_z}{R_0 + r_z} E_{1} + \frac{R_0}{R_0 + r_z} V_Z - \frac{R_0 r_z}{R_0 + r_z} I_2
$$

The output resistance and regulation factor are

$$
R_{oz} = \left| \frac{\partial E_2}{\partial I_2} \right| = \frac{R_0 r_z}{R_0 + r_z} \qquad F = \frac{\partial E_2}{\partial E_1} = \frac{r_z}{R_0 + r_z}
$$

This holds only while the zener conducts, that is, while the current through $R_0$ is larger than the load takes.

## Circuit

In order: half-wave, half-wave with a capacitor, centre-tapped full-wave, bridge, bridge with the π filter, and the regulator. In the bridge circuits $e_1$ is read by VM1 and $e_2$ is across R3.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| Transformer | 6 V RMS, with centre tap | 50 Hz sources of 8.49 V peak; source resistance 0.5 Ω, chosen for this app |
| R1, R2, R3 | 18 Ω, 1 kΩ, 56 Ω | the same |
| R4 | 0.2 Ω (1 Ω in the regulator) | the same |
| C1, C2 | 1000 µF | the same |
| Rx | decade resistance, first 54 Ω | Rx |
| Diodes | rectifiers and a zener | 1N4001 and 6.2 V zener models |

## Procedure

1. **Rectifiers.** Open **Experiment**. For the half-wave circuit, record the direct value, the peak and the ripple across the load, first without and then with the capacitor.
2. With the capacitor, show its current (from the voltage across R4) together with the output. Then double the capacitance and repeat.
3. Repeat steps 1 and 2 with the centre-tapped circuit.
4. **Filtering.** With the bridge and no capacitor, sketch the output and note its frequency. Add C1 and record $e_1$, $E_{1dc}$ and $E_{2dc}$. Add C2 and record them again. Then remove C2 and double C1 instead.
5. **Regulation.** In the regulator circuit, set Rx = 54 Ω and note the meters and the shapes of $e_1$ and $e_2$, first without the zener diode (delete it, then use **Reset** to bring it back) and with it. Look at the zener current too.
6. Set Rx to 0 and to 1 kΩ, then five values between. Record the current and the direct values of $e_1$ and $e_2$ each time.
7. See whether the circuit still regulates at 6 V RMS. If not, find a source voltage at which it does.

The manual also asks for the zener's reverse characteristic from 0 to 200 mA. Do that on the bench of *Diode and zener characteristics*, or by changing this one.

**To discuss:** Compare the measured ripple factors and direct values with your calculations. Is doubling C1 better than adding C2? Find $r_z$ from the zener characteristic, and $R_{oz}$ from a plot of $E_{2dc}$ against $I_2$.

## Predict

Answer these before you run anything.

1. What is the ripple frequency of each rectifier?
2. Will the bridge or the centre-tapped circuit give the higher direct voltage, and why?
3. What does doubling C1 do to the ripple and to the diode's peak current?
4. What happens to the regulator's output if the load takes more current than R1 can supply?
