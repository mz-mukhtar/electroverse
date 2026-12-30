---
reviewed: false
---

## What it does

A one-shot, or monostable, gives a single pulse of a set length each time it is triggered. The 74121 ignores new triggers while its pulse lasts.

## Key properties

A capacitor and a resistor set the length, whatever the input does meanwhile:

$$
t_W = C_{ext} \, R_T \ln 2 \approx 0.7 \, C_{ext} R_T
$$

From the [SN74121 datasheet](https://www.ti.com/lit/ds/symlink/sn74121.pdf): $R_T$ from 2 kΩ to 40 kΩ, and a supply of 4.75 to 5.25 V. With 10 kΩ and 1 µF the pulse is typically 7 ms.

## How to identify and read it

A 14-pin chip with a notch at pin 1. Pins 2, 8, 12 and 13 are not connected. The photo shows the D121D, an East German equivalent of the 74121.

| Pin | Name | Pin | Name |
|---|---|---|---|
| 1 | $\overline{Q}$ | 9 | Internal 2 kΩ resistor |
| 3 | A1 | 10 | Capacitor |
| 4 | A2 | 11 | Capacitor and resistor |
| 5 | B | 14 | 5 V supply |
| 6 | Q | 7 | Ground |

## How to connect and test it

- Timing capacitor between pins 10 and 11, timing resistor from pin 11 to the supply.
- To use the internal resistor instead, join pin 9 to the supply.
- With A1 or A2 low, a rising edge on B starts the pulse. With B high, a falling edge on A1 or A2 starts it.
- Measure the pulse on the oscilloscope and compare it with the formula.

## Safety and common mistakes

- An electrolytic capacitor goes with its positive side to pin 10.
- Triggers that come too close together make the pulse uneven: the pulse should fill at most 67% of the time with 2 kΩ, or 90% with 40 kΩ.
- It is not the 74122, which can be triggered again during its pulse and has other pins.
