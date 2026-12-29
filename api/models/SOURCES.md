# SPICE models

**These are generic models, not the parts in the lab.** A real 1N4001, zener or transistor,
and especially one from another maker or batch, will read differently.

## Diodes and transistors

Supplied by the project owner on 2026-12-29 as the models behind the hand calculations, and
used unchanged. Where their parameters originally came from is not recorded, and no licence
for them has been established.

| Name in the app | Model | File | Note |
|---|---|---|---|
| 1N4001 | `D4001` | `diodes.lib` | |
| ZENER6V2 | `DZ` | `diodes.lib` | 6.2 V zener |
| BC107 | `QN` | `transistors.lib` | BF=260 |
| BC107-160, BC107-300, BC107-450 | `QN160`, `QN300`, `QN450` | `transistors.lib` | `QN` with only BF changed, for sections of the calculations that use another gain |
| BD237 | `Q2` | `transistors.lib` | |
| BD234 | `Q3` | `transistors.lib` | PNP |

## Timer

| Name in the app | File | Source |
|---|---|---|
| NE555 | `timers.lib` | Written for this project from the function of the chip. Simplified. |

The NE555 has the 5 kΩ divider, two ideal comparators, a latch, a 10 Ω discharge switch and an
output that reaches 1.4 V below the supply, or 0.1 V. It leaves out every delay of a real 555, the
bias currents of its inputs and its supply current, so it says nothing about how fast a 555 can go.
Its discharge switch is an ideal open circuit when off (10¹² Ω), because the course uses 11 MΩ.

## Op-amp

| Name in the app | File | Source |
|---|---|---|
| LM741 | `opamps.lib` | Written for this project from the [TI LM741 datasheet](https://www.ti.com/lit/ds/symlink/lm741.pdf) (read 2026-12-29). Approximate. |

The LM741 macromodel takes gain, input resistance and bias current, bandwidth, slew rate,
supply current and output swing from the datasheet, and assumes 75 Ω output resistance. It
leaves out offset voltage, current limiting, common-mode limits and noise, and its output
current does not come from the supply pins.
