---
reviewed: false
---

## What it does

A zener diode conducts forwards like any diode, and also conducts in reverse above a set voltage, which then stays nearly constant. It is used to hold a voltage steady and to limit signals.

## Key properties

The zener voltage $V_Z$, its slope resistance $r_z$, and a maximum power:

$$
P = V_Z I_Z
$$

As a regulator fed from $V_S$ through $R$, with load current $I_L$:

$$
I_Z = \frac{V_S - V_Z}{R} - I_L
$$

It regulates only while $I_Z$ stays above zero.

## How to identify and read it

A small glass or black cylinder with a band at the cathode. The type or voltage is printed on it, for example 6V2 for 6.2 V.

## How to connect and test it

- Connect it **backwards** compared with a normal diode: cathode towards the positive side.
- Always use a series resistor.
- Raise the supply slowly and watch the voltage across it stop rising.

## Safety and common mistakes

- Without a series resistor the current is unlimited and the diode fails.
- Connected forwards, it just drops about 0.7 V.
- A multimeter's diode test does not show the zener voltage.
