---
reviewed: false
---

## Aim

To find which terminals of a motor belong together and which are the starts of its windings, to measure the winding resistances, and to find the transformation ratio of a wound rotor motor.

## Before you start

**Three-phase voltage can kill.** Connect the supply last, have it at zero when you switch on, and never move a lead while it is live.

A motor's terminals are often unmarked. Write down how you would tell whether two wires belong to one winding.

## Theory

**Pairs.** A voltmeter in series with a supply deflects between two terminals only if they are joined by a winding.

**Starts and ends.** Mark one end of a winding A as its start. Join its other end to one end of a second winding B and apply a voltage to the two in series. If the joined end is B's start, their fluxes add towards the third winding C and a voltmeter on C deflects. If it is B's end, C sees nothing.

**Resistance** is measured with DC. Between two lines of a **delta** stator one winding is in parallel with the other two in series, so

$$
r_{phase} = \frac{3}{2} r_{lines}
$$

The manual prints this as "r = 3/2 r". It holds for delta only. Between two lines of a **star** winding there are two phases in series, so the phase value is half the reading.

The value at working temperature is

$$
r_{75} = r_t \times \frac{235 + 75}{235 + t}
$$

**Ratio.** With the rotor open and still, and rated voltage on the stator, the voltages between the slip rings give

$$
K = \frac{V_1}{V_{12}}
$$

averaged over the three pairs.

## Circuit

The diagram redraws for each test.

## Apparatus

| In the manual | Here |
|---|---|
| Induction motor to be tested | 2.2 kW slip ring motor |
| AC and DC voltmeters | the meters |
| DC ammeter | the meters of the resistance test |
| Resistors and supplies | the supply controls |

## Procedure

1. Read the nameplate: rated voltage and current, and the connection of stator and rotor.
2. **Pairs.** Try terminals two at a time until you know the three windings.
3. **Starts.** Join a terminal of one winding to a terminal of another and watch the third.
4. **Resistance.** Measure between two stator lines and between two slip rings. Find each phase value and correct it to 75 °C.
5. **Ratio.** With the rotor open, apply rated voltage and read the three ring voltages.

## Predict

Answer these before you switch on.

1. Why should the AC and DC resistances differ?
2. Why does the leakage reactance of an induction motor vary?
3. What kinds of insulation are used in induction motors?
4. How are induction motors cooled?
