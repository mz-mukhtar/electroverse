---
reviewed: false
---

## Given

Symbols −1 and +1, so Eb = 1, in Gaussian noise of variance N0/2.

## Method

An error is noise larger than the distance from the symbol to zero.

## Steps

1. The probability is

$$
P_b = \frac{1}{2} \operatorname{erfc} \sqrt{E_b / N_0}
$$

2. Turn decibels into a ratio first: 0 dB is 1, 4 dB is 2.51, 8 dB is 6.31, 10 dB is 10.
3. To see about 100 errors at 8 dB needs $100 / 1.9 \times 10^{-4}$, about 520 000 bits.
4. With 100 times as many bits, the interval is about 10 times narrower.

## Answers

| Eb/N0 | Theoretical bit error rate |
|---|---|
| 0 dB | 0.0786 |
| 4 dB | 0.0125 |
| 8 dB | 0.000191 |
| 10 dB | 0.0000039 |

These are theory. A run of the simulator scatters around them, more widely where there are few errors.
