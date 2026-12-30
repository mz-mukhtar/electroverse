---
reviewed: false
---

## What it does

A loudspeaker turns an alternating current into sound: a coil in a magnet's field pushes a cone back and forth.

## Key properties

Its **impedance**, often 8 Ω, and its rated power decide what may drive it:

$$
P = \frac{V_{RMS}^2}{Z}
$$

The impedance changes with frequency. One small 8 Ω [loudspeaker](https://www.sameskydevices.com/product/resource/gf0501.pdf) is rated 0.25 W, or 1.41 V RMS. It is specified as 6.8 to 9.2 Ω at 0.8 kHz, and it resonates at about 450 Hz.

## How to identify and read it

Two terminals, and the impedance and power printed on the back of the magnet. Where one terminal is marked +, a positive voltage there moves the cone the same way on every loudspeaker of that type. This matters only when you use several.

## How to connect and test it

- An ohmmeter reads the coil's DC resistance, usually somewhat less than the rated impedance, and the cone may click.
- Behind a single-supply amplifier, connect it through a large capacitor, which blocks the DC. With 470 µF and 8 Ω the cut-off is about 42 Hz.
- Start with the volume at its lowest.

## Safety and common mistakes

- DC through the coil heats it and holds the cone to one side.
- An impedance lower than the amplifier is made for draws too much current.
- Do not connect one straight to a function generator or an op-amp: 8 Ω is a very heavy load for them.
