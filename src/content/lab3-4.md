---
reviewed: false
circuits: inverting, summer, noninverting, int-sq5k, open-loop
---

## Aim

To study the operational amplifier in inverting, summing, non-inverting and integrating circuits, and to measure its open-loop gain.

## Before you start

You should know the ideal op-amp rules and Kirchhoff's laws.

Calculate and draw the transfer curves for the inverting and non-inverting cases below. Design an inverting adder with $v_o = -(3 v_1 + 4 v_2)$.

## Theory

An op-amp amplifies the difference between its two inputs. Its gain is very high, its input resistance high and its output resistance low. Without feedback the smallest input drives the output to saturation, a little inside the supply voltages. With negative feedback the external parts set the behaviour, and the two inputs are held at nearly the same voltage.

### Inverting and non-inverting

$$
\frac{v_o}{v_i} = -\frac{R_f}{R_1} \qquad \text{and} \qquad \frac{v_o}{v_i} = 1 + \frac{R_f}{R_1}
$$

### Summer and subtractor

$$
v_o = -\left( \frac{R_f}{R_1} v_1 + \frac{R_f}{R_2} v_2 + \dots \right)
$$

With equal input resistors and matching resistors to ground, a subtractor gives

$$
v_o = \frac{R_f}{R_1} (v_2 - v_1)
$$

### Integrator and differentiator

$$
v_o = -\frac{1}{RC} \int v_i \, dt + v_C(0) \qquad v_o = -R_f C \frac{dv_i}{dt}
$$

An integrator's gain falls as the frequency rises. A large resistor $R_f$ across the capacitor stops small offsets from driving it into saturation. A differentiator's gain doubles when the frequency doubles (6 dB per octave), so it amplifies noise. (The printed manual says it reduces noise.)

### Open-loop gain

In the measuring circuit the inverting input sees $1/101$ of the voltage at the middle node, a voltage large enough to measure. In phasors,

$$
A = -\frac{v_o}{v_-} \approx -300 \, \frac{v_o}{v_1 + v_o}
$$

At low frequency, where $v_o$ is nearly $-v_1$, the size is about $300 |v_o| / (|v_1| - |v_o|)$. At higher frequencies the phase matters, so measure $v_-$ directly.

## Circuit

In order: inverting, summer, non-inverting, integrator and open-loop gain. VP and VN are the ±12 V supplies.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| Op-amp | LM741 (the appendix names LF351) | LM741 model, saturating at about ±10.5 V |
| Inverting and non-inverting resistors | 50 kΩ and 100 kΩ combinations | R1, Rf |
| Integrator | 500 Ω, 100 kΩ, 10 nF | R1, Rf, C1 |
| Open-loop measurement | 50 kΩ and R/100 | Ra, Rb, Rc, Rd |
| Load | not given | RL, 10 kΩ, chosen for this app |
| Supplies | ±12 V | VP, VN |

## Procedure

1. Open **Experiment** with the inverting amplifier. Plot $v_o$ against $v_1$ from −12 to 12 V for: R1 = 50 kΩ, Rf = 100 kΩ; both 50 kΩ; and R1 = 100 kΩ, Rf = 50 kΩ.
2. Apply 16 V peak to peak at 100 Hz in the same three cases and sketch any distorted output.
3. With the summer, apply −1.5 V and −2.8 V, then −4.5 V and +3.5 V, for gains of 1 and 2.
4. Repeat step 1 with the non-inverting amplifier, both resistors 50 kΩ, and step 2 for the three cases.
5. Integrator: apply 10 V peak to peak at 5 kHz, sine, with Rf removed (delete it). Then apply a 1 V peak to peak square wave, first without and then with Rf.
6. Repeat the square wave at 500 Hz and 50 kHz.
7. Sweep the open-loop circuit from 100 Hz to 100 kHz and plot the gain.

**To discuss:** What sets the saturation voltage? What goes wrong in the integrator without Rf? What is the highest gain with a bandwidth of 1 kHz, and of 100 kHz?

## Predict

Answer these before you run anything.

1. What happens to the inverting amplifier's output when $R_f/R_1$ times the input exceeds the supply?
2. What shape does an integrator give from a square wave? From a sine?
3. How does the open-loop gain change between 100 Hz and 100 kHz?
