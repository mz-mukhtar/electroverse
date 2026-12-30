---
reviewed: false
---

## What it does

A galvanometer shows very small currents and their direction. In a bridge it shows balance: no current, no deflection.

## Key properties

Its zero is usually in the middle of the scale. The current that moves the pointer to the end of the scale, and the resistance $R_G$ of the coil, give the voltage it needs:

$$
V_{full} = I_{full} \, R_G
$$

A [centre-zero meter](https://res.cloudinary.com/iwh/image/upload/q_auto,g_center/assets/1/26/Yokogawa_Miniature_Portable_Ammeters_and_Voltmeters_2051,_252_and_2053_Data_Sheet.pdf) with a ±0.15 mA range has about 970 Ω, so 0.15 V moves it to the end. A small resistance in parallel (a **shunt**) makes an ammeter of it, and a large one in series makes a voltmeter.

## How to identify and read it

A moving-coil meter with the letter G, zero in the middle, and often plain divisions instead of units. The sensitivity, in microamperes for each division, may be on the scale or in its papers.

## How to connect and test it

- Set the pointer to zero with the adjusting screw, with nothing connected.
- In a bridge, put it between the two middle points. Start with a large resistor in series, and take it out only when you are close to balance.
- Tap its connection for a moment first: the direction tells you which way to adjust.

## Safety and common mistakes

- Never connect it straight across a source, or to an ohmmeter: the coil and pointer are easily damaged.
- An unbalanced bridge can already send too much current through it.
- No deflection can also mean a broken wire. Check that a small change of a resistor moves the pointer.
