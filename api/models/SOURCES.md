# SPICE models

Every model here was written for this project from published datasheet figures. No
manufacturer or third-party model file was downloaded or copied, so no outside model licence
applies. The files are part of this repository and share its terms. All are **approximate**.

Datasheets were read on 2026-12-29.

| Model | File | Datasheet | Taken from it | Assumed |
|---|---|---|---|---|
| 1N4001 | `diodes.lib` | [Vishay 88503](https://www.vishay.com/docs/88503/1n4001.pdf) | forward curve (fig. 4), 50 V rating, 5 µA maximum reverse current, junction capacitance (fig. 6) | breakdown at exactly 50 V |
| ZENER6V2 | `diodes.lib` | [Vishay BZX55](https://www.vishay.com/docs/85604/bzx55.pdf) (BZX55C6V2) | 6.2 V, dynamic resistance limits | 6.2 V at 1 mA (the Lab II rating), capacitance |
| BC107 | `transistors.lib` | [Central BC107](https://my.centralsemi.com/datasheets/BC107.PDF) | gain range, VBE, saturation voltage, fT, Cob | BF=290 (Lab III manual), Early voltage, CJE, resistances |
| BD237 | `transistors.lib` | [onsemi BD237](https://www.onsemi.com/pdf/datasheet/bd237-d.pdf) | minimum gain (40 at 0.15 A), saturation voltage, fT | BF=100, IS, Early voltage, capacitances, resistances |
| BD234 | `transistors.lib` | the same onsemi sheet | as BD237 | as BD237 |
| LM741 | `opamps.lib` | [TI LM741](https://www.ti.com/lit/ds/symlink/lm741.pdf) | gain, input resistance and bias current, bandwidth, slew rate, supply current, output swing | 75 Ω output resistance |

The LM741 model leaves out offset voltage, current limiting, common-mode limits and noise.
Its output current does not come from the supply pins.

Licences of the datasheets themselves belong to their publishers; none are stored here.
