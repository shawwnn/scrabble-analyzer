# Board-Aware Analysis and Dictionary Override

**Status:** Implemented
**Last updated:** 2026-11-29
**Primary workflow:** Manual Analyzer
**Related case study:** [Board-aware Scrabble analysis for a live physical board](case-studies/board-aware-scrabble-analysis.md)

## Purpose

The analyzer must evaluate the complete board position, not just the letters currently on the rack. Existing board tiles are fixed letters that can be used as hooks, anchors, extensions, and cross-word participants. They are not rack tiles, must not be overwritten, and must not be charged against the rack.

The analyzer also needs a controlled escape hatch for a board captured with a dictionary that is newer, older, regional, or otherwise different from the dictionaries bundled with the application. A mismatch should be visible and deliberate: the user can approve a best-effort analysis, but the result must clearly state that dictionary-specific words may be missing.

## User problem

Consider a board containing `IRONE` and a rack containing `VIBCIDF`.

The engine must be able to consider plays such as:

```text
VIBCIDF + I
VIBCIDF + R
VIBCIDF + O
VIBCIDF + N
VIBCIDF + E
```

This does not mean adding every board letter to the rack. It means generating legal placements that cross, extend, or use those letters already present on the board.

For example, `VIRID` can use the existing `R` as a fixed vertical hook. The move uses four rack tiles and scores 9 points in the covered test position. The existing `R` remains on the board and is represented as a board hook, not as a newly placed tile.

The same board-aware behavior is required by the live gameplay scorer. In the `BIFID`-over-`IRONE` position, the move is 25 points, not merely the points of the newly placed tiles. The total is the main word plus all newly formed perpendicular words:

```text
BIFID = 13
BO    = 4
IN    = 3
FE    = 5
Total = 25
```

Premium squares apply only to tiles placed during the current move. Existing tiles contribute their face value but do not reactivate a premium square.

## Terminology

| Term | Meaning in this implementation |
| --- | --- |
| Board-aware move generation | Generating moves against the full occupied grid, including fixed letters already on the board. |
| Hook | An existing board tile used in the analyzer's main word. |
| Anchor | An existing board tile or adjacent occupied square that makes a placement connect to the board. |
| Cross-check | The dictionary-constrained set of letters allowed in an empty square because of the perpendicular word it would form. |
| `tiles` | Tiles placed from the rack for this move. Existing board tiles are excluded. |
| `hooks` | Existing board tiles used by the main word. |
| `boardTilesUsed` | All existing board tiles used by the main word or by a perpendicular cross-word created by the move. |
| Dictionary override | Explicitly allowing analysis to continue when existing board words are absent from the selected dictionary. |

## Engine behavior

The move generator in `server/lib/movegen.ts` follows this sequence:

1. Build a 15×15 grid from the supplied board coordinates.
2. Reject structural input problems, such as conflicting tiles or invalid coordinates.
3. Inspect every occupied horizontal and vertical run against the selected dictionary.
4. Compute cross-check masks for empty squares. A candidate letter is allowed only when its perpendicular word is legal, unless the square has no perpendicular word yet.
5. Search both directions through the dictionary trie. When the search reaches an occupied square, it consumes the fixed board letter without placing a rack tile.
6. Require a connection to the existing board when the board is non-empty. On an empty board, require the first move to cover the center square.
7. Score the main word and every perpendicular word formed by the placement.
8. Record the move's rack tiles, hooks, all board tiles used, crosswords, score, and remaining rack.

The generator never writes a new tile into an occupied square. The existing board tile is read as part of the word and remains outside `Move.tiles` and `rackTilesUsed`.

### Move metadata contract

The shared `Move` type in `shared/api.ts` carries both the placement and its relationship to the board:

```ts
type Move = {
  word: string;
  row: number;
  col: number;
  direction: "horizontal" | "vertical";
  tiles: PlacedTile[];          // rack tiles placed by this move
  rackTilesUsed: number;
  hooks: MoveHook[];            // existing tiles in the main word
  boardTilesUsed: MoveHook[];   // all existing tiles used by this move
  crosswords: string[];
  score: number;
};
```

Rows and columns in the API are zero-based. Human-readable fixtures use Scrabble coordinates such as `A1` through `O15`; `client/lib/analyzer-fixture.ts` converts those coordinates into the internal row/column representation.

### Suggestion coverage

The default analyzer keeps the best score-ranked suggestions for each word length. On an occupied board it also preserves legal moves that use an existing board tile as a hook or cross-word anchor, even when those moves fall below the normal per-length display limit. This prevents a valid move such as `VIRID` from being generated but hidden from the result list.

This is a coverage rule, not a claim that every hook move is strategically best. The recommendation remains selected by the engine's normal move comparison; the additional moves make board-aware alternatives inspectable.

## Dictionary mismatch override

### Default behavior

`POST /api/analyze` accepts an optional `allowInvalidBoardWords` flag. It defaults to `false`.

When the existing board contains a horizontal or vertical word that is not in the selected dictionary, analysis stops and returns the issues. This protects the normal path from silently analyzing an invalid or incorrectly captured board.

