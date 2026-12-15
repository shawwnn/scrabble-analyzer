# PRD — Grouped Analyzer Results with Lazy Placement Details

## Document control

- Status: Complete
- Created: 2026-12-04
- Dedicated branch: `feat/grouped-analysis-summary-detail`
- Selected architecture: Option 1, stateless summary/detail API
- Feature owner: Scrabble Analyzer
- Implementation rule: keep each progress unit below 200 changed code lines
- Documentation rule: keep prose lines at or below 120 characters

This document is the source of truth for the feature. Update the status,
started date, completed date, and notes for every phase as work progresses.

## Decision record

The initial analyzer response will show one row per complete word. That row
represents the word's best-scoring placement and includes the number of other
placements available for that word.

Selecting the expansion control on a word fetches all placements for that word.
The second-level placement table has no ranking column.

The word "joins" was used only as a hypothetical example. It is not a domain
term or a new data field. The implementation uses "placements" and "word
groups".

## Problem

The current analyzer displays placement-level moves directly. A single word
can therefore appear repeatedly for different coordinates or directions.

The initial request also returns several rows per word length, plus additional
occupied-board hook coverage. The result table can show repeated placements
before the user has asked to inspect them.

The current "Show more moves" action reloads up to 100 moves per word length
for every selected dictionary. It does not expand one selected word.

## Goals

- Reduce the initial response to useful word-level summaries.
- Rank the first 10 word groups by each group's best placement.
- Let the user inspect all placements for one word on demand.
- Keep the second-level placement list unranked.
- Apply sorting and filtering to the currently active level only.
- Reuse the same behavior in Manual Analyzer, screenshot Results, and ongoing
  game analysis.
- Keep the feature stateless and safe for serverless deployment.
- Preserve the existing move engine, scoring, dictionary warnings, and board
  preview semantics.

## Non-goals

- No database migration or persistent AI-suggestion table.
- No change to Reference Games or completed-game replay.
- No replacement of the Scrabble scoring or legality engine.
- No implementation of the server-cache/session architecture in this PRD.
- No domain feature named "joins".

## Current architecture baseline

- `POST /api/analyze` validates the board and rack, loads cached local
  dictionaries, generates moves, and returns `AnalyzeResponse`.
- `POST /api/analyze-image` performs OCR, then runs the same move analysis for
  the recognized board and rack.
- Manual Results and ongoing games share `AnalysisSuggestions` and
  `SuggestionList`.
- `Move` is the canonical placement-level result and includes word, score,
  coordinate, direction, rack tiles, hooks, and cross-words.
- Current initial callers request five moves per word length.
- Occupied boards may add up to 20 hook-coverage moves per word length.

## Product decisions

### Grouping and ranking

- Group by `dictionary + word`.
- Keep separate dictionary sections for CSW2024 and NWL2023.
- Rank groups by their `bestMove` using the engine's canonical comparison.
- Show at most 10 ranked groups initially per dictionary.
- Keep the canonical rank stable when the user changes sort or filter.
- A filter may reduce visible rows but must not silently change what rank means.

### Parent-level table

Recommended columns:

```text
Expand | Rank | Word | Points | Used tiles | Best placement | Placements
```

The first five columns are designed to fit in the initial viewport. Best
placement and Placements remain available by horizontal scrolling. The best
placement remains selectable so it can preview on the board.

### Child-level table

Recommended columns:

```text
Placement | Points | Direction | Location | Used tiles | Hooks
```

Child rows show every placement returned for the selected word. They are not
ranked 1–N. They are ordered by the active child sort with a deterministic
coordinate and direction tie-breaker.

### Sort behavior

- Parent level: best points, word length, or alphabetical word.
- Child level: points, coordinate, direction, or tile usage where useful.
- Rename the current `Letters` control to `Word length`; it currently sorts by
  complete word length rather than alphabetic letters.
- Disable or replace alphabetical sorting in the child table because all child
  rows have the same word.
- Display the active scope in the control label, for example `Sort words` or
  `Sort placements`.

### Filter behavior

- Parent letter filter: match the complete word.
- Parent coordinate filter: return word groups that have a placement covering
  the coordinate. This requires a summary request or compact server index.
- Parent letter plus coordinate: the matching placement must put that letter
  on that coordinate.
- Child filters: apply only to the loaded placements for the selected word.
- Parent score filter: compare against each word's best placement score.
- Child score filter: compare against each placement score.

