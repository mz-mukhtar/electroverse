---
reviewed: false
---

## Given

10 V peak to peak at 200 Hz across 2.2 kΩ and 3.3 kΩ in series; V2 is across the 3.3 kΩ.

## Method

The divider sets the peak of V2. Each waveform has its own ratios of RMS and average to peak.

## Steps

1. Peak of V2: $5 \times 3.3 / 5.5 = 3$ V.
2. Sine: RMS $3/\sqrt2 = 2.12$ V, average 0 (rectified, $2 \times 3/\pi = 1.91$ V).
3. Triangle: RMS $3/\sqrt3 = 1.73$ V, rectified average 1.50 V.
4. Square: RMS and rectified average 3.00 V.
5. Full-wave rectified sine: RMS 2.12 V, average 1.91 V.
6. Currents are V2 / 3.3 kΩ: 0.643, 0.525, 0.909 and 0.643 mA RMS.
7. Preliminary questions: for $i = I_p \sin\omega t$ the mean power is $I_p^2 R / 2$ and the RMS $I_p/\sqrt2$. For $V_0 + V_p \sin\omega t$ the average is $V_0$ and the RMS $\sqrt{V_0^2 + V_p^2/2}$.

## Compared with the simulator

Ideal sources and resistors: the two agree to the digits shown.
