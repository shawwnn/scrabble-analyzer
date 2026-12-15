# Gameplay Review Feature Checkpoint

## Purpose

This feature is a read-and-correct workflow for captured Scrabble gameplay references. It supports reviewing one turn at a time and manually reconstructing board state without guessing coordinates.

It is separate from the scoring-engine implementation and separate from transient Analyzer Results.

## Entry points

- Reference Games: `/analyzer/references?game=full-game-001&turn=1`
- Fixture Lab: `/analyzer/fixtures`
- Manual board: `/analyzer/manual`

The primary analyzer navigation currently keeps Fixtures, Reference Games, and Manual board clickable. Home, Upload, Processing, Results, and Error remain available by direct route but are disabled in the analyzer navigation.

## Gameplay data contract

Each captured game uses:

```text
server/gameplay-references/multi-turn/full-game-###/
├── game-record.md
└── game-data.json
```

- Markdown is human-authored context and source notes.
- JSON is the machine-readable source for navigation, board rendering, and saved corrections.
- One JSON file contains the game's `turns` array; there is no file per turn.
- Human coordinates use `A1–O15`; the application converts them to zero-based row and column values.
- A turn is `needs-review` until its board is confirmed.
- Saving a turn writes `boardAfter` and marks that turn `verified`.
- Markdown is not rewritten automatically by the save button.

The opening move must cover `H8`, but `H8` does not have to contain the middle letter. The verified `JOINS` example is vertical from `H4` through `H8`, with `J` on the H4 double-letter square and `S` on the H8 center square.

## Review workflow

1. Select a game and turn.
2. Review the played word, rack, score, bag count, and recorded alternatives.
3. Use `← Previous` and `Next →`, the turn selector, or `ArrowLeft`/`ArrowRight`.
4. Use **Load previous turn board** to start the current turn from the prior saved or verified board.
5. Correct the current board using the single interactive board.
6. Press **Save turn correction** to persist the current board as `boardAfter` and mark the turn verified.

The pager appears below the turn content as `Previous | current of total | Next`.

## Shared board interaction

Gameplay Review, Fixture Lab, and Manual board reuse the same board-editor behavior:

- click or drag a rack tile onto a square on desktop or touch devices;
- click a placed tile to return it to the rack;
- drag a placed board tile to another square on desktop or touch devices;
- use the A–Z and `?` palette;
- after the board is focused, use keyboard tile selection;
- use mobile Quick Place to select a letter once and place it on multiple squares;
- use Quick Place Undo to remove the latest placement in sequence;
- use Clear to cancel the active letter.

Blank tiles always open the shared A–Z picker. The selected letter remains marked as a blank, displays sky blue on the board, and has zero points. Gameplay JSON preserves blank tiles as `{ "letter": "S", "blank": true }` values inside `boardAfter`.

## Results ranking UI

Analyzer Results support two display modes:

- **Letters**: the default engine order grouped by word length.
- **Points**: one overall list sorted by points across all word lengths.

Ranks are global within each dictionary result set, not restarted for every length group. The 30+ filter preserves the full sorted ranks. Rows 1–10 use tier colors; ranks 1, 2, and 3 use reusable SVG badges under `client/assets/rank-badges/`.

## Latest shared UI refinements

- Keyboard status is a compact, collapsible control. It shows whether hotkeys are off, ready, or armed, and the active key is only meaningful after the board has been focused.
- Mobile Quick Place is also collapsible. It supports repeated placement, sequence Undo, and Clear without removing the full A–Z/`?` palette.
- Typed rack input renders as individual tile-shaped previews with the normal letter values; `?` remains a zero-point blank tile.
- The result table can sort by the default letter-length grouping or by one overall points order. “Show more moves” is disabled and labeled `No more moves` when there is nothing else to load.
- Desktop and mobile layouts use the same board/editor state. Responsive visual verification is still required for each viewport because the browser/device chrome can change the available width.
- Native HTML5 drag events remain the desktop path; touch/pen dragging uses the shared pointer-drag hook and the same `ScrabbleBoard` drop callbacks.

## Intentional boundaries

- OCR is not part of this feature.
- Gameplay review does not rewrite the scoring or ranking engine.
- Coordinate prose is never converted into guessed board positions.
- The save button persists JSON board state, not a rewritten Markdown narrative.
- Full benchmark comparison against the external gameplay reference remains a later feature.

## Verification checkpoint

- `pnpm typecheck` passes.
- `pnpm build` passes.
- `git diff --check` passes.
- Manual mobile and desktop visual verification remains the final human step.

## Working-tree handoff

This checkpoint documents the current implementation, but it does not imply that the working tree is committed. Before archiving or switching branches, inspect `git status` and decide whether to commit or keep these changes in progress. An untracked fixture is currently present at `server/gameplay-references/single-turn/vibcidf-board.json`; it is separate from the gameplay-reference JSON contract and should be intentionally kept, documented, or removed in a later cleanup decision.