### Explicit continuation

In Manual Analyzer, the user sees:

1. The board-word mismatch message.
2. The exact words that are missing from the selected word list.
3. A warning that valid dictionary-specific words may be absent from the results.
4. **Analyze anyway** and **Cancel** actions.

Choosing **Analyze anyway** resubmits the same board and rack with:

```json
{
  "allowInvalidBoardWords": true
}
```

The engine then continues move generation and returns the mismatch text as `warnings` on each affected dictionary comparison. Results display those warnings in an amber status panel so the analysis is not mistaken for a complete dictionary-equivalent search.

### What the override does and does not bypass

The override bypasses only validation of words that already exist on the supplied board. It does not:

- repair or reinterpret board coordinates;
- allow a newly placed main word that is absent from the dictionary;
- allow an invalid newly formed perpendicular word;
- allow a placement that fails to connect to the board;
- allow conflicting tiles or other structural input errors.

This separation keeps the feature useful for real-world dictionary drift without turning the move generator into an unchecked word finder.

## Reviewed fixtures

The Fixture Lab is the source of reviewed board scenarios. A fixture stores board coordinates, letters, rack contents, optional recorded suggestions, and a `reviewed` flag in `server/gameplay-references/single-turn/*-board.json`.

### New fixture default

Every newly uploaded, captured, or manually edited fixture must start with `"reviewed": false`. If new evidence changes an existing fixture, reset its review flag to `false` as part of that edit, even if the previous version was reviewed. Do not copy `"reviewed": true` into new fixture JSON. The flag may become `true` only after a deliberate Fixture Lab verification using **Save & mark reviewed**.

Minimal fixture metadata should therefore look like:

```json
{
  "rack": ["?", "F", "L", "I", "N", "D", "S"],
  "reviewed": false
}
```

The intended workflow is:

1. Open Fixture Lab.
2. Load or select the fixture.
3. Correct the board coordinates and rack if needed.
4. Choose **Save & mark reviewed**.
5. Open Manual Analyzer and choose the fixture from **Load fixture**.

Manual Analyzer lists both reviewed and unreviewed fixtures, but it will not load an unreviewed fixture into the analysis board. Instead, it directs the user back to Fixture Lab for approval. This prevents an unverified capture from being mistaken for a trusted test position.

The shared JSON loader is available in Manual Analyzer and Fixture Lab. In Fixture Lab, paste and preview a board/rack position, choose **Load JSON**, inspect it in the existing board editor, and then use **Save & mark reviewed** to persist the reviewed fixture. In Manual Analyzer, the same loader changes the current analysis board without changing fixture data.

## Scoring behavior

The live gameplay scorer and the analyzer use the same board-aware principles:

- score the complete main word;
- score every perpendicular word created by newly placed tiles;
- apply a premium only when the current move places a tile on that square;
- count a blank/wildcard as zero points even when it represents a high-value letter;
- add the 50-point bingo bonus when seven unique rack tiles are placed.

This matters because a rack-only score can undercount a legal placement. It can also miss the value of crosswords created when a word is placed through existing board letters.

## Verification

The implementation is covered by focused tests and production checks:

- `server/lib/moves.test.ts`
  - uses existing `IRONE` letters as fixed hooks;
  - never overwrites board tiles;
  - finds `VIRID` through the existing `R` hook;
  - retains hook moves in the default suggestions;
  - returns a warning when continuation is explicitly allowed for a missing board word.
- `server/tests/rules.test.ts`
  - validates the `BIFID`-over-`IRONE` position as 25 points and includes `BO`, `IN`, and `FE`.
- `client/lib/game-data.spec.ts`
  - verifies the same board-aware 25-point score in the client scorer.
- `pnpm typecheck`
- `pnpm build`

## Tradeoffs and limitations

### Benefits

- Existing board letters participate in move generation without corrupting rack accounting.
- Hook moves remain visible instead of being hidden by a score-only display cutoff.
- Dictionary drift is explicit, reversible, and user-approved.
- Fixture review creates a repeatable path from captured position to trusted regression case.

### Costs

- Preserving hook coverage can increase the number of displayed suggestions beyond the nominal per-length limit.
- Continuing past a dictionary mismatch may omit valid words from the results; it cannot produce a complete comparison across dictionaries that do not share the same vocabulary.
- Fixture review is intentionally manual because the application cannot infer whether a captured coordinate or letter is correct.
- The override is an analysis aid, not a dictionary synchronization mechanism. The durable fix for repeated mismatches is to update or align the word-list assets.

## Maintenance guidance

When changing board-aware behavior, update all three layers together:

1. Engine generation and scoring in `server/lib/`.
2. Shared request/result types in `shared/api.ts`.
3. Manual and Results UI behavior in `client/pages/`.

Add a focused regression test for every new hook, cross-word, fixture, or dictionary edge case. Keep the warning language honest: “continued with warnings” means the board was tolerated, not that the selected dictionaries became interchangeable.