### Expansion behavior

- Use a dedicated expand/collapse button with `aria-expanded`.
- Keep one expanded word per dictionary at a time.
- Clicking the same expand control closes the child table.
- Clicking a child row previews that placement on the board.
- Do not make the entire parent row both expand and select; that conflicts with
  board preview on touch devices.
- Preserve expanded state while changing child sort, unless the word changes.
- Reset expanded state when board, rack, dictionary, or game turn changes.

### Edge cases

- A word with one placement may still show its best placement without an
  expansion control.
- A word may have multiple placements with the same score.
- Blank-tile variants are distinct when they change score, used-tile metadata,
  or leftover rack. Placement identity must include blank usage.
- `Move` keys must not collide for the same word, coordinate, and direction
  when blank assignments differ.
- Dictionary-specific words remain inside their existing dictionary section.
- Dictionary warnings continue to block or allow analysis using current rules.

## API contract proposal

### Summary response

The summary response should be a discriminated response with `mode: "summary"`.
Each dictionary contains grouped summaries rather than a flat `Move[]` list.

```text
WordGroupSummary
  id
  word
  rank (canonical dictionary rank)
  bestMove: Move
  placementCount

DictionaryAnalysisSummary
  dictionary
  recommendation: MoveRecommendation | null
  groups: WordGroupSummary[]
  totalWordGroups
  totalPlacements
  warnings?
```

The server may keep internal counts for all legal moves while returning only
the top 10 groups and metadata needed for `Show more words`, if that control is
retained.

### Placement response

The placement response should be a separate discriminated response with
`mode: "placements"`.

```text
PlacementAnalysisResponse
  mode
  dictionary
  word
  placements: Move[]
  totalPlacements
```

The request includes the canonical board, rack, dictionary, selected word, and
the existing invalid-board-word override when applicable.

### Endpoint recommendation

- Keep `POST /api/analyze` for the summary response.
- Add `POST /api/analyze/placements` for one-word detail requests.
- Make `/api/analyze-image` return the same summary contract after OCR.
- Reuse the recognized board and rack for later placement requests; do not send
  the screenshot to OCR again.

## Phase status

| Phase | Name | Status | Started | Completed |
|---|---|---|---|---|
| 0 | Contract and baseline | Implemented | 2026-12-04 | 2026-12-04 |
| 1 | Engine grouping and shared types | Implemented | 2026-12-04 | 2026-12-04 |
| 2 | Stateless summary/detail API | Implemented | 2026-12-04 | 2026-12-04 |
| 3 | Shared results UI | Implemented | 2026-12-04 | 2026-12-04 |
| 4 | Flow integration | Implemented | 2026-12-04 | 2026-12-04 |
| 5 | Performance and edge cases | Implemented | 2026-12-04 | 2026-12-04 |
| 6 | Documentation and release verification | Implemented | 2026-12-04 | 2026-12-04 |

## Phase 0 — Contract and baseline

Status: Implemented

Started: 2026-12-04

Completed: 2026-12-04

Objective: lock behavior before changing response types or UI state.

Progress units:

- 0A: confirm the product decisions in this document.
- 0B: capture baseline response sizes and timings for one empty board and one
  occupied fixture in each selected dictionary.
- 0C: record the current behavior of manual, screenshot, and ongoing-game
  callers.

Acceptance criteria:

- Top 10 means top 10 word groups per dictionary.
- Child placements are unranked.
- Parent and child sort/filter scopes are explicit.
- No database work is included in the implementation scope.
- Reviewed-fixture measurements are recorded with any comparison limitations
  clearly noted.

Notes: Product decisions and caller inventory are complete. Reviewed fixtures
were used to reconstruct a legacy-style comparison. This is directional
evidence, not a historical production network capture.

### Reviewed-fixture measurement — 2026-12-04

The measurement used the 13 JSON fixtures marked `reviewed: true` in
`server/gameplay-references/single-turn`, with CSW2024 as the primary Manual Board dictionary. A
selected NWL2023 case was included where the board was valid for that list.

