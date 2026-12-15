# Highest-Scoring Play Recommendation

## Goal

Given a Scrabble board and the player's current rack, produce legal play recommendations and identify the highest-scoring play according to explicit, testable rules.

The first release optimizes immediate score. It does not attempt long-term strategy, rack leave quality, opponent modeling, or OCR accuracy.

## Product outcome

The user can provide a board state and rack, choose how many rack tiles a play should use, and see the best available play for that option. A play may be longer than the number of newly placed tiles when it connects to existing board tiles.

## Current state

- `server/lib/movegen.ts` generates legal horizontal and vertical placements.
- `server/lib/score.ts` calculates letter values, premiums, cross-word scores, and bingo bonuses.
- `server/lib/analyze.ts` validates the board, generates suggestions, and ranks them.
- `server/routes/analyze.ts` exposes `POST /api/analyze` for structured board/rack input.
- `client/pages/Analyzer*.tsx` provides the analyzer flow and results UI.
- `server/gameplay-references/single-turn/` contains board/rack positions for regression and seed scenarios.
- The analyzer now runs inside the shared application shell.
- OCR/image recognition is an input adapter and is documented separately; it is not part of the scoring rules.

## Proposed internal boundaries

1. Move generation: enumerate legal plays and record which rack tiles are used.
2. Scoring: calculate the exact immediate score for each legal play.
3. Recommendation policy: filter and rank plays according to requested tile-usage and tie-break rules.
4. Presentation: render the selected play, alternatives, and score breakdown.
5. Fixture validation: compare expected and actual recommendations using deterministic test cases.

## Initial recommendation contract

Return one best recommendation per requested rack-tile count, plus the overall recommendation:

```text
bestOverall
bestByRackTilesUsed: {
  3: Move | null
  4: Move | null
  5: Move | null
  6: Move | null
  7: Move | null
}
```

The exact supported range and response shape should be finalized before implementation.

## Initial ranking questions

- Is the primary objective raw immediate score?
- Is a bingo bonus sufficient to rank a seven-tile play, or should bingo receive explicit priority?
- Should the default return one overall winner or a winner for every tile-usage category?
- How should ties be resolved deterministically?
- Should blank tiles be grouped by tile count normally while contributing zero points?
- Should the UI expose only legal categories, or also show empty categories?

## Explicitly out of scope for the first version

- OCR and image recognition quality.
- Long-term equity or rack-leave strategy.
- Multiplayer and game-history workflows.
- Automatic persistence of analyzed positions.

## Success criteria

- Every returned recommendation is legal for the supplied board and rack.
- Scores match independent fixture expectations, including premiums, cross-words, blanks, and bingos.
- The result is deterministic for the same board, rack, dictionary, and options.
- Fixture positions can be loaded and visually inspected through the Analyzer.
- Ranking behavior is covered by regression tests before optimization work begins.
