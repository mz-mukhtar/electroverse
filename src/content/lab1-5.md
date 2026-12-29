---
reviewed: false
---

## Aim

To study how the current and voltage change when a capacitor charges through a resistor, and how a resistor and coil respond to a square wave.

## Before you start

You should know Kirchhoff's voltage law, the laws of the capacitor and the inductor, and the exponential function.

Find the source voltage that gives a peak current of 20 µA through 1 MΩ. Calculate the time constant for 1 MΩ and 8 µF, and prepare a table of current and capacitor voltage every 3 seconds.

## Theory

A transient is what a circuit does between a sudden change and the steady state that follows. The three elements obey

$$
v_R = i R \qquad v_L = L \frac{di}{dt} \qquad v_C = \frac{q}{C} = \frac{1}{C} \int i \, dt
$$

### RC circuit

A source $E$ is switched on to $R$ and an uncharged $C$ in series:

$$
i R + \frac{1}{C} \int i \, dt = E
$$

The solution is

$$
i(t) = \frac{E}{R} \, e^{-t / RC} \qquad v_C(t) = E \left( 1 - e^{-t / RC} \right)
$$

The **time constant** is $\tau = RC$. After one time constant the capacitor voltage has risen to 63 % of its final value and the current has fallen **to 37 %** of its peak. At the first instant the capacitor behaves as a short circuit.

### A voltmeter across the capacitor

A real voltmeter has a resistance $R_M$ in parallel with $C$. The capacitor then stops short of $E$:

$$
v_C(t) = V_f \left( 1 - e^{-t / \tau'} \right)
$$

$$
V_f = E \, \frac{R_M}{R + R_M} \qquad \tau' = \frac{R R_M}{R + R_M} \, C
$$

The source current no longer falls to zero. It tends to $E / (R + R_M)$. When the source is disconnected, the capacitor discharges through the meter with time constant $R_M C$, which is a way of finding $R_M$.

### RL circuit

For a step of $E$ into $R$ and $L$ in series:

$$
L \frac{di}{dt} + i R = E
$$

$$
i(t) = \frac{E}{R} \left( 1 - e^{-t R / L} \right) \qquad v_L(t) = E \, e^{-t R / L}
$$

Here $\tau = L / R$. At first the coil behaves as an open circuit and in the end as a short circuit. When the voltage falls back to zero, the current decays and $v_L$ becomes negative.

## Circuit

The first two drawings are the RC circuit with an ideal voltmeter and with a 10 MΩ one (RM). The third is the RL circuit on a square wave.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| Resistor $R$ | 1 MΩ | R1, 1 MΩ |
| Capacitor | 8 µF | C1, 8 µF |
| Source | DC supply, voltage to be calculated | VST1, a step to 20 V at time zero |
| Switch and stop-watch | yes | the step source, and the time axis of the plot |
| Voltmeter resistance | not given | RM, 10 MΩ, chosen for this app |
| RL resistor and coil | values not given | 1 kΩ and 100 mH, chosen for this app |
| RL signal | square wave | VSQ1, 0 to 10 V at 500 Hz, chosen for this app |

There is no switch on the bench, so the discharge of the capacitor cannot be simulated.

## Procedure

1. Open **Experiment** with the RC circuit and run it. Read the peak current.
2. Point at the plots and record the current and the capacitor voltage every 3 s. The manual asks for 3 minutes of readings and three repeats; the circuit has settled long before that, and repeated runs give the same numbers.
3. Plot $i(t)$ and mark where it reaches 37 % of its starting value. Compare that time with $RC$. (The printed manual gives 63 % here, but that is how far the current has dropped, not what is left.)
4. Plot $v_C(t)$ and find the time constant from it too.
5. Run the circuit with the 10 MΩ voltmeter. Compare the final voltage and the time constant with the ideal case.
6. On a real bench, open the switch once the capacitor is charged and record the voltage as it falls. Use it to find the resistance of the voltmeter.
7. Run the RL circuit. Sketch the voltage across R1 and across L1. Then repeat with a much smaller and a much larger resistance.

**To discuss:** Why is a square wave a convenient way to study the RL circuit? How does the voltmeter load the circuit?

## Predict

Answer these before you run anything.

1. What is the current just after switching on, and long afterwards?
2. With the 10 MΩ voltmeter, will the capacitor reach 20 V? Will it get there sooner or later?
3. In the RL circuit, what happens to the shape of $v_R$ if $R$ is made very small? Very large?
