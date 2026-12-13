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

