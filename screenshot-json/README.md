# Screenshot-to-JSON examples

This directory holds five user-provided Scrabble board-and-rack screenshots and their paired JSON outputs. It is a research dataset for a future screenshot-to-JSON recognizer. Nothing here is loaded by the production analyzer or by the gameplay reference system.

## File pairs

Files with the same leading number belong together. `N-board-rack-screenshot.jpg` is the image input; `N-board-rack-json.json` is its board-and-rack output.

| Pair | Screenshot | JSON | Original attachments | Board tiles | Rack | JSON source |
| --- | --- | --- | --- | ---: | --- | --- |
| 1 | `1-board-rack-screenshot.jpg` | `1-board-rack-json.json` | Photos 1 → 2 | 12 | `GTOYZAS` | Direct JSON from user; matches transcription |
| 2 | `2-board-rack-screenshot.jpg` | `2-board-rack-json.json` | Photos 3 → 4 | 22 | `LAMLBCQ` | Direct JSON from user; matches transcription |
| 3 | `3-board-rack-screenshot.jpg` | `3-board-rack-json.json` | Photos 5 → 6 | 27 | `LLMBCHT` | Direct JSON from user; matches transcription |
| 4 | `4-board-rack-screenshot.jpg` | `4-board-rack-json.json` | Photos 7 → 8 | 36 | `LLMNJUA` | Direct JSON from user; matches transcription |
| 5 | `5-board-rack-screenshot.jpg` | `5-board-rack-json.json` | Photos 9 → 10 | 28 | `NRXSFLA` | Direct JSON from user; matches transcription |

All screenshots are the original 588 × 1280 JPEG attachments. Pairs 2–4 are successive positions from one game, so the five examples do not represent five independent game layouts. The screenshots include score bubbles, phone overlays, ads, and player names/avatars.

## JSON format and current provenance

Each JSON file has a `board` map and a `rack` string:

```json
{
  "board": {
    "H8": "A"
  },
  "rack": "ABCDEFG"
}
```

Board keys use Scrabble coordinates: columns `A`–`O`, rows `1`–`15`, with `H8` at the center. A letter value is the letter shown on that square. The rack string preserves the left-to-right order in the screenshot; `?` denotes an unassigned wildcard on the rack.

All five JSON outputs were supplied directly by the user after initial transcription from the paired result screenshots. Each direct version matches its stored transcription. The user manually verified the board and rack outputs. These direct JSON values are the reference labels for coordinate, letter, and rack recognition in this dataset.

## Assigned wildcards

The user explained that a blue board letter represents an assigned wildcard: it participates in words as the displayed letter but has a tile value of zero. The supplied result JSON stores only the displayed letters. `wildcards.json` records the assigned wildcard coordinates separately for each numbered pair. For a scoring-aware JSON result, a board entry such as `"D10": "R"` should become `"D10": { "letter": "R", "blank": true }` when `D10` is listed in `wildcards.json`.

Keep the screenshot-derived wildcard annotations separate from the supplied result JSON. The direct outputs do not contain wildcard flags, so `wildcards.json` provides the additional zero-point tile labels for evaluation.

## Use in evaluation

Compare a recognizer's output with the paired JSON at the cell and rack level. Evaluate assigned-wildcard detection as a separate check until the final output contract is settled. These five examples are suitable for an initial proof of concept, but are too few and too similar to establish a production accuracy rate. Review the visible player information before publishing these images outside the project.
