---
reviewed: false
---

## What it does

A capacitor stores charge on two plates separated by an insulator. Its voltage cannot jump: charging takes current and time. It passes changing signals and blocks a steady voltage once charged.

## Key properties

$$
Q = C V \qquad i = C \frac{dv}{dt} \qquad W = \tfrac{1}{2} C V^2
$$

With a series resistor the time constant is $\tau = RC$, and at frequency $f$ its reactance has the size

$$
X_C = \frac{1}{2 \pi f C}
$$

In parallel capacitances add; in series their reciprocals add. Each has a capacitance, a tolerance and a **maximum voltage**.

## How to identify and read it

Small discs and boxes are usually ceramic or film, with no polarity. A code such as **104** means 10 followed by 4 zeros, in picofarads: 100 nF. Tall cans are **electrolytic**: they print the value and voltage, and a stripe marks the **negative** lead. The longer lead is positive.

## How to connect and test it

- Discharge it first, through a resistor.
- Use the multimeter's capacitance range with the capacitor out of the circuit.
- On the oscilloscope, charge it through a known resistor and read the time to reach 63 % of the step.

## Safety and common mistakes

- An electrolytic connected backwards can heat, swell and burst.
- Stay below the marked voltage.
- A large capacitor can stay charged after the supply is off.
- Mixing up nF and µF changes a time constant a thousand times.
