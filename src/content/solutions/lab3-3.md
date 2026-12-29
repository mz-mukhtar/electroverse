---
reviewed: false
---

## Given

VCC = 9 V, tail current 2 mA by design, RC = 2.2 kΩ, and the manual's hie = 7 kΩ and hfe = 300 at 1 mA.

## Method

For a differential signal the emitters stay still, so each side is a common-emitter stage. For a common signal the tail resistance opposes it.

## Steps

1. Bias: VB = 4.72 V, VC1 = VC2 = 6.64 V, emitters 4.08 V, tail current 2.16 mA.
2. Differential gain between collectors:

$$
A_d = \frac{h_{fe} R_C}{h_{ie}} = \frac{300 \times 2.2}{7} = 94.3
$$

3. From one collector, half: 47.1.
4. The manual takes the tail source as about 22 kΩ, giving CMRR = 952 (59.6 dB). With R5 in its emitter the source's resistance is far higher, and about 18 000 (85 dB) is expected.
5. With 40 mV peak to peak on one input: about 1.8 V at one collector.

## Compared with the simulator

The gain is a little lower in the simulator. At the circuit's actual current, the model's collector current, hie and gain differ from the manual's typical figures, and the transistor's own output resistance sits in parallel with RC. The common-mode gain is very small and set by the current source's output resistance, so CMRR is sensitive to the model, and a real pair's mismatch lowers it further.
