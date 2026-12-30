---
reviewed: false
---

## What it does

A counter steps through the binary numbers, one step for each clock pulse. The 4029 counts up or down, in binary or in decades.

## Key properties

Four outputs, Q1 (lowest) to Q4, give the counts 0 to 15 in binary mode and 0 to 9 in decade mode. In binary mode, counting up, Q4 runs at a sixteenth of the clock's frequency:

$$
f_{Q4} = \frac{f_{clock}}{16}
$$

From the [CD4029B datasheet](https://www.ti.com/lit/ds/symlink/cd4029b.pdf): supply 3 to 18 V, and a clock of up to 2 MHz at 5 V or 4 MHz at 10 V. It counts on the rising edge.

## How to identify and read it

A 16-pin CMOS chip with a notch at pin 1.

| Pin | Name | Pin | Name |
|---|---|---|---|
| 1 | Preset enable | 9 | Binary (1) / decade (0) |
| 2 | Q4 | 10 | Up (1) / down (0) |
| 3 | Preset input 4 | 11 | Q2 |
| 4 | Preset input 1 | 12 | Preset input 2 |
| 5 | Carry in (active low) | 13 | Preset input 3 |
| 6 | Q1 | 14 | Q3 |
| 7 | Carry out (active low) | 15 | Clock |
| 8 | Ground | 16 | Supply |

## How to connect and test it

- To count: carry in (5) and preset enable (1) low.
- To clear it: the four preset inputs low, then preset enable high for a moment.
- Clock it slowly and check the outputs against the binary numbers.

## Safety and common mistakes

- Leave no CMOS input open: an open input makes it count at random. Join it to the supply or to ground.
- Static electricity can damage CMOS. Touch ground before you handle the chip.
- At 5 V the outputs are sure to give only about 0.5 mA, too little for a normal LED. Use a transistor or a buffer.
