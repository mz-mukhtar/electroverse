---
reviewed: false
---

## What it does

A D flip-flop stores one bit. At each rising edge of the clock it copies D to the output Q, and holds it until the next. The 7474 has two.

## Key properties

| Preset | Clear | Clock | D | Q |
|---|---|---|---|---|
| 0 | 1 | any | any | 1 |
| 1 | 0 | any | any | 0 |
| 1 | 1 | rising | 1 | 1 |
| 1 | 1 | rising | 0 | 0 |
| 1 | 1 | 0 | any | no change |

From the [SN7474 datasheet](https://www.ti.com/lit/ds/symlink/sn74ls74a.pdf): supply 4.75 to 5.25 V. D must be steady for 20 ns before the edge and 5 ns after it. With $\overline{Q}$ joined to D, the output runs at half the clock's frequency.

## How to identify and read it

A 14-pin chip with a notch at pin 1. Ground is pin 7 and the 5 V supply is pin 14.

| | Clear | D | Clock | Preset | Q | $\overline{Q}$ |
|---|---|---|---|---|---|---|
| First | 1 | 2 | 3 | 4 | 5 | 6 |
| Second | 13 | 12 | 11 | 10 | 9 | 8 |

## How to connect and test it

- Join preset and clear to 5 V when you do not use them. They act at once, without the clock.
- Set D, give one clock edge, and check Q. Then change D: Q must not follow until the next edge.

## Safety and common mistakes

- A push button bounces: one press can give several clock edges. Use a debounced button or a generator.
- Preset and clear must not both be 0: Q and its opposite are then both 1.
- More than 7 V on the supply can destroy a TTL chip.
