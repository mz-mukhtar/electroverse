---
reviewed: false
---

## What it does

A diode lets current pass one way, from **anode** to **cathode**, and blocks the other way. It is used to rectify alternating voltage, to protect circuits and to clamp signals.

## Key properties

$$
i = I_s \left( e^{v / (\eta V_T)} - 1 \right)
$$

with $V_T$ about 25 mV at room temperature. A silicon diode drops roughly 0.6 to 1 V when conducting. Its limits are the **average forward current** (1 A for a 1N4001) and the **peak reverse voltage** (50 V for a 1N4001).

## How to identify and read it

A black or glass cylinder with a **band at the cathode**, and the type printed on it, such as 1N4001.

## How to connect and test it

- On the multimeter's diode range, red lead to anode shows the forward voltage; reversed, it reads open.
- Always put a resistor in series to limit the current.
- Measure the voltage across it, and the current from the drop across the resistor.

## Safety and common mistakes

- Connected straight across a supply in the forward direction, it is destroyed.
- Check the band before powering on.
- Do not treat the 0.7 V drop as exact: it rises with current and falls with temperature.