| Fixture | Dictionary | Board tiles | Legacy rows | Summary rows | All legal placements | Legacy bytes | Summary bytes | Summary time |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| `nidjosp` | CSW2024 | 0 | 25 | 10 | 586 | 10.3 KB | 9.5 KB | 28 ms |
| `sinuose` | CSW2024 | 23 | 175 | 10 | 16,915 | 93.7 KB | 13.8 KB | 565 ms |
| `sinuose` | NWL2023 | 23 | 175 | 10 | 12,241 | 94.7 KB | 13.3 KB | 382 ms |
| `wigare` | CSW2024 | 77 | 159 | 10 | 14,242 | 83.7 KB | 15.4 KB | 171 ms |
| `gkiaie` | CSW2024 | 71 | 139 | 10 | 8,572 | 69.9 KB | 13.6 KB | 84 ms |

The legacy row and byte columns are local estimates produced by the previous
flat suggestion mode against the same fixture, not a captured old deployment.
The summary rows are capped at 10, while the engine still evaluates every
legal placement so it can find each word's best placement and count.

Interpretation: the largest reviewed case reduces visible rows by about 94%
and the estimated summary body by about 85%. The remaining performance work
should focus on move-generation time if that server cost becomes noticeable.

### Actual local API verification — 2026-12-04

- `nidjosp` / CSW2024: 10 summary groups, 586 total placements, 18.9 KB API
  response.
- `sinuose` / CSW2024: 10 summary groups, 16,915 total placements, 26.8 KB
  API response, and 529.6 ms server timing.
- `wigare` / CSW2024: 10 summary groups, 14,242 total placements, 28.3 KB
  API response, and 148.4 ms server timing.
- `sinuose` detail for `UNSONSIE`: 4 placements, 2.6 KB response, and no rank
  field in any child placement.

The responsive source audit confirms that both parent and child tables are
inside `overflow-x-auto` containers, while their surrounding cards use
`min-w-0`. Headless Chrome verification also passed at phone, tablet, and
desktop sizes.

## Phase 1 — Engine grouping and shared types

Status: Implemented

Started: 2026-12-04

Completed: 2026-12-04

Objective: add pure grouping logic without changing scoring or legality rules.

Progress units:

- 1A: add shared summary and placement response types.
- 1B: add deterministic placement identity including blank usage.
- 1C: group generated moves by dictionary and complete word.
- 1D: select each group's best move using the existing comparison function.
- 1E: add pure tests for grouping, counts, ties, blanks, and dictionary
  separation.

Acceptance criteria:

- The existing recommendation remains unchanged for existing fixtures.
- Every returned group has exactly one best placement.
- Placement counts include all legal placements in the requested dictionary.
- Same visible word remains a single parent group.
- Blank variants do not overwrite each other accidentally.
- Existing move-generation and scoring tests remain green.

Notes: Summary grouping, deterministic word-group ranking, shared response
types, and blank-aware placement identity are implemented and covered by
server and client tests.

## Phase 2 — Stateless summary/detail API

Status: Implemented

Started: 2026-12-04

Completed: 2026-12-04

Objective: expose summary and one-word detail requests without server sessions.

Progress units:

- 2A: make `/api/analyze` return the summary contract.
- 2B: add the placement-detail request validation and handler.
- 2C: update `/api/analyze-image` to return summary data after OCR.
- 2D: support parent-level coordinate filtering through a summary request.
- 2E: add route tests for summary, detail, invalid word, missing dictionary,
  and dictionary-warning continuation.

Acceptance criteria:

- Initial payload contains only summary groups, not every placement.
- Detail requests return only the selected dictionary and word.
- Detail responses contain every matching placement and no rank field.
- A screenshot detail request never re-runs OCR.
- Stale or invalid selected-word requests return clear errors.
- Server timing and response-byte headers remain available.

Notes: `/api/analyze` now returns summary groups. `/api/analyze/placements`
returns one selected word's complete placement list. Image analysis reuses the
recognized board and rack for later detail requests.

## Phase 3 — Shared results UI

Status: Implemented

Started: 2026-12-04

Completed: 2026-12-04

Objective: replace the flat placement table with parent and child levels.

Progress units:

- 3A: add shared summary/detail request helpers and state types.
- 3B: split `SuggestionList` into parent-group and child-placement rendering.
- 3C: implement active-level sorting and filtering.
- 3D: implement expand, collapse, loading, empty, and error states.
- 3E: preserve board preview callbacks for best and child placements.

Acceptance criteria:

- Parent rows show one row per word and stable rank.
- Expanding a row loads its placements only once per active word state.
- Child rows have no rank numbers.
- Sorting a child table does not reorder parent groups.
- Parent filters do not accidentally inspect only the best placement.
- Mobile users can expand and collapse without horizontal page overflow.

