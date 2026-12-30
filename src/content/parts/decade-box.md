---
reviewed: false
---

## What it does

A decade resistance box is a resistor you set with dials. It is used to find the value that balances a bridge or gives the result you want.

## Key properties

Each dial selects 0 to 10 steps of one size, or 0 to 9 on some boxes, and the dials add up. Each step has a largest current, set by the power of its resistors:

$$
I_{max} = \sqrt{\frac{P}{R_{step}}}
$$

One [box](https://nonprod.docs.rs-online.com/d6ae/0900766b816e196f.pdf) of 5 W resistors allows 700 mA on the 10 Ω dial, but only 70 mA on the 1 kΩ dial and 22 mA on the 10 kΩ dial. Its accuracy is 5%. Boxes made for measurement are more accurate and usually allow less current.

## How to identify and read it

A row of dials marked × 1 Ω, × 10 Ω, × 100 Ω and so on. Multiply each dial's number by its step and add. With 2 on × 100, 3 on × 10 and 5 on × 1, the box is set to 235 Ω.

## How to connect and test it

- Set it **before** you switch on, on the high side if you are not sure.
- Connect it by its two resistance terminals. A third one, if present, usually joins the case, for screening.
- Check a few settings with an ohmmeter, out of the circuit. At zero, a little resistance is left.

## Safety and common mistakes

- Never turn every dial to zero across a supply: that is a short circuit.
- Passing from 9 on one dial to 1 on the next, turn the higher dial up first, so that the resistance does not drop.
- The dial that carries the largest step in use sets the current limit of the whole box.
