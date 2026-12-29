---
reviewed: false
---

## What it does

An operational amplifier amplifies the difference between its two inputs by a very large factor. With feedback, a few resistors and capacitors decide what it does: amplify, add, subtract, integrate or oscillate.

## Key properties

Ideal rules, with negative feedback: no current into the inputs, and both inputs at the same voltage. Then

$$
A_{inverting} = -\frac{R_f}{R_1} \qquad A_{non-inverting} = 1 + \frac{R_f}{R_1}
$$

A real LM741 has limits: output a volt or two inside the supplies, about 1 MHz gain-bandwidth, and a slew rate of about 0.5 V per microsecond.

## How to identify and read it

An 8-pin chip with a notch or dot at pin 1. For the LM741: 2 inverting input, 3 non-inverting input, 4 negative supply, 6 output, 7 positive supply.

## How to connect and test it

- Power it from a positive and a negative supply with a common ground.
- Wire the feedback before applying a signal.
- A follower (output joined to the inverting input) should copy its input.

## Safety and common mistakes

- Reversed supplies destroy the chip.
- Without negative feedback the output sits at one limit.
- A clipped output means the gain times the input is more than the supply allows.
