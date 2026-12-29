---
reviewed: false
---

## Aim

To time a single pulse with a 74121, and to find its shortest and longest pulse over the recommended timing resistances.

## Before you start

You should know how a capacitor charges through a resistor, and what a rising edge is.

Work out the pulse for $R_D$ = 10 kΩ and $C_1$ = 0.1 µF.

## Theory

A one-shot, or **monostable**, has one state it can rest in. A trigger sends it to the other state for a fixed time, and then it returns by itself.

The 74121 has three trigger inputs. With A1 or A2 low, a **rising** edge on B starts the pulse. With B high, a **falling** edge on A1 or A2 starts it. B is a Schmitt trigger input, so even a slow edge works.

A capacitor between pins 10 and 11 and a resistor from pin 11 to the supply set the time. At rest, pin 11 sits at about 0.7 V and pin 10 is high. A trigger pulls pin 10 to ground, and the capacitor carries pin 11 down with it, below ground. The resistor then brings pin 11 back up. When it reaches 0.7 V the pulse ends. This takes

$$
t = R_D C_1 \ln 2 \approx 0.7 R_D C_1
$$

This is the formula in the [maker's datasheet](https://www.ti.com/lit/ds/symlink/sn74121.pdf), and also in the printed manual.

Once a pulse has begun, further triggers do nothing, and the length of the input pulse does not matter.

The datasheet recommends 2 kΩ to 40 kΩ for the resistor. The printed manual says 22 kΩ to 40 kΩ, which looks like a misprint, because its own drawing has 10 kΩ.

### Which chip is it?

The manual's procedure calls this chip **74122**. Its drawing has the pins of the **74121**: triggers on 3, 4 and 5, Q on 6 and the timing parts on 10 and 11. Its theory describes the 74121 too, so that is the chip used here.

A 74122 wired like the drawing would never give a pulse, because two of its inputs would be held low. Wired correctly, its pulse would be about half as long.

## Circuit

Pin 14, the supply, is not in the manual's drawing. The drawing marks one timing pin "9 (11)". Here it is pin 11, as the datasheet has it for an external resistor. Pins 1 and 9 stay open.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| One-shot | 74122 in the text, 74121 in the drawing | a simplified 74121 |
| RD | decade resistance, 10 kΩ | 10 kΩ |
| C1 | no value in this drawing; 0.1 µF elsewhere on the same board | 0.1 µF |
| Input | function generator, duty cycle as large as possible | 0 to 5 V, 200 Hz, 90% high |
| Supply | 5 V | 5 V |

## Procedure

1. Open **Experiment**, build the circuit, check it and run it. Leave pins 1 and 9 open.
2. Measure how long the output stays high. Which edge of the input starts it?
3. Look at the capacitor's voltage together with the output. What happens to it during the pulse?
4. Set RD to 2 kΩ and to 40 kΩ. Measure the shortest and the longest pulse.
5. Set the duty cycle of the input to 50%, then to 5%. Does the pulse change?

## Predict

Answer these before you run anything.

1. How long is the pulse for 10 kΩ and 0.1 µF?
2. What are the shortest and longest pulses for 2 kΩ to 40 kΩ?
3. What happens if a second trigger comes during the pulse?
