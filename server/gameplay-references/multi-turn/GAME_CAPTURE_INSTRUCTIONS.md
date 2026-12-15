# Gameplay Reference Capture Instructions

Use this workflow for every new complete game added under `server/gameplay-references/multi-turn/`.

## Folder structure

Create one folder per game:

```text
server/gameplay-references/multi-turn/
└── full-game-002/
    ├── game-record.md
    └── game-data.json
```

Use the next available `full-game-###` identifier. Do not create one file per turn.

## Two-file rule

### `game-record.md`

This is the human-readable record. Use it for:

- screenshot or screen context;
- player and score notes;
- visible rack and bag count;
- played move and displayed alternatives;
- uncertainty, corrections, and review notes.

Keep the actual played move separate from recommendation rows. Recommendations are evidence from the reference UI, not automatically authoritative.

### `game-data.json`

This is the machine-readable navigation record. Store one game object with a `turns` array. Each turn is one JSON object.

```json
{
  "gameId": "full-game-002",
  "title": "Reference game 002",
  "dictionary": "CSW2024",
  "status": "draft",
  "turns": [
    {
      "turn": 1,
      "player": "You",
      "rack": ["N", "I", "D", "J", "O", "S", "P"],
      "played": {
        "word": "JOINS",
        "score": 40,
        "start": "H6",
        "direction": "vertical",
        "tiles": [
          { "coordinate": "H6", "letter": "J", "blank": false }
        ]
      },
      "scoreAfter": { "you": 40, "opponent": 0 },
      "bagCount": 86,
      "engineComparison": {
        "playedRank": 1,
        "bestScore": 40,
        "scoreGap": 0,
        "exactAgreement": true
      },
      "reviewStatus": "needs-review"
    }
  ]
}
```

Do not copy the example coordinate unless it has been verified from the source board. Coordinates are human-facing `A1`–`O15`; the application converts them to zero-based row and column values.

## Coordinate and board requirements

For a turn to be `verified`, record:

- exact board state before the move, or an exact state derivable from the previous turn;
- played word;
- first coordinate;
- direction (`horizontal` or `vertical`);
- every newly placed tile;
- blank-tile usage where applicable;
- rack before the move;
- move score and score after the move.

Never infer exact coordinates from descriptions such as “upper-right” or “near center.” Mark the turn `needs-review` until the coordinates are confirmed.

### Opening-move center rule

The opening move must cover the center square `H8`, but `H8` does not have to contain the middle letter of the word. A word may extend through the center from either side. For example, the verified opening `JOINS` placement is vertical from `H4` through `H8`: `J` is on the `H4` double-letter square and `S` is on the `H8` center square.

For future games, record the exact start coordinate and every tile coordinate from the source board. Do not derive the start by assuming the center letter is the word's midpoint.

## Review statuses

- `draft`: the game record is being transcribed;
- `needs-review`: information is missing or uncertain;
- `verified`: coordinates and move data were checked against the source.

The review page may load `draft` and `needs-review` games, but it must visibly identify incomplete turns and must not silently invent board state.

## Adding a new game

1. Create the next `full-game-###` folder.
2. Add `game-record.md` using the existing narrative format.
3. Add `game-data.json` with one object per turn.
4. Validate coordinates and board continuity using the shared Scrabble coordinate rules.
5. Mark only confirmed turns as `verified`.
6. Add the game to the review page after the JSON is structurally valid.

Markdown remains useful for human context; JSON is the source used by Previous/Next navigation and board rendering.

## Review-page interaction contract

- Previous/Next controls are shown below the turn content as `← Previous | 1 of N | Next →`.
- `ArrowLeft` selects the previous turn and `ArrowRight` selects the next turn when focus is not inside a form field.
- The single board below the turn details reuses Fixture Lab behavior: click or drag rack tiles, click board tiles to return them to the rack, use the letter palette, and use A–Z/`?` keyboard selection after the board is focused.
- Placing a blank (`?`) always opens the shared A–Z picker. The chosen letter is displayed in sky blue, remains marked as a blank, and scores zero points.
- `Save turn correction` writes the current board as `boardAfter` and marks that turn `verified` in `game-data.json`. It does not rewrite the human Markdown narrative automatically.
- `Load previous turn board` temporarily copies the prior turn's saved or verified board into the current editor, preserving the current turn's rack. This is the intended sequential-review workflow.
