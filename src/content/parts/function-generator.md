---
reviewed: false
---

## What it does

A function generator produces repeating signals, usually sine, square and triangle, to test how a circuit responds.

## Key properties

Frequency, amplitude, offset and waveform. Its output resistance is usually 50 Ω or 600 Ω, so a load of similar size reduces the voltage:

$$
V_{load} = V_{open} \frac{R_L}{R_L + R_{out}}
$$

Peak-to-peak is twice the peak; a sine's RMS value is the peak divided by $\sqrt2$.

## How to identify and read it

Buttons or a switch for the waveform, a frequency dial with a range multiplier, amplitude and offset knobs, and BNC outputs. The TTL output is a fixed 0 to 5 V square wave.

## How to connect and test it

- Connect its ground to the circuit's ground.
- Set the amplitude by looking at it on the oscilloscope, with the circuit connected.
- Keep the offset at zero unless you need it.

## Safety and common mistakes

- Never connect the output to a supply or to another output.
- Confusing peak with peak-to-peak doubles or halves every result.
- An accidental offset can push an amplifier into clipping.
