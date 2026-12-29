---
reviewed: false
---

## Given

hie = 4.3 kΩ, hfe = 300, hre = 2.2 × 10⁻⁴, hoe = 3.6 × 10⁻⁶ S; RB = 38.2 kΩ, RC = 1.8 kΩ, RL = 3.9 kΩ, RS = 3.9 kΩ.

## Method

Use the hybrid equations of the manual for the amplifier, and the large-resistor approximation for measuring hie and hfe.

## Steps

1. $R_{ac} = 1.8 \parallel 3.9 = 1.23$ kΩ and

$$
A_v = \frac{-h_{fe} R_{ac}}{h_{ie} + (h_{ie} h_{oe} - h_{fe} h_{re}) R_{ac}} = -87.2
$$

2. $R_{in} \approx 3.80$ kΩ, $A_i = A_v R_{in} / R_L = -84.9$ and $R_o = 1.82$ kΩ.
3. From the source: $A_{vs} = A_v R_{in} / (R_S + R_{in}) = -43.0$. With no load the gain is about 130.
4. Operating point for β = 300: VB = 2.62 V, VE = 1.97 V, VC = 5.47 V, IC = 1.96 mA.
5. Measuring at 2 mA with RS = 390 kΩ and RC = 250 Ω: for 0.2 V out, $i_c = 0.8$ mA, $i_b = i_c / 260 = 3.1$ µA, so es = 1.21 V and ei = 10.3 mV.
6. The base resistance for 2 mA is $(4 - 0.65)/7.7 \text{ µA} = 435$ kΩ, so Rv must be about 353 kΩ: more than the 200 kΩ box.

## Compared with the simulator

The output resistance is a few percent lower in the simulator. The hand value takes the manual's hoe, which is very small. The transistor model's output resistance, about 80 V divided by the collector current or 40 kΩ, sits in parallel with RC and gives about 1.72 kΩ.
