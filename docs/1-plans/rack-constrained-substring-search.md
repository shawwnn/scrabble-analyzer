# Rack-constrained substring search plan

Status: implemented
Branch: `feature/rack-constrained-substring-search`

## Implementation phases

1. **Calculation and API:** add a shared exact-sequence placement predicate,
   validate the fragment against rack tiles, filter the complete legal move
   set, and page matching word groups. Keep the existing move API behavior for
   other filters.
2. **Mobile results:** add the filter choice, sequence input, `*` selector,
   loading and empty states, and page continuation inside the existing Results
   drawer. Keep the board and rack layout unchanged.
3. **Tablet and desktop:** adapt the same controls to the wider results sheets
   and page. Reuse the shared results component rather than duplicating logic.
4. **Regression and documentation:** verify Manual Board and Ongoing Game
   previews, caching, turn changes, read-only views, and existing filters;
   update the mobile board action map with the nested action.

Future enhancement: allow three or more board-supplied letters and words of
ten or more letters. The current UI offers zero through two extra letters;
the matcher uses the selected count and the board's normal 15-square limit.

## Confirmed behavior

Add an **Exact sequence** filter beside the current results filters. Given rack
`JOINERS` and sequence `JO`, a matching main word must contain `JO` together
at its start, middle, or end. That occurrence must use the actual `J` and `O`
tiles from the rack, not existing board letters or rack blanks. The other rack
tiles may be placed in any order, and unused rack tiles are allowed. A sequence
that cannot be reserved from exact rack letters is invalid.

The user may choose zero, one, or two `*` extra letters. These are letters
**outside the rack**, not new tiles added to it. Because results must be
playable on the **current board**, each `*` stands for one existing board letter
in the main word. The letters can be any alphabet letters, including letters
that also happen to appear on the rack. A seven-tile rack can therefore make
an eight- or nine-letter main word only when the board supplies one or two of
those letters at legal squares. Placing all seven rack tiles remains a bingo.
On an empty board, `*` cannot produce an eight- or nine-letter play.

The search returns only legal, connected, scored board moves in the selected
dictionaries. It never shows a dictionary word that cannot be placed with the
real rack on the current board. Existing `?` blank tiles on the rack remain
real playable blanks; they may fill other letters in the word, but do not
satisfy the exact reserved sequence.

## Calculation

1. Normalize the sequence to uppercase A–Z. Validate that its letter counts
   can be reserved from the exact nonblank rack tiles. Accept `*` count 0–2.
   The sequence is literal: `JO` matches contiguous `JO`, not `J...O`, and is
   not interpreted as a user-provided regular expression.
2. Use the existing server move generator, which already walks the selected
   dictionary trie and enumerates legal placements using the actual board and
   rack. Apply the new predicate to **all generated moves before** grouping,
   ranking, and limiting results. Filtering the current top-ten summaries
   would miss valid matches.
3. For each move, reject when `move.wordLength > rack.length + extraLetters`
   or when `move.wordLength - move.rackTilesUsed > extraLetters`. The latter is
   the number of existing board letters in the main word. Existing board
   letters used only in perpendicular crosswords do not consume a `*`.
4. Find every contiguous occurrence of the sequence in the main word. Accept
   a move when one occurrence maps entirely to newly placed, nonblank rack
   tiles carrying those exact letters. An occurrence that uses a hook, existing
   board tile, or rack blank does not qualify. This also handles repeated
   letters and a word containing the sequence more than once.
5. Keep dictionary membership, board connection, crosswords, score, bingo,
   and rack leave from the existing move generator. Sort and group matching
   moves by the current ranking rules. Return exact matching totals and
   bounded pages of word groups so every match can be reached without sending
   a huge response for a broad query. Preserve stable ranks and placement
   counts across pages.

Extend the existing `AnalysisFilter` and `/api/analyze` path with an exact
sequence mode. No separate dictionary-search endpoint is needed. Use one
shared pure move predicate for the server's word-group filtering and the
client's placement-level filtering so they cannot disagree. The existing
`/api/analyze/placements` endpoint continues to return real placements for a
selected word.

## UI, mobile first

### Phone

- Keep the board first and rack directly below it. Inside the existing
  **Results** drawer, add an **Exact sequence** choice within the current
  filter card. Its stacked controls are: sequence input, **Extra board letters**
  selector `0 / 1* / 2**`, and **Filter**. Helper text: `JO stays together and
  uses rack tiles. * matches a letter already on the board.`
- Keep the result as the existing scored move list. Matching words still
  expand to placements and preview on the board through the current flow.
  Show the active sequence and `*` count in a removable filter chip.
- Validate inline before searching. Show loading, no legal matches, error,
  and retry states. Keep buttons and inputs large enough for touch and avoid
  adding another cramped column to the current mobile filter row.
- Switching back to the existing Contains letters / Target / Exclude controls
  restores their values and behavior. Only one filter mode is active at a
  time, avoiding unclear combinations of sequence and exclusion rules.

### Tablet

- Reuse the same filter modes in the current results sheet or drawer. Allow
  the sequence input and `*` selector to share a row when space permits.
  Keep the results scrollable and the board/rack position unchanged.

### Desktop

- Reuse the same filter card and scored move table in the wide Manual Board
  sheet, Ongoing Game analysis panel, and Analysis Results page. Use a compact
  horizontal layout where space permits, with the same semantics and labels.

No new primary board action is needed: this is nested under **Results**. In
the implementation change, update `docs/mobile-board-action-map.md` with the
stable nested filter action ID, icon, disabled/loading/read-only states,
nested flow, and return path for Manual Board and Ongoing Game.

## Manual Board and Ongoing Game protection

- Add the mode to the shared `AnalysisSuggestions` / `SuggestionList` path.
  Pass the original analyzed board and rack, never the preview's leftover
  rack. Keep the existing Contains letters, Target, Exclude, score, sort,
  placement, and recommendation behavior intact when exact sequence mode is
  inactive.
- Parent filtering must request the server's complete move set before
  pagination. Placement filtering must use the same predicate on loaded
  placements. Filtered recommendations and counts must refer only to legal
  matching moves. Foresight candidates must remain based on the unfiltered
  analysis, as they are today.
- Preserve filter and expanded-row state when closing/reopening results on
  the same source position. Cancel or ignore stale requests after board/rack
  edits, turn changes, dictionary changes, or unmount. Invalidate the new
  filter's pages with the same source analysis identity as normal results.
- Manual Board: preserve the current drawer/sheet, preview return focus,
  clear-preview flow, and board/rack layout.
- Ongoing Game: preserve turn gating, read-only views, cached results,
  placement cycling, and submission. The `*` setting never adds a tile to
  the game rack, bag, or pending move.

## Verification before merge

- Pure predicate tests: sequence at start/middle/end; separated letters;
  repeated letters; multiple occurrences with only one rack-supplied match;
  board tile inside sequence; rack blank inside sequence; real rack blank
  elsewhere; unused rack tiles; 0/1/2 board letters; nine-letter ceiling;
  board letters used only in crosswords.
- API tests: invalid sequence or `*` count, both dictionaries, no legal
  matches, complete pre-limit filtering, exact totals, deterministic paging
  without duplicate words, and response size. Benchmark a broad search on
  CSW2024 and NWL2023 before setting page size.
- Mobile, tablet, and desktop regression checks in Manual Board and Ongoing
  Game: Analyze, existing filters, switch filter modes, expand/preview and
  cycle placements, close/reopen Results, clear preview, edit board/rack,
  change turns, read-only views, Submit, and Foresight. Run `pnpm typecheck`,
  focused Vitest suites, and `pnpm build` after implementation.
