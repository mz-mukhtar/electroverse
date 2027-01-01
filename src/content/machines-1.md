---
reviewed: false
---

## Aim

To measure the winding resistance of a single-phase transformer, to find its equivalent circuit from an open-circuit and a short-circuit test, to load it, and to separate its core losses.

## Before you start

**Mains voltage can kill.** Connect the supply last and disconnect it first. Have the variac at zero when you switch on, start meters on their highest range, and never change a connection while it is live. Short-circuit the low-voltage side only with the supply at zero.

The manual gives no ratings, so the ratings here are assumed typical values, shown on the nameplate. Draw the phasor diagram of a transformer on no load before you start.

## Theory

Referred to one side, a transformer is two series impedances with the exciting branch between them: $R_c$ for the core loss in parallel with $X_m$ for the magnetising current.

The DC resistance is measured cold. At working temperature copper's resistance is

$$
R_{75} = R_{25} \times \frac{235 + 75}{235 + 25}
$$

**Open circuit.** At rated voltage the current is small, so nearly all the input power is core loss:

$$
R_c = \frac{V_0^2}{P_0}, \qquad I_m = \sqrt{I_0^2 - \left(\frac{V_0}{R_c}\right)^2}, \qquad X_m = \frac{V_0}{I_m}
$$

**Short circuit.** Rated current flows at a few per cent of rated voltage, so nearly all the power is copper loss:

$$
R_{sh} = \frac{P_{sh}}{I_{sh}^2}, \qquad Z_{sh} = \frac{V_{sh}}{I_{sh}}, \qquad X_{sh} = \sqrt{Z_{sh}^2 - R_{sh}^2}
$$

**Efficiency** at a share $x$ of full load $S$ follows from those two tests. It is greatest when the copper loss equals the core loss.

$$
\eta = \frac{x S \cos\varphi}{x S \cos\varphi + P_{oc} + x^2 P_{sh}}
$$

**Regulation** is the fall in secondary voltage from no load to load, as a share of the no-load voltage.

**Core losses** are hysteresis loss, proportional to the frequency, and eddy-current loss, proportional to its square, when the peak flux density is kept the same, that is with $V/f$ constant:

$$
\frac{P_c}{f} = k_1 + k_2 f
$$

## Circuit

The diagram on the bench redraws for the test and the winding you choose.

## Apparatus

| In the manual | Here |
|---|---|
| Transformer, single phase | 1 kVA, 220/110 V, on the nameplate |
| Variac and DC supply | the supply control of each test |
| Ammeter, voltmeter, wattmeter | the meters under the diagram |
| Oscilloscope with an RC integrator | the waveform and B-H loop drawings, shape only |
| Resistive, inductive and capacitive loads | the load selector and its setting |

## Procedure

1. **Winding resistance.** Apply DC to a winding, read $V$ and $I$, and correct the result to 75 °C. Do both windings.
2. **Open circuit.** Supply one winding with the other open. Raise the voltage in steps to the rated value, recording $V_0$, $I_0$, $P_0$ and the open winding's voltage. Plot $P_0$, $I_0$ and $\cos\varphi_0$ against voltage.
3. Look at the shape of the exciting current and of the B-H loop.
4. **Short circuit.** Short one winding with the supply at zero, then raise the voltage until rated current flows. Plot the losses and power factor against current.
5. **Load test.** At rated primary voltage, load the secondary from zero to rated current with a resistive load, then at 0.7 lagging and 0.7 leading. Plot $V_2$ and efficiency against $I_2$.
6. From the open and short-circuit results, predict the efficiency at 0.7 power factor at ¼, ½, ¾ and full load, and the load of greatest efficiency. Compare the regulation at full load for the three loads.
7. **Core losses.** Change the frequency from 25 to 60 Hz with $V/f$ constant and record the core loss. Find $k_1$ and $k_2$.

## Predict

Answer these before you switch on.

1. Draw the phasor diagram of the input voltage, the no-load current and its core-loss and magnetising parts.
2. How can eddy-current loss be made smaller?
3. Does the thickness of the laminations change the hysteresis loss?
4. Why is $V/f$ kept constant when the core losses are separated?
5. Does the core loss depend on the load?
6. Which winding, high voltage or low voltage, uses the thicker wire?
7. How does the magnetising reactance change with the applied voltage, and why?
8. Why are air cores used at high frequencies, and iron cores in power transformers?
9. Derive the condition for the greatest efficiency.
10. What would an air gap in the magnetic path do to the transformer?
11. Why does a transformer hum, and how can the noise be reduced?
12. What is the shape of the current wave with the secondary open, and with it loaded?
