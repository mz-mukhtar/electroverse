---
reviewed: false
---

## Aim

To find the equivalent circuit of an induction motor from no-load and blocked-rotor tests, and its performance from a load test.

## Before you start

**Three-phase voltage and a turning shaft can both kill.** Connect the supply last, have the variac at zero when you switch on, hold the rotor only with its proper clamp, and do not run the blocked-rotor test longer than needed.

You should know the equivalent circuit of the motor and the two-wattmeter method.

## Theory

**No load.** The slip is nearly zero. The input is the iron loss, the friction and windage, and a little stator copper loss:

$$
P_0 = P_{cu0} + P_{Fe} + P_{mech}
$$

Plotted against $V^2$, the input is nearly a straight line that meets $V = 0$ at $P_{mech}$. Then, per phase of the delta,

$$
R_c = \frac{3 V^2}{P_{Fe}}, \qquad X_m = \frac{V}{\sqrt{I_{ph}^2 - (V/R_c)^2}}
$$

**Blocked rotor.** Rated current flows at a low voltage, so the iron loss is small:

$$
R_{sc} = \frac{P_{sc}}{3 I_{ph}^2} = R_1 + R_2', \qquad Z_{sc} = \frac{V}{I_{ph}}, \qquad X_{sc} = \sqrt{Z_{sc}^2 - R_{sc}^2} = X_1 + X_2'
$$

with $I_{ph} = I / \sqrt{3}$. It is usual to take $X_1 = X_2'$. These are approximations: the exciting branch is neglected, so expect results within about ten per cent.

**Load.** The motor drives a DC generator, and its output is what the generator takes:

$$
P_{out} = V_a I_a + I_a^2 R_a + I_f^2 R_f + P_{mech,g}
$$

## Circuit

The diagram redraws for each test. In the load test the generator's load is switched by SW2.

## Apparatus

| In the manual | Here |
|---|---|
| Induction motor | 2.2 kW slip ring motor |
| DC generator as a load | armature 1.2 Ω, field 220 Ω plus rheostat, mechanical loss 80 W |
| Two wattmeters, ammeters, voltmeters | the meters |
| Three-phase auto-transformer | the variac |
| Rheostat and load resistors | the field rheostat and load resistance |

## Procedure

1. **No load.** Raise the voltage up to 1.2 of rated, recording voltage, current and power. Plot the power against voltage and against voltage squared.
2. **Blocked rotor.** Hold the rotor and raise the voltage from zero until the current is about 1.2 of rated. Plot power, $R_{sc}$ and $X_{sc}$ against current.
3. From the two tests find the parameters of the equivalent circuit.
4. **Load.** Start the motor, close SW2 with the load resistance at its largest, then lower it in steps up to rated motor current. Record everything and work out output, efficiency, slip, torque and power factor.
5. For the wound rotor, see how added rotor resistance changes the slip, on the torque-slip explorer.

## Predict

Answer these before you switch on.

1. Do the magnetising branch parameters stay the same at every voltage? Explain.
2. Are the core and mechanical losses the same under all operating conditions?
