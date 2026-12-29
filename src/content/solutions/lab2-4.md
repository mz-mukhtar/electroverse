---
reviewed: false
---

## Given

A BC107 with a current gain of 260, base currents of 0 to 90 µA and VCE of 1, 5 and 10 V.

## Method

In the active region the collector current is the gain times the base current, rising slightly with VCE. The base-emitter junction behaves as a diode.

## Steps

1. $I_C \approx \beta I_B$: 30 µA gives about 7.8 mA, 60 µA 15.7 mA and 90 µA 23.5 mA at 1 V.
2. The current grows with VCE by about $1 + V_{CE}/80$ (the Early effect): 8.2 mA and 8.7 mA at 5 and 10 V for 30 µA.
3. Saturation sets in below about 0.2 V.
4. At 90 µA keep VCE under 12 V: $26 \text{ mA} \times 12 \text{ V} = 0.31$ W, at the 300 mW limit.
5. At VCE = 0 the base-collector junction conducts too, so VBE is lower for the same base current.

The characteristic values are reference values for a typical BC107 model. Real transistors of one type differ widely in gain.

## Compared with the simulator

The bench uses the same transistor model as the reference values.
