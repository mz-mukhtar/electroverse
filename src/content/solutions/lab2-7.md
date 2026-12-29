---
reviewed: false
---

## Given

Cπ = 9 pF, Cμ = 4 pF, a 13 pF probe, hie = 4.3 kΩ, hfe = 300, RS = 3.9 kΩ, RC = 1.8 kΩ, RL = 27 kΩ, RE = 1 kΩ, CE = 220 µF, C = 27 pF.

## Method

Treat mid, low and high frequencies separately: mid-band with all capacitors ignored, the lower cut-off from CE, the upper from the Miller capacitance.

## Steps

1. $g_m = 0.078$ S, $r_\pi = 3.85$ kΩ and the mid-band gain

$$
A_{mid} = 58.6 \; (35.4 \text{ dB}), \text{ inverting}
$$

2. Lower cut-off from the emitter bypass: about 30 Hz.
3. Upper cut-off: $C_i = C_\pi + (1 + g_m R_{ac}) C_\mu$ is about 540 pF, giving 164 kHz (the manual's rounder working gives 152 kHz).
4. With 27 pF more from collector to base: 21.9 kHz (manual 20 kHz).
5. With $r_\pi \approx h_{ie}$, the capacitances give fT = 854 MHz, fβ = 2.85 MHz. The data sheet's fT of 170 MHz means Cπ near 67 pF, not 9 pF, and then the upper cut-off is 146 kHz.

The gain and phase values at each frequency are reference values from these capacitances.

## Compared with the simulator

Without C, the upper cut-off and the readings above 100 kHz differ. The transistor model's collector-base capacitance at the working voltage is lower than the manual's 4 pF, so the Miller capacitance is smaller and the response holds up to a higher frequency. With the 27 pF added, the added capacitor dominates and the two agree.
