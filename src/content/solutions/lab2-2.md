---
reviewed: false
---

## Given

A 1N4001 fed through 100 Ω, and the oscillogram circuit with 4.7, 39, 180 and 1 Ω and a 6.2 V zener.

## Method

For the static curve, the supply must provide the diode's voltage and the resistor's drop. The diode's voltage comes from its characteristic, not from a formula simple enough to do by hand.

## Steps

1. For each current, $E = I_F \times 100 \text{ }\Omega + V_F$. At 1 mA, $0.1 + 0.57 = 0.67$ V; at 800 mA, $80 + 0.95 = 81$ V.
2. At 800 mA the resistor takes $0.8^2 \times 100 = 64$ W. Use a low-value power resistor on a real bench.
3. Reverse current from 2 to 10 V stays near the saturation current, about 14 nA.
4. In the oscillogram circuit, D1 passes positive half cycles through 4.7 Ω and D2 negative ones through 39 Ω.
5. As the zener is drawn, its forward current passes the 250 mA rating and breakdown barely appears. Turn it round.

The diode and zener figures are reference values for typical models; a real part differs by 10 to 30 %.

## Compared with the simulator

The bench uses the same models as the reference values.
