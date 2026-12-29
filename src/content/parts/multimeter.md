---
reviewed: false
---

## What it does

A multimeter measures voltage, current and resistance, and usually continuity and diodes, one at a time.

## Key properties

As a **voltmeter** its resistance is high, about 10 MΩ on a digital meter, and it goes **across** two points. As an **ammeter** its resistance is small and it goes **in series**. On ohms it supplies its own current. A voltmeter of resistance $R_M$ loads a circuit of Thevenin resistance $R_{th}$:

$$
\frac{V_{read}}{V_{true}} = \frac{R_M}{R_M + R_{th}}
$$

## How to identify and read it

A dial for the quantity and range, a display, and sockets marked COM, V Ω, mA and A. The black lead always goes to COM. Choose the range just above the expected value.

## How to connect and test it

- Set the dial **before** touching the circuit.
- For current, break the circuit and put the meter in the gap.
- Test continuity by touching the leads together first.

## Safety and common mistakes

- A meter set to current and put across a supply is a short circuit: it blows the fuse or worse.
- Never measure resistance or continuity on a powered circuit.
- Alternating ranges are accurate only near mains frequency and for sine waves, unless the meter says true RMS.
