---
reviewed: false
---

## What it does

A light-emitting diode gives light when current flows through it forwards. In the lab it shows whether an output is high or low.

## Key properties

Its brightness follows the current, and its voltage hardly changes, so a series resistor must set the current:

$$
R = \frac{V_S - V_F}{I_F}
$$

For one common 5 mm red LED the [datasheet](https://www.kingbrightusa.com/images/catalog/SPEC/WP7113ID.pdf) gives a forward voltage of 1.9 V typical, 2.3 V at most, at 10 mA. Its limits are 30 mA forwards and 5 V in reverse. From 5 V at 10 mA, $R$ = 310 Ω, so use the next standard value, 330 Ω. Other colours have other voltages.

## How to identify and read it

The longer lead is the **anode** (positive) and the shorter one is the **cathode** (negative). The colour of the case is not always the colour of the light.

## How to connect and test it

- Put the resistor in series, on either side of the LED.
- Anode towards the positive side, cathode towards ground.
- The diode test of many multimeters makes a good LED glow faintly one way round, and not the other.

## Safety and common mistakes

- Never connect an LED straight across a supply: with no resistor, the current is not limited.
- The wrong way round it stays dark, and more than about 5 V in reverse can damage it.
- An LED loads the output that drives it. Check that the output can supply its current.
