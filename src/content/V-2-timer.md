---
reviewed: false
---

## Aim

To time a single pulse, and to make a slow square wave, with the 555 timer.

## Before you start

You should know how a capacitor charges through a resistor, and what a flip-flop does.

Work out the pulse for 11 MΩ and 0.1 µF, and the frequency and duty cycle for 11 MΩ, 5.6 MΩ and 0.1 µF.

## Theory

Inside a 555, three equal 5 kΩ resistors divide the supply into thirds. One comparator watches the **trigger** pin and sets a flip-flop when it falls below a third of the supply. The other watches the **threshold** pin and resets the flip-flop when it rises above two thirds. While the flip-flop is reset, the output is low and the **discharge** pin is joined to ground.

A low **reset** pin holds the output low, so it is wired to the supply when it is not used. The **control** pin is the two-thirds point, and stays open here.

### One-shot (monostable)

The capacitor is held empty until a short low pulse at the trigger sets the flip-flop. The output goes high and the capacitor charges through $R_D$. When it reaches two thirds of the supply the flip-flop is reset, the output falls and the capacitor is emptied:

$$
t = R_D C \ln 3 \approx 1.1 R_D C
$$

The trigger must be high again before the pulse is due to end.

### Astable

With the trigger and threshold joined to the capacitor, the circuit triggers itself. The capacitor charges through $R_D + R$ and discharges through $R$ alone, between a third and two thirds of the supply:

$$
t_1 = 0.693 (R_D + R) C \qquad t_0 = 0.693 R C \qquad f = \frac{1.44}{(R_D + 2R) C}
$$

The supply voltage does not appear in any of these. The output is high for this part of each period:

$$
D = \frac{R_D + R}{R_D + 2R}
$$

The printed manual has 0.636 where these have 0.693, which does not agree with its own 1.44. Its duty cycle, $R / (R_D + 2R)$, is the part of the period for which the output is **low**.

### What a real 555 cannot do

The manual also asks for a one-shot with 100 Ω and 470 pF, and an astable with 100 Ω, 470 Ω and 470 pF. The formulas give 52 ns and 2.9 MHz. A real 555 is far too slow: its [datasheet](https://www.ti.com/lit/ds/symlink/ne555.pdf) covers times from 10 µs up and frequencies up to 100 kHz, and says that the time its comparator takes to recover limits the shortest pulse to 10 µs. The formulas leave out these delays, and so does the model here. It would give 52 ns, which no 555 does, so these two cases are not offered.

## Circuit

In order: the one-shot and the astable. The manual's LED is left out, and its 270 Ω resistor goes from the output straight to the supply.

## Apparatus

| Part | In the manual | On this bench |
|---|---|---|
| Timer | 555 | a simplified 555 with no delays of its own |
| RD | decade resistance, 11 MΩ | 11 MΩ |
| R | 5.6 MΩ | the same |
| C1 | 0.1 µF | the same |
| Output load | 270 Ω and an LED | 270 Ω |
| Trigger | function generator, duty cycle as large as possible | 0 to 5 V, 0.4 Hz, 95% high |
| Supply | 5 V | 5 V |

## Procedure

1. **One-shot.** Open **Experiment**, build the circuit, check it and run it. Leave pin 5 open. Measure how long the output stays high.
2. Look at the capacitor's voltage together with the output. At what voltage does the pulse end?
3. Halve RD and measure again.
4. **Astable.** Measure the frequency, and the times for which the output is high and low. Work out the duty cycle.
5. Read the highest and the lowest voltage of the capacitor.
6. Set the supply to 9 V and measure the frequency again.

## Predict

Answer these before you run anything.

1. How long is the pulse for 11 MΩ and 0.1 µF?
2. What happens to the one-shot if the trigger stays low for longer than that?
3. Can the astable's output be high for less than half of each period?
4. Will the frequency change with the supply voltage?
