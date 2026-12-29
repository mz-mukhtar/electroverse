---
reviewed: false
---

## Given

One-shot: RD = 11 MΩ, C1 = 0.1 µF. Astable: RD = 11 MΩ, R = 5.6 MΩ, C1 = 0.1 µF. The supply is 5 V.

## Method

A capacitor charging towards $V_{CC}$ reaches the 555's two switching voltages, a third and two thirds of $V_{CC}$, after times that depend only on R and C.

## Steps

1. One-shot. From empty, the capacitor reaches two thirds of the supply when $1 - e^{-t/RC} = 2/3$, so $t = RC \ln 3$. With $RC = 11 \text{ M}\Omega \times 0.1 \text{ µF} = 1.1$ s, $t = 1.1 \times 1.1 = 1.21$ s.
2. The pulse ends at $2/3 \times 5 = 3.33$ V. Halving RD halves it, to 0.60 s.
3. Astable. Between a third and two thirds the distance to $V_{CC}$ halves, which takes $RC \ln 2$. High: $t_1 = 0.693 \times 16.6 \text{ M}\Omega \times 0.1 \text{ µF} = 1.15$ s.
4. Low: the discharge halves the voltage through R alone, $t_0 = 0.693 \times 5.6 \text{ M}\Omega \times 0.1 \text{ µF} = 0.388$ s.
5. $f = 1.44 / (22.2 \text{ M}\Omega \times 0.1 \text{ µF}) = 0.649$ Hz, a period of 1.54 s.
6. Duty cycle: $16.6 / 22.2 = 0.75$. It is always above one half, because the capacitor charges through both resistors and discharges through one.
7. The capacitor moves between 1.67 V and 3.33 V. At 9 V both limits rise, but the frequency stays.
8. The manual's other cases give $1.1 \times 100 \times 470 \text{ pF} = 52$ ns and $1.44 / (1040 \times 470 \text{ pF}) = 2.9$ MHz. A real 555 does not reach either.

## Compared with the simulator

The model has no delays, so it stays close to the formulas. The 1.1 in the one-shot's formula is $\ln 3 = 1.0986$ rounded up, so the simulated pulse is a little shorter. A real 555 at 11 MΩ would differ more, because the small currents into its pins are no longer small beside the charging current.