Notes: Shared group/detail rendering is live in analyzer Results and ongoing
game analysis. The local browser check verified one row per word, one lazy
detail request, unranked child rows, active-level controls, and collapse.

## Phase 4 — Flow integration

Status: Implemented

Started: 2026-12-04

Completed: 2026-12-04

Objective: apply the shared results behavior to every live analyzer caller.

Progress units:

- 4A: integrate Manual Analyzer and `/analyzer/results`.
- 4B: integrate screenshot Results using the recognized board and rack.
- 4C: integrate ongoing-game `GameAnalysisPanel`.
- 4D: reset summary/detail state when rack, board, or turn changes.
- 4E: verify Reference Games and completed history remain unchanged.

Acceptance criteria:

- Manual, screenshot, and ongoing-game analysis show identical grouping rules.
- A selected move still previews on the correct board.
- Live rack updates do not retain stale expanded placements.
- Completed games and Reference Games do not call the new detail flow.
- Dictionary comparison indicators remain correct.

Notes: Manual Results, screenshot Results, and `GameAnalysisPanel` use the
same lazy placement loader and summary filter request. Reference Games and
completed history were not changed.

## Phase 5 — Performance and edge cases

Status: Implemented

Started: 2026-12-04

Completed: 2026-12-04

Objective: verify that the new response shape solves the original problem.

Progress units:

- 5A: compare initial payload bytes and DOM rows with the current baseline.
- 5B: measure summary and detail server timings on large occupied boards.
- 5C: test repeated expansion, collapse, filter, and sort interactions.
- 5D: test blank-tile variants and duplicate word placements.
- 5E: test narrow mobile, tablet, and desktop layouts.

Acceptance criteria:

- Initial DOM rows are bounded by the top 10 groups per dictionary.
- Initial payload does not contain all placements for every word.
- Detail payload contains all placements only for the selected word.
- No duplicate React keys or incorrect blank-tile previews occur.
- No regressions in typecheck, test, client build, or server build.

Notes: Reviewed fixtures show the largest legacy-style result at 175 rows and
about 94 KB versus 10 summary rows and about 14 KB. Headless Chrome verified
phone, tablet, and desktop layouts with no page overflow.

Responsive verification matrix:

| Viewport | Initial parent rows | Page overflow | Expanded child rows | Child rank column | Collapse |
|---|---:|---|---:|---|---|
| 390x844 phone | 20 | No | 15 | No | Pass |
| 768x1024 tablet | 20 | No | 15 | No | Pass |
| 1440x900 desktop | 20 | No | 15 | No | Pass |

## Phase 6 — Documentation and release verification

Status: Implemented

Started: 2026-12-04

Completed: 2026-12-04

Objective: close the feature with durable documentation and evidence.

Progress units:

- 6A: update the analyzer README and current workflow description.
- 6B: update the filter contract for active parent/child scopes.
- 6C: update the analyzer performance phase log.
- 6D: update the API and screenshot-analysis documentation.
- 6E: record implementation dates, tests, measurements, and known limitations.

Acceptance criteria:

- This PRD has a final status and dates for every completed phase.
- Documentation no longer describes flat top-five-per-length results as the
  current product behavior.
- API examples match the shipped summary/detail response types.
- A future contributor can identify pending work from the phase table alone.

Notes: The PRD, targeted-filter guide, performance log, analyzer README, API
documentation, OCR documentation, and implementation log are updated.

## Documentation update map

| Document | Required update |
|---|---|
| `docs/README.MD` | Replace flat top-five wording with grouped top-10 behavior. |
| `docs/targeted-results-filter.md` | Document active parent/child filtering. |
| `docs/analyzer-performance-phases.md` | Add the grouped-results phase and metrics. |
| `docs/1-plans/highest-scoring-engine-brainstorm.md` | Update ranking semantics. |
| `docs/real-gemini-analyzer.md` | Document summary response after OCR. |
| `docs/API.md` | Add summary and placement-detail contracts if maintained there. |
| `docs/analyzer-implementation-log.md` | Record each completed implementation unit. |

## Change log

- 2026-12-04: Created this PRD on the dedicated local branch.
- 2026-12-04: Implemented the summary/detail contracts, grouped move engine,
  lazy placement endpoint, shared UI, active-level controls, and caller
  integration. No remote branch was created or pushed.
- 2026-12-04: Completed reviewed-fixture API measurements and automated
  responsive verification at phone, tablet, and desktop viewport sizes.
