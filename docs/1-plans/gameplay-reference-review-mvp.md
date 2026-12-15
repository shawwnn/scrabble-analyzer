# Gameplay Reference Review MVP

## Goal

Provide a small, reloadable page for reviewing a captured Scrabble game one turn at a time.

The page is a reference viewer. It does not change the scoring engine, rank moves, or persist temporary analyzer Results.

## Source files

Each game uses two files under `server/gameplay-references/multi-turn/`:

```text
full-game-###/
├── game-record.md
└── game-data.json
```

- Markdown is for human notes and source context.
- JSON is the machine-readable navigation contract.
- One JSON file contains the game's `turns` array.
- Exact coordinates must not be guessed from prose.

## MVP page

Suggested route:

```text
/analyzer/references?game=full-game-001&turn=1
```

Required behavior:

1. Load one game reference.
2. Select a turn by URL query or turn selector.
3. Show Previous and Next controls.
4. Show player, rack, score, bag count, played word, and recorded alternatives.
5. Show the board when the turn has verified coordinates and board state.
6. Show a clear `Needs coordinate review` state when the board cannot be reconstructed safely.
7. Disable Previous on the first turn and Next on the last turn.
8. Keep the page reloadable and deep-linkable because reference data is static.

## Explicitly out of scope

- live OCR;
- changing fixture JSON;
- engine ranking changes;
- automatic reconstruction from phrases such as “upper-right”;
- full benchmark scoring;
- editing or saving reference games through the UI;
- per-turn files;
- persistence of temporary `/analyzer/results` data.

## Data contract

The minimum turn fields are:

```text
turn, player, rack, played.word, played.score,
scoreAfter, bagCount, reviewStatus
```

Verified board rendering additionally requires:

```text
boardBefore, played.start, played.direction, played.tiles
```

Coordinates use human notation (`A1`–`O15`) at the data boundary and are converted to zero-based row/column values by the existing shared coordinate helpers.

Important opening rule: an opening word must cover `H8`, but `H8` may contain any letter in that word. The center letter is not assumed to be the word's midpoint. Exact source coordinates remain required.

## Acceptance criteria

- A user can open a game and move through every recorded turn.
- Refreshing the page keeps the selected game and turn in the URL.
- A verified turn renders through the existing `ScrabbleBoard` component.
- An incomplete turn never displays a guessed board.
- The page remains separate from transient Analyzer Results.
- The pager appears below the turn content, with left/right arrow-key navigation.
- The page uses one interactive board that reuses Fixture Lab interactions, saves the current turn's `boardAfter` correction to JSON, and marks the saved turn `verified`; Markdown remains human-authored context.
- A temporary `Load previous turn board` action lets sequential review start from the prior turn without rebuilding the board.

## Implementation order

1. Add and validate the JSON for one verified turn.
2. Add a read-only gameplay-reference loader.
3. Build the page shell and turn navigation.
4. Connect the existing board renderer for verified turns.
5. Add remaining turns and games after the first vertical slice is confirmed.
