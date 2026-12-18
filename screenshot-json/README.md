# Screenshot-to-JSON examples

This directory holds ten screenshot/JSON pairs in one numbered sequence. [splits.json](./splits.json) marks pairs 1–5, 8 and 9 as development data and pairs 6–7 and 10 as evaluation holdouts. Nothing here is loaded by the production analyzer or by the gameplay reference system.

The implementation sequence and Plan A/B/C decision gates are in [ROADMAP.md](./ROADMAP.md).

## Initial foundation tools

The shared S1–S3 foundation is isolated in this directory. It validates the fixture labels, compares predictions, and displays an inspection grid. It does **not** recognize letters or change the production analyzer.

Plan A phases A1–A3 add browser image decoding, automatic board/rack geometry, and occupied-cell detection to the lab. A4 adds a **research trial** for board-letter template matching. The refined geometry detector uses the red corner squares along the board's top and bottom rows, with the center markers as optional checks, then finds seven tan rack slots below. It rejects a screenshot when that visual pattern is missing or inconsistent. The blue grid and green rack outlines show its measured result. Orange outlines flag occupancy errors or uncertain cells against the verified reference. The numeric board rectangle remains editable for debugging; editing it clears occupancy results until detection runs again.

```bash
node --experimental-strip-types screenshot-json/evaluate.ts
node --experimental-strip-types screenshot-json/evaluate.ts path/to/predictions
pnpm exec vitest --run screenshot-json/evaluation.test.ts screenshot-json/geometry.test.ts screenshot-json/occupancy.test.ts screenshot-json/glyph.test.ts
pnpm exec tsc --project screenshot-json/tsconfig.json
pnpm exec vite screenshot-json --host 127.0.0.1 --port 8081
```

Open `http://127.0.0.1:8081/` for the visual lab. The CLI expects candidate files named `N-board-rack-json.json` for development pairs 1–5, 8 and 9 in the supplied predictions directory. Candidate board cells may be plain letters or `{ "letter": "R", "blank": true }`; use the latter for assigned blanks. Node's TypeScript stripping requires a recent Node version (the development environment uses Node 24). The lab starts with automatically measured geometry; the editable rectangle is a manual debugging override and does not count as a detector result.

The direct reference JSON files omit blank flags, so using this directory itself as a candidate directory reports ten `wrong-blank` observations across the development pairs. A candidate with those ten assigned blanks marked produces 7/7 exact comparisons.

### Foundation verification (2026-12-17)

- Fixture CLI: five pairs, 125 board letters, 35 rack letters, seven assigned-blank observations validated.
- Focused Vitest: three tests passed, including deliberate wrong occupancy, letter, blank, and rack values.
- Standalone TypeScript check and Vite lab build passed. Local Vite served the page, script, image, and JSON with HTTP 200.
- Production `pnpm build:client` passed; no `screenshot-json` lab or fixture image appeared in `dist/spa`.
- No tile-letter recognizer, exact JSON scan, or iPhone performance result exists yet. The geometry detector is still separate from the production analyzer.

### Plan A geometry check (2026-12-17)

- All five original JPEGs decoded in the browser lab and produced a 15 × 15 grid plus seven rack rectangles. The detected board bounds were approximately `left 20.3, top 457.3, width 546.4, height 547.5` in each 588 × 1280 image.
- The browser batch check measured 16–28 ms for geometry detection per image after decoding. This is not end-to-end screenshot-to-JSON time and has not been measured on an iPhone.
- A synthetic board at another size/location and scaled copies of pair 1 at 0.75× and 1.5× were detected. Missing board markers and a missing rack were rejected in tests.
- The five originals share one visual layout. A1–A2 need independent screenshots before their general reliability can be judged.

### Plan A occupancy check (2026-12-17)

- The detector samples the center of each of 225 geometry-derived board cells and classifies tan and near-white tile surfaces. It reports occupied, empty, or uncertain; it does not infer letters or blank status.
- Across the five original JPEGs, it matched 125 occupied and 1,000 empty reference positions, with zero uncertain cells. The minimum occupied tile-color fraction was 0.655 and the maximum empty fraction was 0.228.
- The lab's “Check all pairs” action reports occupancy counts, uncertainties, differences, and per-image processing time after decoding. In one desktop-browser run, occupancy classification took 0.9–7.2 ms per image after geometry and decoding. Synthetic tests cover tan/white tiles, a premium square, partial blue overlay, and an ambiguous cell.
- Thresholds were tuned on these five correlated images. This is an in-sample result; independent screenshots, other themes, and iPhone timing remain untested.

