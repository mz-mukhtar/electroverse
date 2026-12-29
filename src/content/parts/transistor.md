---
reviewed: false
---

## What it does

A bipolar transistor uses a small base current to control a much larger collector current. It amplifies signals and works as an electronic switch.

## Key properties

For an npn transistor in the active region:

$$
I_C = \beta I_B \qquad I_E = I_C + I_B \qquad V_{BE} \approx 0.65 \text{ V}
$$

It has three regions: **cut-off** (off), **active** (amplifying) and **saturation** (fully on, $V_{CE}$ about 0.2 V). The gain $\beta$ differs widely between parts of one type. Limits for a BC107: 45 V, 100 mA, 300 mW.

## How to identify and read it

Three legs, in a metal can or a black half-cylinder, with the type printed on it. The order of emitter, base and collector **depends on the type**: look it up in the data sheet. On a BC107 can the tab is next to the emitter.

## How to connect and test it

- On the diode range, base to emitter and base to collector each behave as a diode.
- Put a resistor in the base lead and one in the collector.
- Check the operating point with no signal: the voltages at base, emitter and collector.

## Safety and common mistakes

- Swapping collector and emitter gives very little gain.
- A base driven with no resistor destroys the transistor.
- $V_{CE} \times I_C$ must stay below the power rating.
