# Highest-Scoring Engine — Brainstorm Notes

## Purpose

Strengthen the existing Scrabble analyzer so it can use the current board and rack to find every legal move, score those moves, and return them in highest-score order.

This is a board-aware move engine, not only a rack word finder.

Current result presentation is defined by
[Grouped Analyzer Results with Lazy Placement Details](grouped-analysis-results-prd.md):
the first level shows up to 10 word groups per dictionary, and the second
level loads all placements for one selected word without ranking them.

## Existing code to reuse

The codebase already contains the core engine. The feature should connect and extend these modules rather than create a second scoring engine:

```text
server/lib/board.ts
  validate the 15×15 board and read word runs
        ↓
server/lib/dictionary.ts
  validate words and search the selected word lists
        ↓
server/lib/movegen.ts
  generate legal horizontal and vertical placements
        ↓
server/lib/score.ts
  calculate tile values, premiums, cross-words, blanks, and bingo bonus
        ↓
server/lib/analyze.ts
  validate the position, rank moves, and build the recommendation response
        ↓
client/pages/AnalyzerResults.tsx
  present ranked move options
```

The new work belongs primarily in the recommendation and response layers. `board.ts`, `movegen.ts`, and `score.ts` should be changed only when a focused fixture or regression test proves that an existing rule is incomplete.

## Minimal MVP UI boundary

The UI should be planned as part of this feature, but it should remain a small upgrade to the existing Analyzer flow rather than a new application area.

Reuse:

- `AnalyzerUpload` for input capture,
- `SingleTurnReferences` for deterministic board/rack review,
- `ScrabbleBoard` for board rendering and move highlighting,
- `AnalyzerResults` and `SuggestionCard` for ranked options,
- the shared Analyzer shell and navigation.

The MVP results view needs only:

1. The current board preview and rack.
2. Dictionary comparison indicators.
3. A `30+ points` filter.
4. Word-length group headings.
5. Ranked move cards showing word, score, first placed tile, starting coordinate, direction (`across` or `down`), rack tiles used, bingo status, and leftover rack.
6. Hook information showing which existing board letter or letters the move connects to, when applicable.
7. The top 10 word groups per dictionary with a lazy placement-detail toggle.
8. A short score explanation, including premiums, cross-words, blanks, and the bingo bonus.

### Results table format

Present ranked options as a compact table:

| Rank | Letters | Word | Score | Direction | Hooks | Location |
|---:|---:|---|---:|---|---|---|
| 1 | 7 | QINTARS | 96 | Down | I (A2), L | A1 |

Interpretation for the table:

- `Rank` is the stable best-placement rank within the dictionary's top-10 word
  groups.
- `Letters` is the total length of the complete word formed on the board.
- `Word` is the complete word formed on the board.
- `Score` includes premiums, cross-words, blanks, and bingo bonus where applicable.
- `Direction` is `Across` or `Down`.
- `Hooks` lists existing board letters used by the move, with their coordinates where useful.
- `Location` is the starting coordinate of the complete word.

The number of newly placed rack tiles remains separate move metadata and is not part of this compact table.

### Reference result layout

The supplied reference UI establishes the preferred presentation pattern:

```text
board preview
      ↓
horizontal move carousel / quick selection
      ↓
ranked result table
```

The board remains visible while the user browses candidate moves. A selected move should highlight its placement on the board and expose its details without requiring a separate page.

### Results panel interaction

Use a bottom-sheet style results panel only on small/mobile screens:

- Collapsed state: the board remains prominent and a compact result preview is visible.
- The handle/draw control is clickable and expands the results panel.
- Expanded state: the larger result table is available for browsing.
- While the results panel is expanded, the board is read-only and does not accept tile placement or board editing taps.
- Manual board editing remains available in Manual Board mode before analysis; the analysis results view is for inspection and selection only.
- Selecting a result highlights its move on the read-only board.

Desktop and larger tablet behavior:

- Keep the board and results visible together in the full page layout.
- Do not use the mobile bottom-sheet interaction.
- Keep the board and results panel independently readable without hiding the primary content.

The compact table should keep the primary columns easy to scan:

```text
Rank | Letters | Move | Points
```

Direction, first placed tile, location, hooks, dictionary badges, bingo status, and leftover rack can appear in the selected row, detail panel, or expandable move card. The MVP should preserve the reference's quick visual comparison while still exposing the complete move explanation.

### Manual Board mode

Because visual OCR is out of scope for the current deliverable, the Analyzer should provide a manual fallback:

- Start with an empty Scrabble board.
- Reuse the existing Fixture Lab board editor and its tile palette.
- Allow tiles to be placed by click and drag-and-drop.
- Allow placed tiles to be moved or returned to the rack.
- Accept the user's current rack.
- Preserve the existing board coordinates and premium-square behavior.
- Add an `Analyze current board` action.

