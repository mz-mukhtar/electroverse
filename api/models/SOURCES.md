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

## Gate

| Name in the app | File | Source |
|---|---|---|
| SN7400 | `gates.lib` | Written for this project from the typical levels of TTL. Simplified. |

The SN7400 is one of the chip's four NAND gates, with its 5 V supply inside. It switches at exactly
1.4 V, gives 3.4 V or 0.2 V about 10 ns later and draws no input current. A real TTL input held low
sends out up to 1.6 mA, and a real high level falls under load; neither is in the model.

## One-shot

| Name in the app | File | Source |
|---|---|---|
| SN74121 | `oneshot.lib` | Written for this project from TI's datasheet, SDLS042A. Simplified. |

The SN74121 has the chip's trigger logic, held by ngspice's own edge-triggered flip-flop,
the 2 kΩ internal resistor, and outputs of 3.4 V or 0.2 V. It times by moving the voltages of the
real timing capacitor and resistor, which gives the datasheet's Cext RT ln 2. It leaves out the
hysteresis of input B, the input and supply currents, and the limit on the duty cycle.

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