### Plan A letter trial (2026-12-17)

- `glyph.ts` extracts a 20 × 20 ink mask from a geometry-derived occupied board cell and compares it with local examples. It returns the best letter, distance, second-best margin, and `unknown` when confidence is below the trial thresholds.
- The lab's “Test letter templates” action measures three views: templates chosen from all five development images, one screenshot left out, and one game left out (pairs 2–4 held together). It uses verified labels only to create templates and score predictions. The trial does **not** generate candidate JSON or run in the production analyzer.
- Development templates read 120/125 tiles (96%), with zero accepted errors and five unknown. The one-screenshot holdout also read 120/125, with zero accepted errors and five unknown. The stricter game holdout read 106/125 (84.8%), with zero accepted errors and 19 unknown; 16 unknown observations had no example of that letter in the other games.
- The original five development boards contained only 23 of 26 letters. At that point there were no development board templates for `J`, `W`, or `Y`. Pair 8 later supplied `J` and pair 9 supplied `W` and `Y`. The original development-set A4 check passed, but the game-level coverage check did not. Keep A5 and production integration gated until an independent result is measured.

### Independent holdout pairs 6–7 (2026-12-17)

- Pairs 6 and 7 follow the same root-level naming convention as the development pairs. [HOLDOUT.md](./HOLDOUT.md) records their first-run results, and `splits.json` keeps them out of template selection. The first runs used 23 letter templates and the original confidence thresholds.
- Pair 6: the original detector found geometry, classified all 225 board positions with zero occupancy differences, and read all six board letters correctly. Its rack `SOASWYI` adds `W` and `Y` observations for future rack evaluation only.
- Pair 7: the **first run failed geometry** because an `X` at `H15` covers the bottom-center red marker. One focused A2 refinement now derives the board from the four corner markers and accepts a missing center marker. With that change, occupancy matches all 225 cells, including 52 tiles. The unchanged letter matcher accepted 46/52 letters correctly, marked six unknown, and accepted no wrong letter.
- Pair 7 includes board `J` and `W`, which remain excluded from template selection. `I8` is an assigned blank displaying `N`, recorded in the root `wildcards.json`. No rack or blank recognition has run. The two holdouts are too few to establish a production accuracy rate.

### Development pair 8

- Pair 8 adds 40 board tiles and rack `NCIFZVB`. The assigned blank at `L11` displays `S` and is recorded in `wildcards.json`.
- The lab found all 40 occupied cells with zero occupancy errors. Its `H5` supplies the new `J` template. At that stage the trial had 24 letter templates. With this template added, holdout 7 reads 47/52 letters correctly, with five unknown and zero wrong accepted. The original 46/52 result remains in [HOLDOUT.md](./HOLDOUT.md).
- At this stage, development board templates for `W` and `Y` were still missing. The updated development set contained 165 board labels and 42 rack labels. The lab has yet to read the rack or detect assigned blanks.

### Development pair 9

- The user supplied the screenshot and direct JSON. The extracted board and rack match all 68 board labels and the rack `ELIIISN`. Blue `E7 M` and `J7 E` are assigned zero-point wildcards, recorded in `wildcards.json`.
- The bottom-center and bottom-right red markers are covered. The focused geometry refinement permits a row with one visible outer marker. All nine images then located the board and seven rack slots, with zero occupancy differences.
- Pair 9 supplies the missing `W` at `E12` and `Y` at `L4`. With 26 templates, the development trial read 217/233 tiles correctly with 16 unknown and zero wrong accepted. Leaving one screenshot out read 228/233 with five unknown; leaving one game out read 225/233 with eight unknown. Holdouts 6 and 7 read 6/6 and 47/52 respectively, with zero wrong accepted and five unknown on pair 7. These are letter-trial results, not complete JSON recognition. Rack and wildcard recognition remain unimplemented.

### Verified holdout pair 10

