---
reviewed: false
---

## What it does

A transformer changes an alternating voltage into a higher or lower one, and separates the two circuits electrically. In a power supply it brings the mains down to a few volts.

## Key properties

For an ideal transformer with $N_p$ and $N_s$ turns

$$
\frac{V_s}{V_p} = \frac{N_s}{N_p} \qquad \frac{I_s}{I_p} = \frac{N_p}{N_s}
$$

The voltages are RMS values, so the peak is $\sqrt2$ times higher: 6 V RMS peaks at 8.49 V. A **centre tap** divides the secondary into two equal halves. The size is given in volt-amperes (VA): one small [transformer](https://www.hammfg.com/files/parts/pdf/166F12.pdf) gives 12.6 V with a centre tap, at 0.3 A, or 3.78 VA.

## How to identify and read it

Two or more coils on an iron core. The label gives the primary and secondary voltages, the frequency and the current or VA. Wire colours differ between makers. On the transformer above, black is the primary, green the secondary and green with yellow the centre tap.

## How to connect and test it

- With the mains **unplugged**, check each winding for continuity, and check that primary and secondary are not joined.
- Measure the secondary with the meter on AC volts. Both halves should read the same from the centre tap.
- In a full-wave rectifier the centre tap is the common point of the output.

## Safety and common mistakes

- The primary is at mains voltage: enclosed terminals, a fuse, and supervision.
- It does not work on DC. A steady voltage across the primary drives a large current and overheats it.
- Used the wrong way round, a step-down transformer gives a dangerous voltage.
