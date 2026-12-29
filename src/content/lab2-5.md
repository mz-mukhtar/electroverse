---
reviewed: false
circuits: divider, base-resistor
---

## Aim

To study how a transistor is biased and how well different circuits hold the operating point.

## Before you start

You should know the DC model of a transistor, load lines and Thevenin's theorem.

Design, for $V_{CC}$ = 12 V, $I_C$ = 10 mA and a 5 kΩ load with symmetrical clipping, both a base-resistor bias circuit and a divider bias circuit using a BC107. Ignore temperature.

## Theory

The operating point must keep the transistor in its linear region for the whole signal swing, within its ratings, and reasonably constant when temperature changes or the transistor is replaced. As temperature rises, $V_{BE}$ falls by about 2.5 mV per °C and the leakage current $I_{CBO}$ roughly doubles every 10 °C.

A **stability factor** says how much $I_C$ changes with one of these:

$$
\Delta I_C = S_\beta \Delta\beta + S_V \Delta V_{BE} + S_I \Delta I_{CBO}
$$

A small factor means a stable circuit.

### Base-resistor bias

$$
I_B = \frac{V_{CC} - V_{BE}}{R_B} \qquad I_C = \beta I_B + (\beta + 1) I_{CBO}
$$

$$
S_\beta = I_B + I_{CBO} \qquad S_V = -\frac{\beta}{R_B} \qquad S_I = \beta + 1
$$

The current follows $\beta$ almost exactly.

### With an emitter resistor

A rise in current raises the emitter voltage, which reduces the base current. This negative feedback gives

$$
I_C = \frac{\beta (V_{BB} - V_{BE}) + (\beta + 1) I_{CBO} (R_B + R_E)}{R_B + (\beta + 1) R_E}
$$

$$
S_\beta = \frac{(R_B + R_E)(I_B + I_{CBO})}{R_B + (\beta + 1) R_E} \qquad S_V = -\frac{\beta}{R_B + (\beta + 1) R_E}
$$

$$
S_I = \frac{(\beta + 1)(R_B + R_E)}{R_B + (\beta + 1) R_E}
$$

For **divider bias**, replace the divider by its Thevenin equivalent:

$$
V_{BB} = V_{CC} \frac{R_2}{R_1 + R_2} \qquad R_B = \frac{R_1 R_2}{R_1 + R_2}
$$

A capacitor $C_E$ across $R_E$ keeps the feedback from reducing the signal gain.

### Load lines

With $R_E$ bypassed, the DC and AC loads are

$$
R_{dc} = R_C + R_E \qquad R_{ac} = R_C \parallel R_L
$$

For the largest swing before clipping, put the point half way along the AC load line:

$$
V_{CE} = I_C R_{ac} \qquad I_C = \frac{V_{CC}}{R_{ac} + R_{dc}}
$$

## Circuit

The first drawing is divider bias (the manual's figure 5), the second base-resistor bias (figure 4).

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| R1, R2 | 120 kΩ, 56 kΩ | the same |
| RB | 1 MΩ | the same |
| RC, RE, RL | 1.8 kΩ, 1 kΩ, 27 kΩ | the same |
| C1, C2, CE | 10 µF, 10 µF, 200 µF | the same |
| Supply | 9 V | VCC |
| Transistor | BC107B or BC147B | Q1, BC107 model, with other gains to choose |
| Signal | 1 kHz | VS |

## Procedure

1. Open **Experiment** with divider bias. Record the DC potentials of the collector, base and emitter.
2. Apply 1 kHz at 10 mV and record the output. Raise the input until the output distorts, then until it clips. Record input and output each time.
3. Set RE to 900, 950, 1000, 1050 and 1100 Ω and record the voltage across it.
4. Repeat steps 1 to 3 with base-resistor bias.
5. Change the transistor's gain and repeat steps 1 to 3 for both circuits.
6. Calculate $I_C$ for each case, and from the DC readings find $V_{CE}$, $V_{BE}$, $I_B$ and $\beta$.

**To discuss:** The divider circuit was designed for a 2 V peak output. Does it reach it without serious distortion? Which clips first, saturation or cut-off? What happens to the gain and to the input waveform as the signal grows?

## Predict

Answer these before you run anything.

1. Estimate the base voltage and collector current of the divider circuit.
2. When you change to a transistor with higher $\beta$, which circuit's collector current changes more?
3. Does a larger $R_E$ make the current rise or fall?
4. What would removing CE do to the gain?