- The user's direct answer matches the transcription of all 38 board tiles and rack `GIRFECO`. The lowercase `d` at `I8` and `m` at `G10` identify blue assigned blanks. The stored JSON uses uppercase letters and records those coordinates in `wildcards.json`.
- The frozen geometry and occupancy checks found seven rack slots and 38 occupied cells with no differences against the verified labels. The unchanged 26-template trial read 36/38 correctly, two unknown (`I3 O`, `E15 G`), and zero wrong accepted.
- Pair 10 stays outside template selection and threshold tuning.

## File pairs

Files with the same leading number belong together. `N-board-rack-screenshot.jpg` is the image input; `N-board-rack-json.json` is its board-and-rack output.

| Pair | Split | Screenshot | JSON | Original attachments | Board tiles | Rack | JSON source |
| --- | --- | --- | --- | --- | ---: | --- | --- |
| 1 | Development | `1-board-rack-screenshot.jpg` | `1-board-rack-json.json` | Photos 1 → 2 | 12 | `GTOYZAS` | Direct JSON from user; matches transcription |
| 2 | Development | `2-board-rack-screenshot.jpg` | `2-board-rack-json.json` | Photos 3 → 4 | 22 | `LAMLBCQ` | Direct JSON from user; matches transcription |
| 3 | Development | `3-board-rack-screenshot.jpg` | `3-board-rack-json.json` | Photos 5 → 6 | 27 | `LLMBCHT` | Direct JSON from user; matches transcription |
| 4 | Development | `4-board-rack-screenshot.jpg` | `4-board-rack-json.json` | Photos 7 → 8 | 36 | `LLMNJUA` | Direct JSON from user; matches transcription |
| 5 | Development | `5-board-rack-screenshot.jpg` | `5-board-rack-json.json` | Photos 9 → 10 | 28 | `NRXSFLA` | Direct JSON from user; matches transcription |
| 6 | Holdout | `6-board-rack-screenshot.jpg` | `6-board-rack-json.json` | New user upload | 6 | `SOASWYI` | Direct JSON from user |
| 7 | Holdout | `7-board-rack-screenshot.jpg` | `7-board-rack-json.json` | New user upload | 52 | `CATNLOY` | Direct JSON from user |
| 8 | Development | `8-board-rack-screenshot.jpg` | `8-board-rack-json.json` | New user upload | 40 | `NCIFZVB` | Direct JSON from user |
| 9 | Development | `9-board-rack-screenshot.jpg` | `9-board-rack-json.json` | New user upload | 68 | `ELIIISN` | Direct JSON from user; matches extraction |
| 10 | Holdout | `10-board-rack-screenshot.jpg` | `10-board-rack-json.json` | New user upload | 38 | `GIRFECO` | Direct JSON from user; matches transcription |

All ten screenshots are the original 588 × 1280 JPEG attachments. Pairs 2–4 are successive positions from one game, so the development examples do not all represent independent games. The screenshots include score bubbles, phone overlays, ads, and player names/avatars.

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

The user supplied and manually verified the JSON for all ten pairs. For pair 10, the user's lowercase letters identify assigned blanks. They are normalized to uppercase in the reference file and preserved as blank labels in `wildcards.json`. The verified versions are the reference labels for coordinate, letter, and rack recognition.

## Assigned wildcards

The user explained that a blue board letter represents an assigned wildcard: it participates in words as the displayed letter but has a tile value of zero. The supplied result JSON stores only the displayed letters. `wildcards.json` records the assigned wildcard coordinates separately for each numbered pair. For a scoring-aware JSON result, a board entry such as `"D10": "R"` should become `"D10": { "letter": "R", "blank": true }` when `D10` is listed in `wildcards.json`.

Keep the screenshot-derived wildcard annotations separate from the supplied result JSON. The direct outputs do not contain wildcard flags, so `wildcards.json` provides the additional zero-point tile labels for evaluation.

## Use in evaluation

Compare a recognizer's output with the paired JSON at the cell and rack level. Evaluate assigned-wildcard detection as a separate check until the final output contract is settled. Keep IDs in the `holdout` array of `splits.json` out of template selection and threshold tuning. The current dataset is too small to establish a production accuracy rate. Review the visible player information before publishing these images outside the project.
