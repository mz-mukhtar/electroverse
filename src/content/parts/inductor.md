---
reviewed: false
---

## What it does

An inductor is a coil that stores energy in its magnetic field. Its current cannot jump: it resists any change. To a steady current it is just the resistance of its wire.

## Key properties

$$
v = L \frac{di}{dt} \qquad W = \tfrac{1}{2} L I^2
$$

With a resistor the time constant is $\tau = L / R$. Its reactance grows with frequency:

$$
X_L = 2 \pi f L \qquad Q = \frac{2 \pi f L}{r}
$$

where $r$ is the winding resistance. With a capacitor it resonates at $f_0 = 1 / (2 \pi \sqrt{LC})$.

## How to identify and read it

A visible coil, a ring-shaped toroid, or a part shaped like a fat resistor with colour bands (read in microhenries). Lab decade inductors are set with switches. A **bridge** or LCR meter measures the value.

## How to connect and test it

- Check continuity with the multimeter: a good coil reads a few ohms, a broken one reads open.
- Measure $r$ and remember it in calculations.
- Keep coils apart, or at right angles, so that they do not couple.

## Safety and common mistakes

- Switching off the current in a coil makes a high voltage spike, which can damage transistors and give a shock. A diode across a relay coil absorbs it.
- A core saturates at high current and the inductance falls.
- Ignoring the winding resistance makes resonance look sharper than it is.
