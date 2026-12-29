---
reviewed: false
---

## Given

Two two-way switches, one intermediate switch, two lamps in parallel.

## Method

The intermediate switch either passes the two travellers straight through or crosses them. Each flip of any switch changes whether the path is complete.

## Steps

1. Live to SW1's common, its travellers to one side of SW2, SW2's other side to SW3's travellers, SW3's common to the lamps, neutral to the lamps.
2. With the travellers joined as the bench's solution joins them, the lamps are on when an even number of switches is down.

## Answers

| SW1 | SW2 | SW3 | Lamps |
|---|---|---|---|
| up | up | up | on |
| up | up | down | off |
| up | down | up | off |
| up | down | down | on |
| down | up | up | off |
| down | up | down | on |
| down | down | up | on |
| down | down | down | off |

Swapping one pair of travellers turns the whole table over, and is just as correct.
