---
reviewed: false
---

## Aim

To compare the simulated bit error rate of binary phase shift keying (BPSK) with theory.

## Before you start

You should know what a Gaussian random variable is, its variance, and decibels.

Work out what $E_b/N_0$ = 0 dB and 10 dB are as plain ratios. No laboratory manual was supplied for this experiment; this page was written for the app.

## Theory

BPSK sends each bit as one of two opposite signals. Here a 1 is $+1$ and a 0 is $-1$, so the energy per bit is $E_b = 1$. The channel adds white Gaussian noise of spectral density $N_0$, which after the matched filter has variance

$$
\sigma^2 = \frac{N_0}{2}
$$

The receiver decides by the sign. An error happens when the noise exceeds the distance 1 to the boundary, so the bit error rate is

$$
P_b = Q\left( \sqrt{\frac{2 E_b}{N_0}} \right) = \frac{1}{2} \operatorname{erfc} \sqrt{\frac{E_b}{N_0}}
$$

In decibels, $(E_b/N_0)_{dB} = 10 \log_{10} (E_b/N_0)$.

A simulation counts $k$ errors in $n$ bits and estimates $P_b$ by $k/n$. The 95 % interval (Wilson's) shows how far that estimate can be trusted. With few errors it is wide.

## Circuit

There is no circuit: the signal is computed in your browser in TypeScript, not by ngspice. The same seed gives the same result.

## Apparatus

| Setting | Meaning |
|---|---|
| Bits per point | how many bits are sent at each $E_b/N_0$ |
| From, to, step | the range of $E_b/N_0$ in dB |
| Random seed | repeats a run exactly |

## Procedure

1. Open **Experiment**, keep the settings and run.
2. Compare the simulated points and their intervals with the theory curve.
3. Look at the constellation at a low and a high $E_b/N_0$.
4. Change the number of bits and see how the intervals change.
5. Change only the seed and run again.

## Predict

Answer these before you run anything.

1. Does the error rate approach 0.5 or 1 as the noise grows without limit?
2. About how many bits would you need to see 100 errors at 8 dB?
3. By what factor does the width of the interval change with 100 times as many bits?
