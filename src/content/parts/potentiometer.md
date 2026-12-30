---
reviewed: false
---

## What it does

A potentiometer is a resistor with a third terminal, the **wiper**, that slides along it. It divides a voltage in an adjustable ratio, or works as a variable resistor.

## Key properties

With its ends across a voltage $V$, and with little current taken from the wiper, the wiper's voltage is

$$
V_{wiper} = V \, \frac{R_{lower}}{R_{total}}
$$

where $R_{lower}$ is the part between the wiper and the lower end. As a variable resistor, only the wiper and one end are used. One small [trimmer](https://www.bourns.com/docs/product-datasheets/3386.pdf) comes in values from 10 Ω to 2 MΩ, ±10%, rated 0.5 W up to 85 °C, and turns through about 280°.

## How to identify and read it

Three terminals. On that trimmer the ends are 1 and 3 and the wiper is 2. Small ones carry a three-digit code: two digits and the number of zeros, so 103 is 10 kΩ. The taper matters too: *linear* changes evenly with the angle, and *audio* does not.

## How to connect and test it

- Measure between the two ends: the full resistance, whatever the setting.
- Measure from one end to the wiper while you turn it: the reading should change smoothly, with no jumps.
- As a variable resistor, start at the highest resistance.

## Safety and common mistakes

- The power rating is for the **whole** track. With only a small part in use, much less power is safe.
- Turned to zero, a variable resistor is a short circuit. A fixed resistor in series limits the current.
- A load on the wiper lowers its voltage.
