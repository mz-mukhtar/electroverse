---
reviewed: false
---

## Aim

To understand the three-phase induction motor and how its torque depends on slip, supply voltage and rotor resistance.

## Before you start

**Three-phase voltage and a turning shaft can both kill.** Keep hands and loose clothing away from the coupling, connect the supply last and never change a connection while it is live.

The manual gives theory and questions here, and no procedure. The bench is an explorer: it computes any point of the curve, and nothing on it trips.

## Theory

Three windings fed by three-phase currents make a field that turns at the synchronous speed

$$
n_s = \frac{60 f}{p}
$$

with $p$ the number of pole pairs. The rotor turns at a different speed $n$, and the **slip** is

$$
s = \frac{n_s - n}{n_s}
$$

The rotor's EMF has the slip frequency $s f$. Referred to the stator, one phase is $R_1 + jX_1$, then the core-loss resistance $R_c$ in parallel with $jX_m$, then $R_2'/s + jX_2'$. The air gap needs a large magnetising current, so the exciting branch cannot be left out as it often is for a transformer.

Of the power crossing the air gap, the share $s$ is lost in the rotor copper and the share $1 - s$ becomes mechanical. The torque is

$$
T = \frac{3 I_2'^2 R_2' / s}{\omega_s}
$$

Between slip 1 and 0 the machine is a **motor**. Driven above synchronous speed, with negative slip, it is a **generator**. Driven against its field, with slip above 1, it is a **brake**. Adding resistance to a wound rotor moves the greatest torque towards standstill without changing its size.

## Circuit

The diagram shows the motor, the resistance in its rotor circuit and the machine that sets its speed.

## Apparatus

| In the manual | Here |
|---|---|
| Three-phase induction motor | 2.2 kW slip ring motor, on the nameplate |
| A drive to force any slip | the slip control |
| External rotor resistance | the resistance control |
| Torque and speed measurement | the meters |

## Procedure

1. Open **Experiment**, switch on and raise the voltage to 380 V.
2. Move the slip from −1 to 2 and record points in all three regions.
3. Note the starting torque, the greatest torque and the slip it comes at.
4. Add rotor resistance and repeat. Find the value that gives the greatest torque at standstill.
5. Lower the voltage and see how the curve changes.

## Predict

Answer these before you switch on.

1. How and when is a rotating magnetic field produced?
2. Why is the starting current larger than the rated current?
3. Why are special measures taken to lower it?
4. What are the losses of an induction motor, and what does each depend on?
5. What do supply voltage, frequency and rotor resistance do to the torque-speed curve?
6. How are the greatest torque, the starting torque, the slip of greatest torque and the starting current changed by: the voltage alone, the frequency alone, the rotor resistance alone, and voltage and frequency together in a constant ratio?
7. Derive simple expressions for torque and current from the approximate equivalent circuit.
8. What happens to the stator current as the slip goes beyond 1?
9. Sketch torque-speed curves at several voltages, and show how speed can be controlled by voltage when the rotor resistance is high.
10. Design an experiment that draws the whole torque-speed curve on an oscilloscope.
