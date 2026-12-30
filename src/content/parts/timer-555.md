---
reviewed: false
---

## What it does

The 555 is a timer. With a resistor and a capacitor it gives one pulse of a set length (**one-shot**), or a square wave that repeats (**astable**).

## Key properties

One-shot pulse, and astable frequency:

$$
t_W = 1.1 \, R_A C \qquad f = \frac{1.44}{(R_A + 2 R_B) \, C}
$$

The pulse starts when the trigger falls below a third of the supply, and ends when the capacitor reaches two thirds. The [NE555 datasheet](https://www.ti.com/lit/ds/symlink/ne555.pdf) gives a supply of 4.5 to 16 V and an output of up to 200 mA.

## How to identify and read it

The usual one is an 8-pin chip with a notch or dot at pin 1.

| Pin | Name | Pin | Name |
|---|---|---|---|
| 1 | Ground | 8 | Supply |
| 2 | Trigger | 7 | Discharge |
| 3 | Output | 6 | Threshold |
| 4 | Reset (active low) | 5 | Control voltage |

## How to connect and test it

- Join reset to the supply when you do not use it.
- A small capacitor from the control pin to ground keeps noise out.
- Test it as a slow astable, about 1 Hz, with an LED and its resistor on the output.

## Safety and common mistakes

- In the one-shot, the trigger must go high again before the pulse should end.
- A supply above the maximum or the wrong way round destroys the chip.
- Electrolytic timing capacitors have wide tolerances, so expect the time to differ from the formula.