When the action is clicked, the UI should convert the manually assembled board and rack into the existing canonical analyzer input and call the existing analysis endpoint. It must not create a second scoring or move-generation path.

The same manual editor may later support loading a fixture, but the first manual mode should work independently from fixture persistence.

### Board editing interaction contract

- Human-facing coordinates use professional Scrabble notation: columns `A–O`, rows `1–15`, with the center at `H8`.
- Machine-facing analyzer input remains zero-based `{ row, col }`; conversion happens at the UI/fixture boundary.
- A blank tile opens the shared A–Z blank-letter picker. Its represented letter is displayed while its score remains zero.
- Keyboard tile selection is shared by Fixture Lab and Manual Board. After a user clicks the board, `A–Z` or `?` selects the active tile; pressing the same key again clears it.
- Keyboard shortcuts are disarmed on page load and can be turned off. Rack text inputs and other controls are not intercepted.
- Fixture Lab saves the edited board and rack, sets `reviewed: true`, refreshes the fixture list automatically, and preserves the selected fixture when possible.
- On mobile, the board is the dominant canvas: it uses the available horizontal width with a small gutter, while the control panel follows below it.
- On mobile results, keep the `30+ points` filter and essential `Rank`, `Move`, and `Points` fields visible without page-wide horizontal scrolling; reveal direction, hooks, and location responsively.

The MVP does not need a new dashboard, game-history workflow, opponent simulation, or a separate scoring screen. The UI should consume the engine response and must not calculate scores or rankings independently.

## Reference model

The external Scrabble Word Finder pattern is useful for generating words from typed letters, including blanks, dictionaries, prefixes, and suffixes. Our analyzer must go further by combining those letters with the existing board and its coordinates.

```text
Current board + board coordinates
+ current rack
+ dictionary
+ premium squares
= legal moves ranked by score
```

## Current working assumptions

- The board is 15 × 15.
- Internal coordinates are zero-based: `row: 0–14`, `col: 0–14`.
- Human and fixture notation follows professional Scrabble annotation: columns `A–O` left-to-right and rows `1–15` top-to-bottom. The center square is `H8`.
- Fixture notation such as `K5` is converted at the boundary to `{ row: 4, col: 10 }`; the UI converts engine coordinates back to labels such as `H8` for people.
- Existing board letters can act as hooks or crossing letters.
- A move must be legal horizontally or vertically.
- All main words and cross-words created by a move must be valid.
- Premium squares apply only to newly placed tiles.
- Blank tiles count as rack tiles but contribute zero letter points.
- A seven-tile play receives the normal bingo bonus.

## Candidate search requirement

Given a rack of `n` tiles, the engine should search moves using:

```text
n rack tiles
n - 1 rack tiles
n - 2 rack tiles
...
1 rack tile
```

Existing board letters do not count against rack-tile usage. A candidate may use one or more board letters as hooks while placing one or more rack tiles.

The search should include:

- rack-only plays where valid,
- plays using one board hook,
- plays using multiple board letters,
- extensions,
- parallel plays,
- cross-word combinations,
- bingo plays,
- blank-tile plays.

## Proposed result

Return all valid legal moves with their score and rack-usage category. The client groups them by word length and sorts each group from highest score to lowest score. Preserve the best move for each rack-usage category in the response when useful for filtering.

Each move should contain, at minimum:

```text
word
score
starting coordinate
direction
first placed tile
rack tiles used
new tiles placed
existing board letters used
hook letters used
words formed
```

Conceptually:

```text
bestOverall
rankedMoves[]
bestByRackTilesUsed[n..1]
```

## User priority for ranking decisions

The preferred ranking hierarchy is:

1. Present the user's legal options rather than declaring one absolute winner.
2. Use the normal score, including the 50-point bingo bonus, as the primary measurable ranking value.
3. Preserve lower rack-usage alternatives so the user can inspect the trade-off.
4. Keep rack leave and opponent-risk signals available for later policy refinement.

Rack leave is a later ranking layer, not a replacement for exact move scoring. The engine should record the remaining rack for every candidate before rack-leave evaluation is implemented.

## Brainstormed ranking preferences

Current user preferences:

- Prefer more immediate points.
- If multiple bingos are available, sort them by score; do not add a separate bingo preference beyond the normal bingo score unless later decided.
- Treat a rack leave as good when it:
  - keeps vowels and consonants balanced,
  - preserves a possible bingo,
  - keeps common letters,
  - disposes of clunky tiles quickly.
