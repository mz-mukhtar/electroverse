---
reviewed: false
---

## Aim

To start a DC motor, to find its no-load losses, and to find its speed and torque under load.

## Before you start

**A DC motor without its field runs away.** Connect and set the field before the armature has any voltage, never open the field of a running motor, start through a starter, and have the load off when you start.

You should know what back EMF is.

## Theory

$$
V = I_a R_a + E_b + V_{brush}, \qquad E_b = k_b \Phi \omega, \qquad T = k_T \Phi I_a
$$

At standstill there is no back EMF, so the current is set by resistance alone and is many times the rated one. A starting rheostat in the armature circuit limits it, and is cut out as the speed rises.

Speed follows

$$
n = \frac{V - I_a R_a - V_{brush}}{k \Phi}
$$

so it falls with load through the $I_a R_a$ drop and rises as armature reaction weakens the flux. A **cumulative** compound motor slows down more than a shunt motor, a **differential** one may speed up.

At constant speed the no-load losses are a constant mechanical loss and an iron loss that follows the square of the voltage.

## Circuit

The diagram redraws for each test and connection.

## Apparatus

| In the manual | Here |
|---|---|
| DC motor and a generator to load it | the 1.7 kW compound machine, loaded by its coupled generator |
| DC ammeters and voltmeters | the meters |
| Starter and field rheostat | the starter and field controls |
| Load resistor | sets the armature current |

## Procedure

1. **Starting.** With the field set and the starter fully in, switch on. Cut the starter out step by step.
2. **No load.** Vary the armature voltage, holding the speed constant with the field current. Plot the losses against the voltage squared.
3. **Load.** Set the field for rated speed with no load and keep it. Load the motor in steps and record speed and torque.
4. Repeat with resistance in the armature circuit, and as a cumulative and a differential compound motor.
5. Draw speed against armature current and against torque.

## Predict

Answer these before you switch on.

1. How can series and shunt field windings be told apart by looking?
2. How would you find a machine's load characteristic from its open-circuit characteristic?
3. Why must the field be excited before the armature of a separately excited motor is supplied?
4. How should the field and armature rheostats be set before starting?
5. What does a loose contact in the excitation circuit do?
6. What must hold when a series motor is started?
7. How is a series motor's direction of rotation reversed?
8. Why does the total flux fall with load although the field current is constant?
