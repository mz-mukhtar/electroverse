---
reviewed: false
---

## Aim

To find a DC generator's winding resistances, its open-circuit and load characteristics, and its external and regulation characteristics with each kind of excitation.

## Before you start

**A turning machine can kill, and a field circuit stores enough energy to burn.** Have the load off and the field supply at zero before the machine is started, never open a field circuit under current, and connect nothing while it is live.

You should know why a self-excited generator needs residual magnetism.

## Theory

The generator's EMF rises with its field current and speed, and bends over as the iron saturates. Coming down again it lies higher, because the iron keeps some magnetism, and at zero field it leaves the **residual** voltage.

On load the terminal voltage is

$$
V = E - I_a R_a - V_{brush}
$$

and **armature reaction** takes away part of the field as the armature current rises.

- **Separately excited:** the field has its own supply, and $I_a = I_L$.
- **Shunt:** the field is across the terminals, and $I_a = I_L + I_f$. The voltage builds up from the residual only if the field circuit's resistance is below the **critical** value, the slope of the magnetisation curve where it starts, and the field is the right way round.
- **Series:** the load current is the field current, so the voltage rises with load.
- **Compound:** both. In a cumulative machine the series winding helps the shunt one, in a differential machine it opposes it. In a long shunt the shunt field is across the terminals, in a short shunt across the armature.

## Circuit

The diagram redraws for each test and excitation.

## Apparatus

| In the manual | Here |
|---|---|
| DC generator | 1.7 kW compound machine, on the nameplate |
| Induction motor as prime mover | turns it at 1500 rpm |
| DC ammeters and voltmeters | the meters |
| Field rheostats and load resistors | the field and load controls |

## Procedure

1. **Resistances.** Measure the armature, shunt field and series field by voltmeter and ammeter, and correct them to 75 °C.
2. **Open circuit.** Separately excited, raise the field current until the voltage is 1.2 of rated, then lower it to zero, recording both ways.
3. **Load characteristic.** With a constant armature current, lower the field current and record the terminal voltage.
4. **External characteristics.** For each excitation, set the field with no load and record voltage against load current. Do not move the field afterwards.
5. **Regulation.** Keep the voltage constant by adjusting the field as the load rises, and record field current against load current.

A series generator's curve here is low, because it uses the compound machine's series winding of few turns.

## Predict

Answer these before you switch on.

1. Why must the field current be changed in one direction only during each branch of the open-circuit test?
2. Why does the magnetisation curve start above zero?
3. Why does a shunt generator sometimes fail to build up?
4. Describe self-excitation in a compound generator.
5. How do you find out whether the two fields of a compound generator aid or cancel each other?