- Immediate score is more important than rack leave in normal circumstances.
- A move scoring around 30 points is preferable to a better rack leave.
- Avoiding opponent premium-square access is a trade-off, not a hard filter. Compare the risk with the current move's score because the opponent's rack and next move are unknown.
- Unplayed power tiles increase risk. The engine cannot know with certainty whether an opponent holds one or when it will be played, so this should remain a risk signal rather than a hard fact.
- Example power-tile rule: `Q` is safer when paired with `U` or `I`; this rule requires dictionary/game-variant confirmation before implementation.
- Return every legal move the engine can list.
- For equal scores, show longer words first, then shorter two-letter combinations ordered by board vicinity.
- Reviewed fixtures are reference expectations only when `reviewed: true`.
- The `30+` threshold is a strong personal preference for the current move, not a universal ranking rule.

### Clarified personal preferences

- The `30+` rule is a personal preference, not a universal Scrabble rule.
- When comparing multiple bingos, the highest score wins.
- Group results by word length for easier review. For example, all 8-letter words should appear together, followed by 7-letter words, 6-letter words, and so on. Within each group, sort by score.
- Use ScrabbleWordFinder.org as inspiration for word-finder presentation, not as the source of board-aware move rules.

Tile preference groups:

```text
Power tiles:       Z Q X J
Heavy tiles:       F V B W
Flexible tiles:    C H M P Y
```

Power tiles are valuable but may be difficult to place. Heavy tiles are less powerful but can still be difficult to execute. Flexible tiles depend more strongly on the board position and surrounding letters.

Vowel preferences, from most preferred to least preferred:

```text
E > A > I > O > U
```

Additional vowel preferences:

- A double `I` rack is clunky unless the board provides a useful placement.
- A double `O` is preferable to a single `I` in the stated rack-leave preference.
- `U` is least preferred and is most useful when paired with `A`.

### Further user decisions

- Word length has priority in the presentation. Group results by length first, then sort each group by highest score.
- An 8-letter result may use all 7 rack tiles plus one existing board letter.
- 9- and 10-letter words are possible when the placement forms a valid horizontal or vertical combination with the board.
- Show the top 5 results per word-length group by default, with a user-controlled option to expand the list. Legal groups run from 15 down to 2; one-letter words are not legal Scrabble plays.
- Power-tile disposal is informational only. It must not move a lower-scoring play above a higher-scoring play in the default display.
- Equal-score tie-breaking is intentionally flexible for now.
- The analyzer should support two configured dictionaries. Collins/SOWPODS/UK play is the primary context, while an American dictionary is also useful.
- If a word is valid only in one selected dictionary, show a small dictionary-specific indicator beside it.
- Compare the two configured dictionaries side by side rather than selecting only one.
- Mark dictionary-specific words with a small badge.
- A bingo is defined globally as a move that uses all seven rack tiles.
- Bingo score is the normal current-move combination score plus 50 points.

### Output and trade-off decisions

- Word length is a display grouping. Show all words of the same length together, then sort that group by score.
- An 8-letter result may use all 7 rack tiles plus one existing board letter.
- 9- and 10-letter results are valid when the placement creates valid horizontal and vertical combinations.
- Return up to the top 5 moves per word-length group by default, with a toggle to expand when more results exist. Legal groups run from 15 down to 2.
- Provide a `30+ points` filter for users who want to focus on stronger current moves.
- Rack leave is informational only in the first implementation. Record and display the leftover rack, but do not use it to change the default score ordering.
- Blank tiles should display the letter they represent while contributing zero points.
- Equal-score ordering may use any deterministic implementation-defined tie-breaker.

### Professional rack-leave guidance to adapt

Professional guidance supports using rack leave as a serious decision factor rather than simply maximizing the current word's points. Useful principles include:

- Keep the remaining rack reasonably balanced between vowels and consonants.
- Avoid unnecessary duplicate tiles, with some exceptions for useful letters such as `S` and `E`.
- Prefer leaving low-point, bingo-friendly tiles over difficult high-point tiles when the score trade-off is acceptable.
- Consider how well the leave combines with likely future draws, not only how attractive the letters look now.

