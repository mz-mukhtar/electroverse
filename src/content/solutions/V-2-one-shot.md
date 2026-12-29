---
reviewed: false
---

## Given

$R_D$ = 10 kΩ and a supply of 5 V. The drawing gives no value for $C_1$. It is 0.1 µF in another circuit on the same board, so that value is used.

## Method

Use the datasheet's formula, $t = R_D C_1 \ln 2$. It follows from how far pin 11 has to climb.

## Steps

1. At rest pin 11 is at 0.7 V and pin 10 is at $5 - 0.7 = 4.3$ V.
2. The trigger takes pin 10 to 0 V, a fall of 4.3 V, so pin 11 falls to $0.7 - 4.3 = -3.6$ V.
3. Pin 11 now charges towards 5 V, starting $5 + 3.6 = 8.6$ V below it. The pulse ends at 0.7 V, which is 4.3 V below it.
4. The distance has halved, which takes $R_D C_1 \ln 2$, whatever the supply voltage.
5. For 10 kΩ: $t = 10^4 \times 10^{-7} \times 0.693 = 0.693$ ms.
6. Shortest, at 2 kΩ: 0.139 ms. Longest, at 40 kΩ: 2.77 ms.
7. The input's duty cycle does not appear in the formula, so the pulse stays the same. A trigger during the pulse is ignored.

## Compared with the simulator

The model works in the way described in the steps, so it agrees with the formula. The recording has a point every 5 µs, which is why the simulated 0.693 ms reads as 0.695 ms. A real 74121 is less exact: with 10 kΩ and 1 µF, the datasheet allows 6 ms to 8 ms where the formula gives 7 ms.
