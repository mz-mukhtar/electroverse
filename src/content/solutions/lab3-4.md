---
reviewed: false
---

## Given

An LM741 on ±12 V, taken to saturate at ±10.5 V, with the resistor cases of the manual, and R1 = 500 Ω, Rf = 100 kΩ, C = 10 nF for the integrator.

## Method

With negative feedback the inverting input follows the other one, and no current enters it.

## Steps

1. Inverting: $v_o = -(R_f/R_1) v_1$: gains −2, −1 and −0.5. Case a is linear only for v1 within ±5.25 V.
2. Summer: $v_o = -(A_1 v_1 + A_2 v_2)$: +4.3 V and +1.0 V at gain 1, twice that at gain 2.
3. For $v_o = -(3 v_1 + 4 v_2)$: Rf = 100 kΩ with 33.3 kΩ and 25 kΩ.
4. Non-inverting: $1 + R_f/R_1$: gains 3, 2 and 1.5.
5. Integrator: a 1 V peak-to-peak square wave at 5 kHz gives a triangle of $\dfrac{0.5 \text{ V} \times 100 \text{ µs}}{R_1 C} = 10$ V peak to peak, and 1 V at 50 kHz. A 10 V sine at 5 kHz would need 63.7 V, so it clips.
6. Open loop, from the measuring circuit's readings: about 80 dB at 100 Hz, falling 20 dB per decade.

## Compared with the simulator

Two differences come from the op-amp model. It saturates a little higher than the 10.5 V assumed. At 50 kHz a 741 is not ideal: its limited bandwidth changes the triangle's size.