These principles are consistent with competitive Scrabble guidance, but they should become our own explicit, testable scoring features rather than copied assumptions. See the [NASPA Scrabble tips](https://www2.scrabbleplayers.org/wiki/images/1/19/SCRABBLE_TIPS.pdf) and the [Australian Scrabble Players Association handbook](https://www.scrabble.org.au/strategy/scrabblehandbook.pdf).

## Decisions still requiring confirmation

- How should the 30-point personal preference be represented: an explanatory label, a soft ranking bonus, or a configurable preference?
- What precisely defines “board vicinity” for equal-score ordering?
- Should opponent premium access remain a warning only in the first version?
- Should rack leave remain display-only until we have a probability model?

## Resolved implementation decisions

- Immediate score is the default ranking value.
- Bingo receives its normal 50-point bonus; there is no separate hidden bingo preference.
- Results are displayed by word-length group, then sorted by score within each group.
- The default display is top 5 per word-length group, with expansion when needed.
- Equal-score ordering only needs to be deterministic.
- User-suggested fixture moves are references, not authoritative truth.
- Blank tiles preserve their represented letter in the result while contributing zero points.
- Rack leave and opponent premium risk are informational in the first implementation.
- The engine compares the two configured dictionaries side by side.

## Safe implementation boundary

The existing module hierarchy remains the source of truth:

```text
board validation
  → dictionary lookup
  → legal move generation
  → exact scoring
  → recommendation policy
  → ranked response
```

The first implementation target is the recommendation-policy boundary. Move generation or scoring should change only when a fixture or focused rule test proves that an existing module is incomplete.

## Next brainstorming step

Review fixtures one at a time. For each fixture, record:

- board and rack correctness,
- expected legal move,
- preferred move,
- score expectation,
- rack-tile count,
- strategic principle,
- unresolved question.

The collected decisions become explicit ranking rules and regression tests; they are not treated as opaque training data.

## Phased implementation plan

Each implementation phase has an estimated production-and-test code budget of about 200 lines or less. If a phase is estimated above 200 lines, split it into smaller phases before writing code. Documentation may exceed that limit when necessary; the limit applies to generated code changes.

### Phase 0 — Freeze the contract

Estimated code: 0–30 lines.

- Commit the planning documentation.
- Confirm the existing module hierarchy and current API types.
- Define the move-result fields needed by the table UI.

Gate: the response contract and ranking/display rules are written and agreed.

### Phase 1 — Add move metadata

Estimated code: 80–180 lines.

- Reuse `movegen.ts` and `score.ts`.
- Add total word length, rack tiles used, first placed tile, hooks, and leftover-rack metadata where missing.
- Preserve current legal-move and score behavior.

Gate: existing scoring tests pass and every returned move has enough data for the result table.

### Phase 2 — Add result grouping and limits

Estimated code: 100–200 lines.

- Keep score as the ranking value.
- Group results by word length from 15 down to 2.
- Sort each group by score.
- Return or expose the top 5 per group.
- Support expansion beyond five results.
- Add the `30+ points` filter.

Gate: deterministic tests cover grouping, score order, limits, expansion, and an empty filtered result.

### Phase 3 — Add dictionary comparison

Estimated code: 100–200 lines.

- Run the same board/rack analysis against the two configured dictionaries.
- Match equivalent moves across dictionaries.
- Mark dictionary-specific words with badges.

Gate: the same move can be shown as shared or dictionary-specific without changing its score calculation.

### Phase 4 — Add Manual Board mode

Estimated code: 120–200 lines.

- Start from an empty board.
- Reuse the Fixture Lab editor, tile palette, rack, drag-and-drop, and coordinate conversion.
- Add `Analyze current board`.
- Send canonical board/rack input to the existing analyzer endpoint.

Gate: a manually assembled position reaches the existing engine and returns the same result as equivalent API input.

### Phase 5 — Build the results presentation

Estimated code: 120–200 lines.

- Add the compact results table.
- Show rank, word length, word, score, direction, hooks, and location.
- Show move details and selected-board highlighting.
- Keep desktop and tablet layouts fully visible.
- Keep the mobile results panel expandable and make the board read-only while expanded.

Gate: the UI displays engine results without calculating scores or rankings in the client.

### Phase 6 — Fixture regression coverage

Estimated code: 100–200 lines.

- Validate fixture shape and coordinates.
- Mark reviewed fixtures explicitly.
- Compare reviewed expectations with generated legal moves.
- Add regression cases for bingos, 8–10 letter board combinations, blanks, hooks, premiums, and dictionary differences.

Gate: reviewed fixtures provide deterministic evidence for the recommendation behavior.

### Deferred phase — Strategic signals

Estimated code: split into separate phases when defined.

- Rack-leave probability.
- Opponent premium-square risk.
- Tile tracking and unseen-bag modeling.
- Long-term equity or opponent modeling.

These remain informational or out of scope until a measurable rule and test data exist.

## Automated completion status

Implemented checkpoints:

- Shared zero-based coordinate boundary.
- Move metadata for table presentation.
- Score-first word-length grouping and per-group limits.
- Side-by-side dictionary response support.
- Reusable board/rack editor.
- Manual Board input and analysis action.
- Grouped results table and responsive results panel.
- Reviewed-fixture filtering and completeness validation.
- Blank rack tiles with represented letters and zero-point scoring.
- Professional A–O/1–15 board labels with zero-based coordinate conversion tests.
- Shared A–Z blank-tile picker.
- Board-armed keyboard tile selection with active-key feedback.
- Automatic Fixture Lab list refresh after saving a reviewed correction.

Remaining work that requires manual/browser verification:

- Confirm the Manual Board interaction visually.
- Confirm mobile panel gestures and desktop layout visually.
- Review fixture recommendations with human judgment.
