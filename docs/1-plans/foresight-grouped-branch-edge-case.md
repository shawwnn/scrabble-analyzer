# Foresight grouped-branch edge case

Status: research note only. This captures the desired result shape and does
not change the current Offensive or Defensive analysis implementation.

## Position captured from the manual-board example

The source position supplied for this observation is the board/rack below.
The selected current play shown in the screenshots is `IXIA`, scored at 31,
with `GPD` left on the rack. The current result repeats `IXIA` because each
draw variation is rendered as a separate top-level scenario.

```json
{
  "rack": "XIGIPDA",
  "selectedPlay": "IXIA",
  "selectedPlayScore": 31,
  "leaveAfterSelectedPlay": "GPD",
  "projectedPlacement": "B1:B4 vertical",
  "sourceBoard": {
    "A4": "J",
    "A5": "O",
    "A6": "U",
    "A7": "L",
    "A8": "E",
    "B8": "D",
    "H8": "R",
    "A9": "S",
    "B9": "O",
    "C9": "M",
    "H9": "E",
    "I9": "F",
    "B10": "F",
    "C10": "E",
    "H10": "N",
    "I10": "O",
    "C11": "A",
    "H11": "E",
    "I11": "E",
    "A12": "L",
    "B12": "I",
    "C12": "T",
    "D12": "E",
    "E12": "R",
    "F12": "A",
    "G12": "R",
    "H12": "Y",
    "C13": "Y"
  }
}
```

The placement coordinates above are a working interpretation of the shown
move. The implementation must use the actual analyzed placement coordinates,
not infer them from the word alone.

## Offensive edge case: one current play, many future branches

`IXIA` should be one top-level current-play group. Its favorable draws and
next-turn plays belong inside that group:

```text
1. IXIA · B1:B4 vertical · 31 points · leave GPD
   ├─ Draw E  → legal next play(s) → bag probability → future score/value
   ├─ Draw U  → legal next play(s) → bag probability → future score/value
   ├─ Draw A  → legal next play(s) → bag probability → future score/value
   └─ Other favorable draws, ranked the same way
2. Another unique current play
   └─ Its own favorable branches
```

Required behavior:

- Search up to five unique current-play candidates, not five raw scenarios.
- Group by current word plus exact placement and direction.
- Keep different placements of the same word separate because they create
  different anchors, premium access, and future plays.
- Rank branches using the live remaining bag. A draw requiring one tile uses
  that tile's remaining count divided by the available bag count.
- A multi-tile requirement uses the appropriate without-replacement draw
  probability rather than treating each tile as an independent event.
- Show both probability and future value. Probability alone must not hide a
  rare but exceptionally valuable bingo or premium-square route.
- Do not render identical current-play groups as `Alternative 1`,
  `Alternative 2`, and so on merely because their draw sets differ.

The desired explanation is therefore:

> Current play → leave → favorable draw → connected next-turn play →
> probability and future value.

## Defensive edge case: one current play, many enemy threats

The same grouping rule applies to Defensive Foresight, but the nested items
are threats rather than favorable personal branches. `IXIA` must appear once,
with multiple independently explainable exposure reasons inside it.

The captured concern is:

1. The projected `I` at `B1` may leave the `A1` triple-word square accessible
   to an enemy reply.
2. The projected position may also expose the `D4` double-letter route.
3. If high-impact tiles such as `H`, `V`, or `Z` remain available, the enemy
   may be able to exploit the `I` anchor at `B1` or another newly opened lane.
4. The resulting enemy score could be much larger than the current 31-point
   score: approximately 50, 60, 80, or even 100 points in a worst-case legal
   reply.
5. A different current play may score less immediately but close one or more
   of these premium or high-value routes.

The defensive result should therefore look like this:

```text
1. IXIA · B1:B4 vertical · 31 points · leave GPD  [exposure: high]
   ├─ A1 triple-word access
   │  ├─ Anchor/hook: B1 = I
   │  ├─ Legal enemy replies found: dictionary search result
   │  ├─ Remaining-tile evidence: required tiles and bag counts
   │  └─ Threat score range and probability/coverage label
   ├─ D4 double-letter access
   │  ├─ Newly available lane or cross-word
   │  ├─ Legal enemy replies found
   │  └─ Threat score range and probability/coverage label
   └─ High-value tile route
      ├─ Candidate tiles: H, V, Z, and any other discovered premium tile
      ├─ Enemy words using the B1 I anchor
      └─ Threat score range and probability/coverage label
2. Another unique current play
   └─ Its own grouped threat branches and blocked-route evidence
```

Defensive ranking must consider more than the current score:

| Ranking factor | Meaning |
| --- | --- |
| Immediate legal threat | The enemy has a verified reply on the projected board. |
| Premium access | The reply reaches a triple-word, double-word, or double-letter square. |
| Tile availability | The live bag contains the required tile(s), with counts shown. |
| Threat multiplicity | Several independent enemy routes exist after the same play. |
| Threat magnitude | The best verified reply score or bounded score range. |
| Coverage | Exact, dictionary-only, structural, or unavailable evidence. |
| Blocking value | How many threats another current play removes or reduces. |

The top-level defensive candidates should be up to five unique current plays.
Each candidate may contain several collapsed threat groups. A single `IXIA`
group must not hide the fact that A1, D4, and high-value-tile routes are
different reasons for rejecting or downgrading that play.

## Probability and uncertainty boundary

The live tile bag can quantify whether `H`, `V`, `Z`, or another required tile
is still available. It cannot prove that the opponent holds that tile when the
opponent rack is hidden. Therefore:

- known bag counts produce tile-availability probability;
- a known opponent rack can produce exact reply probability and score;
- a hidden opponent rack produces legal-reply coverage and structural risk,
  not a falsely precise opponent-draw probability;
- missing bag data must produce `unavailable`, never `0.0%` by default.

## UI implication

The result surface should use two nested levels:

1. Current-play accordion: word, placement, score, leave, and overall label.
2. Branch accordions: favorable future plays for Offensive or enemy threats
   for Defensive, each with its own reason, coordinates, tile evidence,
   probability/coverage, and score range.

This preserves a compact result list while making the explanation auditable.
It also makes the difference clear: Offensive asks what the player can create
next; Defensive asks what the opponent can exploit next.

