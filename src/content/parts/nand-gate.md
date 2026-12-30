---
reviewed: false
---

## What it does

A NAND gate gives a 0 only when **both** its inputs are 1. The 7400 has four of them, and any other logic function can be made from NAND gates alone.

## Key properties

$$
Y = \overline{A \cdot B}
$$

| A | B | Y |
|---|---|---|
| 0 | 0 | 1 |
| 0 | 1 | 1 |
| 1 | 0 | 1 |
| 1 | 1 | 0 |

From the [SN7400 datasheet](https://www.ti.com/lit/ds/symlink/sn7400.pdf): supply 4.75 to 5.25 V. An input counts as 1 above 2 V and as 0 below 0.8 V. An output takes in up to 16 mA when low, but gives only 0.4 mA when high.

## How to identify and read it

A 14-pin chip with a notch at pin 1. The gates, as inputs → output, are 1, 2 → 3; 4, 5 → 6; 10, 9 → 8; and 13, 12 → 11. Ground is pin 7 and the 5 V supply is pin 14.

## How to connect and test it

- Connect pins 14 and 7 first: they are often missing from a circuit diagram.
- Go through all four rows of the truth table with a voltmeter on the output.
- With its two inputs joined, a NAND gate is an inverter.

## Safety and common mistakes

- More than 7 V on the supply can destroy it.
- Do not leave inputs open. Join unused ones to a used input or to a fixed level.
- Never join two outputs.
- To light an LED, let the output take the current in: LED and resistor from the supply to the output. It then lights on a 0.
