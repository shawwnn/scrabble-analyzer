# Hint training implementation phases

Branch `feature/hint-training` · Planning baseline `bb637c0` · Groups A–H complete. Paused for review before I.
Use [the decision log](../hint-training-decisions.md) for D1–D26. D26 settles the older Q4 row.
Leave that document unchanged. Record future phase results here or in the corresponding local commit.

## Execution rules

- Each group delivers one independently verifiable outcome. Approve one group at a time, starting with A.
- Within the approved group, verify and commit each phase locally, then continue automatically.
- Stop at every group boundary, even if all checks pass. Report IDs, local hashes, changes, tests and open issues.
- Wait for explicit approval before the next group. Pause earlier for unresolved blockers or major decisions.
- Never push, merge or deploy as part of this plan. Preserve unrelated edits and existing board behavior.
- Budgets below estimate added plus deleted source and test lines together. Aim below 50, never exceed 50.
- Limit each changed line to 120 characters, including docs. A zero budget means inspection or documentation only.
- Before coding, split oversized work into numbered children such as B3.1 and B3.2. Give each its own check.
  The parent only summarizes. Keep behavior with its tests. Avoid compressed code or unrelated formatting.
- Reuse existing helpers. Keep selection, scoring and presentation independently testable. Avoid duplicate searches.
- Stage only intended files, including new tests. Check staged line widths, `git diff --cached --numstat`
  and `git diff --cached --check`. Run focused Vitest tests on each code change and typecheck shared contracts.
- Record each phase ID, outcome, actual checks and limitations in its commit. Fix failures before moving on.
- Update the [board action map](../mobile-board-action-map.md) with each control change in the same commit.
  Include stable IDs, icon, surface, states, nested actions and return path. Preserve the board and rack order.

## A — Rank the initial Analyze results

Start from the current unfiltered summary. Deliver a tested selector independent of UI and network calls.

- [x] A1 (30) Read dictionary groups once. Test primary duplication and a single dictionary response.
- [x] A2 (40) Keep each word’s best placement and dictionary names. Test duplicates and differing scores.
- [x] A3 (40) Rank by points with stable ties. Test three unique words, tied third and unchanged input.
- [x] A4 (35) Derive the cutoff and empty state. Test zero, one and two words and returned dictionary labels.

Exit when both modes can consume the same selector without hardcoded dictionaries or another lookup.
A label describes returned results. A partial summary cannot prove dictionary exclusion.

### Group A verification record

Use [selectHintCandidates](../../client/lib/hint-candidates.ts) with the original unfiltered Analyze response.
The selector performs no I/O. It returns ranked candidates with move, dictionaries and optional label.
An empty list has a null cutoff. Otherwise the cutoff is the last selected score, including for one or two words.
Check must use the cutoff even if later clues narrow the list. Move objects belong to Analyze. Treat them as read-only.

| Phase | Code and test lines | Focused tests passed | Evidence |
| --- | ---: | ---: | --- |
| A1 | 39 | 5 | Shared comparison fallback without importing UI or duplicating the primary section. |
| A2 | 42 | 6 | Combined grouped and fallback moves and preserved dictionary names. |
| A3 | 43 | 29 | Reused Analyze tie ordering. Reversing dictionaries preserved rank and left input unchanged. |
| A4 | 37 | 31 | Verified empty results, short lists, cutoff and labels for both dictionaries. |

Counts are cumulative test runs per phase. Each phase passed typecheck, staged width and whitespace checks.
Rerun the final coverage with the following commands.

```sh
pnpm vitest --run client/lib/hint-candidates.spec.ts client/lib/suggestion-groups.spec.ts server/lib/moves.test.ts
pnpm typecheck
```

No controls or requests changed. Group C still needs to establish legality for attempts outside the summary.

## B — Generate adaptive clues

Depends on A. Deliver a deterministic sequence using D26 and the original board. Test a near miss per category.

- [x] B1 (40) Derive board region and direction. Exclude ambiguous single tiles and obvious opening clues.
- [x] B2 (40) Identify newly covered premiums. Test reused squares and blanks on letter bonuses.
- [x] B3 (40) Detect multiple words and parallel plays. Verify geometry before claiming adjacency.
- [x] B4 (40) Detect hooks. Distinguish extending a word from merely crossing it.
- [x] B5 (40) Derive word length, rack letters and bingo. Test existing letters, blanks and a short rack.
- B6 — Adaptive selection
  - [x] B6.1 (40) Select by shared support. Verify the entire sequence describes a common placement.
  - [x] B6.2 (40) Combine categories from strategy through word detail. Check deterministic progression.
- B7 — Limits and verification
  - [x] B7.1 (40) Cap at four and recap unlocked clues. Verify short sequences and empty results.
  - [x] B7.2 (40) Feed real Analyze output through selection. Verify cutoff, consistency and spoiler boundaries.
  - [x] B7.3 (35) Exclude clue templates containing an answer as a standalone word. Test collisions.

Exit when clues stay consistent, reveal no coordinates or answer and leave the original cutoff unchanged.

### Group B verification record

Pass the original board and Group A candidates to [buildHintClues](../../client/lib/hint-clues.ts).
No new request or mutable session is needed. Use advanceHint only for a deliberate tap, starting at zero.
Store the returned unlocked count per challenge in Group D. Check and Analyze must leave it alone.

The initial policy considers tactics and board location before word details. Within each tier it prefers the
clue supported by the most remaining moves. Ties follow candidate rank and clue order. Each chosen clue narrows
the pool permanently for that sequence. The score cutoff still comes from the full Group A selection.
Board premiums exclude the center star. Word detail skips lengths below four. A rack clue favors a high-value
nonblank tile when multiple tiles were played and some rack tiles remain. These are tunable coaching choices.

| Phase | Code and test lines | Tests passed | Evidence |
| --- | ---: | ---: | --- |
| B1 | 44 | 8 | Split regions, ambiguous direction and opening geometry. |
| B2 | 30 | 10 | Blank tiles, duplicate bonuses and reused squares. |
| B3 | 36 | 12 | Horizontal and vertical adjacency, gaps and opposite sides. |
| B4 | 28 | 14 | Word extensions in either axis and a false crossing. |
| B5 | 33 | 17 | Whole word length, rack provenance and bingo flag. |
| B6.1 | 42 | 19 | Shared support, consistent narrowing and duplicate suppression. |
| B6.2 | 36 | 21 | Deterministic category selection and progression. |
| B7.1 | 32 | 24 | Recap after four, two or zero available clues. |
| B7.2 | 37 | 50 | Real engine with an in-memory dictionary. Input and cutoff unchanged. |
| B7.3 | 20 | 52 | Suppress standalone answer words in fixed text, including PLAY and WORD. |

Counts are per run. The final five suites include the candidate, clue, engine integration, grouping and move tests.
All phase commits passed staged width, size and whitespace checks. Final commands passed locally.

```sh
pnpm vitest --run client/lib/hint- client/lib/suggestion-groups.spec.ts server/lib/moves.test.ts
pnpm typecheck
```

A playable position can have zero safe clues. The mobile review should distinguish that case from zero legal
moves. No attempt validation, storage, gestures or visible controls were added in Group B.

## C — Evaluate an unaided attempt

Depends on A. Deliver a standalone check against the original position, independent of hint progress.

- [x] C1 (0) Trace game-data validateMove and dictionary evidence. Document what proves a legal attempt.
- C2 — Filter existing Analyze evidence and reuse the board scorer.
  - [x] C2.1 (45) Project playable words once per dictionary from the original search. Exclude filtered searches.
  - [x] C2.2 (45) Validate draft squares and rack inventory. Verify geometry, blanks and points.
  - [x] C2.3 (45) Require a single active dictionary to cover every formed word. Handle missing evidence.
  - [x] C2.4 (40) Verify real generated words outside the shortlist and invalid alternatives. Measure payload.
- [x] C3 (35) Compare the actual score to the cutoff. Test 35 vs 43, tied third, success and no results.
- [x] C4 (30) Verify checking before clue one and after recap never advances hints or submits a move.

Exit only with evidence of legality. Board geometry and a score alone cannot establish dictionary validity.
If existing data cannot verify an attempt, pause at C1 for a decision before adding any query or claiming success.

### C1 — Legality evidence and decision

**Finding** — The current summary cannot verify every attempt. C1 paused for approval.

- [Client validateMove](../../client/lib/game-data.ts) checks shape, connection and formed words, then scores them.
  Its valid status does not establish dictionary membership or prove that the tiles came from the original rack.
- [Game submission](../../server/routes/games.ts) separately checks words on the server. Check must never submit.
  [The game helper](../../server/lib/dictionary.ts) allows different dictionaries for different words. Analyze
  generates a complete move in one dictionary at a time. Follow Analyze’s active dictionaries for Hint.
- [Analyze](../../server/lib/analyze.ts) already generates legal placements once per dictionary before ranking.
  [The route](../../server/routes/analyze.ts) returns ten word groups per dictionary at most and up to 50
  Foresight candidates for the primary dictionary. An omitted word may still be legal. A match on the main
  word alone cannot prove that a different placement forms valid crosswords.

**Local reproduction** — Use an empty board, rack TRAINER and no blanks. Place each word horizontally starting
at the center. Compare client validateMove with each bundled dictionary's isWord and the unfiltered summary.

| Attempt | Client status | Points | CSW2024 | NWL2023 | In groups or primary Foresight list |
| --- | --- | ---: | --- | --- | --- |
| RAIN | valid | 8 | yes | yes | no |
| RIAN | valid | 8 | no | no | no |

CSW returned 10 of 136 unique words and NWL returned 10 of 109. Neither omission proves invalidity.

**Approved decision** — Include a compact set of playable words per active dictionary in the original unfiltered
Analyze response. Collect main words and crosswords from the existing generated moves before truncation.
Do not regenerate moves, download a full dictionary, expose the list in the UI or issue another request.
Verify the draft uses the original rack, including blanks, and only empty squares. Validate geometry and score.
Require every formed word to be present together in at least one active dictionary's set. Keep the original
top-three scoring rule. Missing or stale evidence must never count as success or as proof of an invalid word.

**Cost check** — Locally used analyzeBoard with includeAllMoves for measurement only. Deduplicated and sorted
each dictionary's main words and crosswords, serialized both arrays keyed by dictionary and measured gzip size.
These are standalone samples on an empty board, not production response sizes or worst-case bounds.

| Rack | Extra JSON bytes | Gzip bytes |
| --- | ---: | ---: |
| TRAINER | 1,691 | 375 |
| TRAIN?? | 69,490 | 21,303 |

### C2 — Verification against the shared response

[The Analyze route](../../server/routes/analyze.ts) references the original generated placements in memory.
Only distinct sorted main and cross words travel in playableWords, once per active dictionary. A filtered
response omits the field. Check does not run another search. Keep the lists out of saved hint progress.

[The route regression](../../server/routes/hint-attempt.test.ts) passes the same serialized TRAINER result
to both checks. RAIN scores 8 and RIAN is rejected. No leaderboard entry is needed for RAIN.

Measured local serialized responses for an empty board and both dictionaries. For each run remove only
playableWords and compare JSON byte lengths before and after, then repeat using Node gzipSync on each body.

| Rack | JSON before | JSON after | Additional JSON | Additional gzip |
| --- | ---: | ---: | ---: | ---: |
| TRAINER | 51,771 | 53,479 | 1,708 | 431 |
| TRAIN?? | 59,374 | 128,881 | 69,507 | 21,850 |

The two-blank sample more than doubles raw bytes. These are local size comparisons. Confirm actual compression,
latency and memory use on a phone in Group E. No mobile performance claim follows from these samples.

### Group C verification record

[checkHintAttempt](../../client/lib/hint-attempt.ts) takes the current original unfiltered Analyze response
and tentative PlacedTile entries. Each assigned blank needs its chosen letter and blank flag. This pure check
has no clue counter, turn submission or fetch dependency. Group D must supply the matching position and discard
stale responses. Group F will display the result in the existing strip. No player controls changed in Group C.

| Result | Meaning |
| --- | --- |
| empty / invalid | No tiles, an invalid placement, unavailable tiles or words that fail the active dictionaries. |
| unverified | Evidence is missing. Do not infer that the word is invalid. |
| no-plays | All active dictionaries returned empty evidence and no ranked word. |
| short | Exact point gap to the last qualifying score. Use “target” for fewer than three candidates. |
| success | The actual placement score meets or beats the cutoff. This makes no claim about exact rank. |

| Phase | Code and test lines | Tests passed | Evidence |
| --- | ---: | ---: | --- |
| C1 | 0 | Local probe | Same score, different dictionary validity. See reproduction above. |
| C2.1 | 30 | 36 | Actual route, deduplication, active dictionaries and filtered query exclusion. |
| C2.2 | 41 | 4 | Inventory, occupied squares, bounds, geometry, blank scoring and unchanged rack. |
| C2.3 | 44 | 6 | Main and cross words must pass together. Missing evidence is distinct from invalidity. |
| C2.4 | 20 | 5 | One real Analyze response for both RAIN and RIAN. Size measurements above. |
| C3 | 26 | 12 | Exact gap, singular wording, tied cutoff, higher score, zero and no results. |
| C4 | 45 | 75 | Unaided attempt, recap, preserved inputs, qualifying score and incomplete empty evidence. |

Counts are per run. Final verification covered nine files, typechecking and the staged change limits.

```sh
pnpm vitest --run client/lib/hint- client/lib/game-data.spec.ts client/lib/analyzer-results.spec.ts \
  server/routes/hint-attempt.test.ts server/routes/analyze.test.ts server/lib/moves.test.ts
pnpm typecheck
```

## D — Share Analyze work and preserve progress

Depends on A–C. Deliver shared request and state logic without changing visible controls.

- D1 — Shared initial options
  - [x] D1.1 (25) Create the initial request builder. Verify dictionaries and overrides.
  - [x] D1.2 (30) Use it for Manual Board and Game. Verify matching request options.
- [x] D2 (45) Separate lookup from result display. Test concurrent requests and cache hits.
- [x] D3 (40) Guard cache invalidation, failed requests and override isolation.
- D4 — Challenge identity and lifecycle
  - [x] D4.1 (40) Scope progress by canonical request and turn. Reject stale completions.
  - [x] D4.2a (35) Verify successful stale responses, retry and override changes.
  - [x] D4.2b (45) Connect Hint and Check. Verify simultaneous actions and stale drafts.
- D5 — Restore progress
  - [x] D5.1 (40) Bound and validate session storage. Test corruption, isolation and denied access.
  - [x] D5.2 (40) Connect progress to the session. Verify refresh, changes and reset.
- D6 — Manual rack origin
  - [x] D6.1 (45) Track rack origin through editor operations without altering placement behavior.
  - [x] D6.2 (45) Derive the source board, physical rack and pending tiles. Verify blank identity and undo.
- [x] D7 (40) Verify nonconflicting edits retain drafts and update the challenge.
- D8 — Game and parity
  - [x] D8.1 (40) Adapt Game pending tiles and committed board with the existing rack helper.
- D8.2 — Match visible Analyze and hidden sessions.
  - [x] D8.2a (35) Share a turn and position key with the Game results cache. Verify late cache completion.
  - [x] D8.2b (45) Check both modes with the same lifecycle tests and verify one initial search.

Exit when both modes pass the same lifecycle tests and a matching position requires one initial Analyze search.

### Group D verification and integration notes

[Initial Analyze](../../client/lib/initial-analysis.ts) now owns request defaults and warmup for both modes.
[HintSession](../../client/lib/hint-session.ts) uses the same loader and cache. A matching search can be
pending or complete. Manual and Game keep their existing visible Analyze flows until Group F wires controls.

| Phase | Source and test lines | Local commit | Verified outcome |
| --- | ---: | --- | --- |
| D1.1 | 25 | d120cb7 | Initial dictionaries and explicit overrides. |
| D1.2 | 28 | 37bed03 | Common Manual, Game and Game Foresight request options. |
| D2 | 30 | d0af0d4 | Concurrent warmup and search reuse independent of display. |
| D3 | 39 | a276800 | Retry and stale cache protection. |
| D4.1 | 50 | 945ad90 | Turn and position identity, obsolete errors. |
| D4.2a | 35 | 903d39b | Stale success, retry, dictionary override and detachment. |
| D4.2b | 38 | aa64bf5 | One clue for overlapping taps, no stale draft feedback. |
| D5.1 | 48 | 5af97d1 | Browser storage fallback and malformed counts. |
| D5.2 | 41 | f1edc22 | Simulated refresh, shuffle and challenge isolation. |
| D6.1 | 34 | 66c3eac | Rack marker survives move and assigned blank, disappears in JSON. |
| D6.2 | 40 | 7253b8b | Physical rack, blank, undo and full rack attempt. |
| D7 | 33 | fae17d8 | TRAIN stays tentative after a permanent S changes the original board. |
| D8.1 | 34 | 57819c0 | Live Game board, pending blank and physical rack. |
| D8.2a | 29 | e50b5c0 | Full Game cache identity and late response after replacement. |
| D8.2b | 43 | This commit | All three first actions in both modes, one API call and explicit clear. |

Final local run passed 143 tests in 18 files plus typecheck. Each commit passed the size and whitespace checks.

```sh
pnpm vitest --run client/lib/hint- client/lib/initial-analysis.spec.ts client/lib/shared-analysis-cache.spec.ts \
  client/lib/game-rack.spec.ts client/lib/game-hint-position.spec.ts client/lib/manual- client/lib/game-data.spec.ts \
  client/lib/analyzer-results.spec.ts server/routes/hint-attempt.test.ts server/routes/analyze.test.ts \
  server/lib/moves.test.ts
pnpm typecheck
```

**Group F wiring checklist**

- Keep one session per board. Use a stable, distinct player and board scope for same-tab sessionStorage.
  Only the position key (including board, rack, turn and request options) and count persist. Clues regenerate.
  A reload still needs the original position supplied by the board. Progress storage does not restore a board.
- Feed [manualHintPosition](../../client/lib/manual-hint-position.ts) the editor state before projection.
  Pass its source position to Analyze during a training attempt, even with an empty visible rack.
  An overfull reconstructed rack returns null. Resolve the message in the mobile review.
- Feed [gameHintPosition](../../client/lib/game-hint-position.ts) the live turn key, committed board, working
  rack and pending tiles. Share any accepted dictionary override for this position only.
- Update the session on draft and position changes. Ignore null completions. Use update(null) to detach
  and reset() to discard the challenge deliberately. Preserve error and override dialogs.
- The tests exercise data adapters and sessions with a mocked Analyze call. Verify real browser requests,
  reloading, preview return paths and timing in Group F. No new buttons or action nesting were introduced.

## E — Inspect mobile and agree on controls

Depends on D. Deliver a documented layout decision before UI changes. Stop for user input on conflicts.

- [x] E1 (0) Inspect both phone boards, status strips, action bars and preview arrows at narrow widths.
- [x] E2 (0) Show overlap risks and settle Q7–Q11, including access, cancellation and accessible alternatives.
- [x] E3 (0) Record approved layouts, status priority, error messages and tablet checks in the phase record.

Exit when the user has resolved layout conflicts. Leave desktop unchanged.

### E1 — Existing mobile layout audit

Inspected the local Vite build at 0409d6a in headless Chrome with touch emulation and an isolated guest profile.
Loaded TRAINER in Manual Board and a practice game. Opened Analyze, selected the 66-point TRAINER and cycled
to placement 2 of 14. No UI or user game was edited. These are CSS pixels in the existing layout.

| Width | Manual action row | Game action row | Manual strip | Game strip before preview |
| ---: | ---: | ---: | ---: | ---: |
| 320 | 296 | 280 | 304 × 28 | 304 × 44 |
| 360 | 336 | 320 | 344 × 28 | 344 × 44 |
| 375 | 343 | 335 | 359 × 28 | 359 × 44 |
| 390 | 358 | 350 | 374 × 28 | 374 × 44 |
| 430 | 398 | 390 | 414 × 28 | 414 × 44 |
| 768 | 576 | 576 | 640 × 28 | 696 × 44 |
| 1024 | Sidebar | 576 | 312 × 28 | 696 × 44 |

- No page-level horizontal overflow in 14 ready and 12 preview samples. This does not test a sixth button.
- With TRAINER at 360 px, Manual uses 40/40/120/80/40 plus four 4 px gaps. Game uses 40/40/144/40/40.
  At 375 px the Game icons grow to 48 px and gaps to 8 px. A sixth equal icon would leave 55 px for Submit
  or Draw. At 361 px the same calculation leaves 41 px. Submit text alone measured 47 px there.
- Both preview strips use 124 px for the arrows and count. At 360 px the strip is 344 px before padding.
  “Try forming multiple words in one play.” measured 223 px at preview weight. Four sample clues measured
  717 px together. The existing single-line text would truncate. Preserve navigation and allow a recap to wrap.
- At 320 × 568 and 375 × 667 the Game action row starts below the viewport. Scrolling it into the center
  placed the top strip at y = −179 and −143 respectively. A five-second result there can be missed entirely.
  Manual's sticky action row was visible in both samples. Game has an existing turn caption below its buttons.
- Manual switches to a sidebar at 1024 px. Game keeps its compact controls through 1279 px. See E2.16.

### E1 — Local transfer observation

Chrome reported no content encoding for the local Vite responses. Two warmed TRAINER requests transferred
53,479 bytes each and took 114 and 102 ms through body read. TRAIN?? transferred 128,881 bytes in 8,433 ms.
JSON parsing took 0.4 and 1.6 ms respectively. These are loopback observations, not phone timings. They do
not isolate move generation from network or serialization. Show loading immediately and time feedback from
its arrival. Physical phone memory, deployed compression and latency remain unverified.

### E2 — Confirmed mobile layout decisions

- E2.1 — Option B. Move Foresight into the board actions menu in both compact action bars. Preserve its
  telescope icon, action ID, selected mode, eligibility, busy state and return path. Keep five direct actions.
  Manual order is Menu, Load JSON, Hint, Analyze or Results, Tile Bag. Game order on a ready user turn is
  Menu, Hint, Analyze or Results, Submit or Draw, Tile Bag. Preserve existing setup and turn restrictions.
- E2.2 — Reuse the relocated indicator for hints. While showing a clue, hide placement arrows and the placement
  counter. Keep the selected placement and navigation state available when returning to the preview.
  Check feedback still lasts five seconds and restores the applicable label under D18.
- E2.3 — Keep clue text concise. Allow horizontal swiping to read long text if it overflows. Do not require
  a swipe to understand a typical clue. Check text sizing at 320 px and with larger accessibility text.
- E2.4 — Permanently place Manual Board’s PlacementCycler and Game’s LastMoveIndicator immediately above
  their respective horizontal button rows in the compact layout, even when Hint is inactive. Each board
  gets one indicator in the same bottom-sticky container as the buttons. Remove its former above-board
  copy in that layout. Keep the board first and the rack directly below the board.
- Preserve the Game instruction below the buttons. Never replace it with hints or Check feedback.
  Keep the indicator in place during scrolling, including normal status, preview, Hint and Check.
  This supersedes the original above-board location in D5 and D18 for compact layouts only.
- Implementation note: Manual already opts into sticky positioning. Game currently uses the nonsticky
  default. Enable the shared sticky container for Game and check its effect on instruction wrapping.
- E2.5 — Show each individual hint for five seconds in the sticky indicator. Gently fade in a subtle
  background tint and slight elevation, then fade them out. Restore the normal appearance and current
  status or preview, including its arrows, by the five-second mark. Keep the text legible in both light
  and dark modes. Do not move the board or buttons. Dismissing the message preserves unlocked clues.
- Approved timing for Group F. Start when the clue arrives. Fade in over 400 ms, hold for 4,100 ms and
  fade out over 500 ms. Restart for a newer clue and cancel stale timers. Use theme-aware foreground
  and accent colors. With reduced motion, skip the fades but keep the tint and five-second duration.
- E2.6 — After the last available clue, tapping Hint again opens the full recap. Keep the list open until
  the player dismisses it. The five-second timer applies only to individual clues and Check feedback.
  Dismissing the recap preserves progress. The next tap reopens the same list for the same challenge.
- E2.7 — Reconfirmed D19–D21 for both boards. On mobile and tablet, hold Hint for two seconds to Check.
  A completed hold checks once. Release must never advance a clue or open the recap. On desktop use a
  separate Check button. Check works before the first clue and after the last without consuming a hint.
- E2.8 — A quick tap requests a hint. Once a hold begins, releasing before two seconds cancels it.
  Do not reveal a clue, open the recap or run Check. Keep the current indicator and hint progress intact.
- E2.9 — Q10 resolved. Use the sticky indicator for five seconds, then restore the current label.
  Use subtle amber for warnings, green for success and the theme accent for hints. Keep the message
  legible in both themes without relying on color alone. These messages never advance hint progress.

| Situation | Indicator text |
| --- | --- |
| No tiles placed | Place a move first. |
| Invalid placement | Check your tile placement. |
| Invalid word | One or more words are invalid. |
| Unassigned blank | Assign your blank tile first. |
| Dictionary evidence unavailable | Unable to verify this move. |
| No playable moves | No playable words found. |
| Playable moves but no safe clues to show | No further hints available. |

- If clues were unlocked, E2.6 takes priority after the last clue. Reopen the full recap.
- E2.10 — Approved the light and dark indicator preview. Each triple below lists fill, border and text/icon
  in that order. Match the Hint button to the hint colors. Keep the normal turn instruction unchanged.

| State | Icon | Light mode | Dark mode |
| --- | --- | --- | --- |
| Normal | Clock | `#F1F6F5 #DDE5EE #141A29` | `#232323 #343434 #F5F5F5` |
| Hint | Lightbulb | `#D7F7EF #59BBA9 #075F53` | `#263311 #789C29 #D3FC77` |
| Warning | Triangle alert | `#FFF3D3 #E6B351 #82420A` | `#36290E #A77924 #FFDA82` |
| Success | Circle check | `#DCF8E2 #6BCC8E #135D32` | `#103524 #348E62 #83EDB1` |

- For the temporary emphasis, use a soft shadow with 3 px vertical offset, 10 px blur and 23% border color.
- E2.11 — Q9 resolved. Include Hint and Check on Manual Board, your live turn and the opponent’s live turn.
  Follow existing Analyze eligibility and dictionary rules. Hide training controls on historical turns and
  completed games until Group I. Preserve existing read-only restrictions.
- On the opponent’s turn use only the matched letters entered for that turn, including pending tiles.
  Never assume hidden letters or borrow the user's rack. For example, entering JOIN means the challenge
  uses those four tiles. Preserve Type tiles and the normal observed-play confirmation and inventory rules.
  See [ongoing game rack rules](../ongoing-game-analysis-rack-source-of-truth.md).
- Planning only. In Group F update the mobile action map alongside the control and menu changes.

### E2.12 — Approved opponent row

- Checked a guest practice game in Chrome at 320, 360, 361, 375, 390, 430 and 768 px. The current five
  buttons fit without page overflow. At 361 px, entering JOIN enabled Analyze and kept Type tiles visible.
  Submit stayed disabled until placement. The row measured 321 px before and after entry.
- Adding another 48 px button and 8 px gap would shrink Submit from 97 to 41 px. Its text measured 47 px.
  This is a projection using current spacing. No controls changed.
- Keep Menu, Hint, Analyze or Results, primary action and Tile Bag in fixed positions.
  With no matched tiles, disable Hint and Analyze and show Type tiles as the primary action.
  With matched tiles, follow Analyze eligibility and show Submit with its existing validation rules.
  Keep Type tiles in Menu for corrections. Count pending tiles so placing the last tile keeps Submit visible.

### E2.13 — Q7 resolved, option A

- Closing Tile Bag, Menu or Analyze leaves progress unchanged for the same challenge. The next Hint tap
  advances to the next available clue. After the last clue, every tap reopens the full recap per E2.6.
- In Group F, verify on both boards that leaving after clue 2 and returning shows clue 3 on the next tap
  when available. Repeat at the limit and confirm the recap opens. Preserve the D16 reset rules.

### E2.14 — Q11 access, option A

- Anyone who can use Hint on mobile or tablet can hold it for two seconds to Check, including guests.
  Keep the gesture unadvertised with no visible instructions. Do not add a sign-in or account restriction.
  Preserve E2.11 eligibility and the dedicated desktop Check button.
- In F1, verify that guests and signed-in players can both Check before revealing any clue.

### E2.15 — Q11 resolved for this release

- On mobile and tablet, tap Hint for a clue or hold it for two seconds to Check. Keep the gesture hidden.
  Desktop retains separate Hint and Check buttons with keyboard access.
- Deferred follow-up. Revisit a way to Check without holding for keyboard and screen reader users on
  compact layouts. Until then, players unable to hold Hint may be unable to Check on those layouts.

### E2.16 — Check follows the visible layout

- Use the existing action bar layout on each board, including after rotation or resizing. Throughout this
  plan, mobile and tablet refer to compact controls. Desktop refers to the layout with separate buttons.
  Preserve the existing breakpoints. Device type and touch support do not determine the Check control.
- Verified the board pages pass `lg` for Manual and `xl` for Game to MobileBoardActionBar. Its visibility
  classes use Tailwind's 1024 px and 1280 px breakpoints. The middle range intentionally differs by board.

| Viewport width in CSS pixels | Manual Board | Game Mode on either live turn |
| --- | --- | --- |
| Below 1024 | Hold Hint for two seconds | Hold Hint for two seconds |
| 1024–1279 | Separate Check button | Hold Hint for two seconds |
| 1280 and above | Separate Check button | Separate Check button |

### E3 — Implementation handoff

- Q7. Keep progress when panels close (E2.13). At the limit, a tap opens the recap until dismissed.
  A completed hold always requests Check, even at the limit (E2.6–E2.8).
- Q8. Use the five actions for the current board and turn (E2.1 and E2.12). Keep the sticky strip above
  the row and the Game instruction below it (E2.2–E2.4). A new clue or Check result replaces prior
  feedback, preview arrows and normal text for five seconds. Restore the current preview with its arrows
  or the current status. Discard obsolete results and timers when the challenge changes.
- Q9. Apply E2.11 to Manual and both live turns. Keep replay work in Group I.
- Q10. Use D17 for scored attempts and the E2.9 messages for warnings and empty results. Use the E2.10
  palette and E2.5 timing. Check feedback never unlocks a clue.
- Q11. Follow E2.14–E2.16 for access and layout. The alternative to holding Hint remains deferred.
- F5 and G verification. Test 1023, 1024, 1279 and 1280 CSS px on both boards. Rotate or resize across
  each boundary. In F verify compact controls and unchanged desktop layouts. In G verify exactly one
  Check method per eligible board, including the split at 1024 px. Switching layouts must preserve
  progress for the same position and must not trigger a pending hold or reveal a clue.
- Group E covered inspection and decisions only. Update the action map with each control change in F and G.

## F — Integrate phone and tablet

Depends on E. Deliver mobile controls first and verify tablet parity before desktop work.

Each child below has a maximum of 50 changed source and test lines. Record results in local commits.
F1.1 covers gesture timing, F1.2 pointer handling. F2a.1 adds bar slots, F2a.2i extracts Manual preview props,
F2a.2ii moves Manual status, F2a.3 moves live Game status.
F2b.1 handles timed feedback, F2c.1 colors and motion, F2d.1 recap.
F2e.1 distinguishes validation failures. F2e.2 formats results. F2e.3 binds a session to the position.
F2e.4 connects feedback and gestures. F3.1 aligns Manual requests, F3.2 moves Foresight and adds Hint.
F4a.1 connects Game training, F4a.2 moves Foresight. F4b.1 covers opponent input and F4b.2 verifies play.
Use focused browser checks for component interactions and record any additional splits before editing.

- [x] F1 (40) Wire tap and two-second hold separately. Test cancellation, idle time and release after a hold.
  Tune the quick-tap cutoff on touch devices. Test release at one second and just before two seconds,
  pointer cancellation and a completed hold. Suppress any follow-up click after a canceled or completed hold.
- [x] F2a (40) Place the indicator above the buttons in one sticky container. Preserve the lower caption.
- [x] F2b (40) Restore strip content after five seconds. Test rapid retries, previews and stale timers.
- [x] F2c (40) Verify the hint tint, elevation, fades and restoration in light, dark and reduced-motion modes.
- [x] F2d (35) Verify recap stays open past five seconds, dismisses manually and reopens on the next tap.
- [x] F2e (45) Distinguish blank, placement and dictionary failures in the existing validation path.
  Test the E2.9 messages and unchanged progress. Verify separate placement and invalid-word statuses.
- [x] F3 (40) Connect Manual Board. Verify unaided Check, Hint, Analyze and recap without editing the draft.
- [x] F4a (40) Connect your live turn. Verify turn changes and unchanged submission behavior.
- [x] F4b.1 (45) Apply E2.12. Verify both primary actions, Menu corrections and placing the last tile.
- [x] F4b.2 (40) Connect the opponent’s live turn. Test a partial rack, pending tiles and one shared search.
  Check must leave the bag and observed play intact. Verify progress resets when the active player changes.
- [x] F4c.1 (25) Match the 28 px Game preview height during feedback. Recheck for button movement.
- [x] F4c.2 (35) Isolate progress by player and clear it on deliberate resets. Check oversized Manual drafts.
- [x] F4c.3 (45) Apply D10 only when the remaining clue candidates agree on the exclusive dictionary.
- [x] F4c.4 (40) Check hold cancellation, menu busy states and narrow type sizes.
- [x] F4c.5 (25) Verify the invalid-word status against the real Analyze response for RIAN.
- [x] F4c.6 (25) Restore focus to Hint after closing a recap. The first browser pass returned focus to body.
- [x] F5 (0) Inspect narrow phones and tablets in both orientations. Record clipping, control reach and focus.

At 320 × 568 and 375 × 667, verify the final board row and all rack tiles can scroll clear of the sticky
area. Check safe-area insets, text enlargement, long clues, preview arrows and a wrapping Game instruction.
Verify the compact indicator appears once and the desktop layout stays unchanged.

Exit when both boards preserve rack placement, navigation, feedback and hidden answers. Pause for mobile review.

### F5 — Local verification and handoff

- F0–F4c.6 span `392a653` through `93fee06`. Run `git log --oneline 32b4eb6..93fee06` for each phase ID,
  commit and change. Each implementation commit is within 50 changed source and test lines.
- Passed TypeScript and 168 tests across 22 files. Used the Group D focused command above with
  `client/lib/game-` covering all Game suites. The route suite required local listener access.
- Isolated Chrome guest sessions exercised Manual, your live turn and the opponent turn. Checked widths
  320, 360, 361, 375, 390, 430, 568, 667, 768, 1023, 1024, 1279 and 1280 CSS px in 39 combinations.
  No page or compact row overflow. Five direct actions on compact layouts. Verified rack clearance after
  scrolling at 320 × 568 and 375 × 667, wrapping instructions and the two different desktop boundaries.
- At 320 px with 125% root text, primary labels initially clipped. F4c.4 fixed all three rows. At 150%
  the long clue scrolled horizontally. Checked light, dark, five-second animation and reduced motion.
  The 350 ms quick-tap cutoff is an implementation choice. A one-second hold and touch cancellation
  revealed nothing. A two-second hold checked before clue one. Unit tests cover release at 1999 ms.
- Manual and Game restored TRAINER placement 2 of 14 with no movement after F4c.1. A newer clue
  survived the prior timeout. The recap stayed open beyond five seconds, reopened and returned focus.
  Reloading the practice game restored progress. Reopening the menu did not consume a clue.
- Manual and opponent JOIN tests kept the draft after Check and reused one Analyze search, including
  after placing all tiles. Confirmed a simulated opponent play using the existing guest confirmation.
  The next player saw fresh feedback. No authenticated game or remote data was changed.
- Limitations. Signed-in interaction, physical devices and nonzero safe-area insets were not exercised.
  Chrome emulation used a zero inset. Keyboard and screen reader alternatives remain deferred per E2.15.
  Group G adds desktop controls after approval. Group H covers the full suite and production build.

## G — Add desktop Check

Depends on F and mobile acceptance. Deliver separate desktop Hint and Check controls.

- [x] G1.1 (45) Share board controls and recap focus. Typecheck and run gesture and session tests.
- [x] G1.2 (25) Place desktop actions beside Manual status. Check keyboard, pointer and layout changes.
- [x] G1 (40) Add the dedicated Check action in Manual Board. Verify keyboard use and no hold activation.
- [x] G2 (40) Reuse it on both live turns. Verify feedback, progress and unchanged compact controls.

Exit when desktop Check works before clue one and mobile and tablet still use the hold gesture.

### G — Desktop verification

- G0 `7aa7a36` recorded the split. G1.1a `de0046f` renamed the hook. G1.1b `2959846` shared keyboard
  controls and recap focus. G1.2 `8d80a37` connected Manual. G2 `bb7de1d` connected both live turns.
- In Chrome guest mode, Enter checked an empty draft before clue one. Space revealed one TRAINER clue.
  Holding Hint for 2.15 seconds on desktop triggered no Check. Release produced a normal click.
  Recap returned focus to Hint. Compact hold still checked at 1279 px in Game.
- Manual controls sit below the status at 1024–1279 px and beside it from 1280 px. The strip fit at
  1024 px. Progress survived resizing across 1023/1024 and 1279/1280. Game controls sit by the last move.
- The opponent JOIN attempt succeeded before the first clue. Hint and Analyze reused the same request.
  Verified one Manual search too. Passed 168 focused tests in 22 files, TypeScript and diff checks.
  Signed-in use and physical devices remain unverified. Stop before Group H for approval.

## H — Verify the whole feature

Depends on G. Deliver a local regression report. Give any fixes their own numbered, tested commits.

- [x] H1 (0) Run pnpm vitest --run, pnpm typecheck and pnpm build. Record commands and outcomes.
- [x] H2 (0) Verify Manual Board and both live turns across sizes, network reuse, refresh and errors.
  Check action map coverage and confirm that past turns and completed games have no training controls.

Exit with a local commit inventory, unresolved risks and verification evidence. Stop for review.

### H1 — Regression results at `fdba387`

- `pnpm vitest --run` passed all 524 tests in 102 files. Server suites used temporary local listeners.
- `pnpm typecheck` passed. `pnpm build` produced both the client and server bundles.
- Nonblocking warnings. Vite flagged the 1,008.68 kB client entry chunk (292.60 kB gzip).
  Browserslist reported stale browser data. npm warned about the environment settings
  `verify-deps-before-run` and `_jsr-registry`. Dependency and bundling changes are outside this verification.
- The working tree remained clean after the build. The original decision log is unchanged from `bb637c0`.

### H2 — Final regression report

- H2.1 `607baf6` fixed first-visit guest progress. Manual previously saved the first clue under a
  fallback ID before AppShell started the guest session. Both now use the same guest session helper.
  Added a test for ID reuse and expiry. The full repeat of H1 passed 525 tests in 102 files,
  TypeScript and both production bundles. The same warnings remain (client 1,008.74 kB, 292.63 kB gzip).
- In isolated Chrome practice sessions, forced one HTTP 503 on each board and live turn. Hint recovered
  on retry. Manual TRAINER and opponent JOIN used one successful search each across Hint, Check and
  Analyze. Checking JOIN succeeded before the first clue. The observed play still required confirmation.
- After a same-tab refresh, restoring TRAINER in Manual yielded clue two. Manual opens with an empty
  rack on reload. Only progress is stored by Hint. The saved practice game restored the next clue on
  your turn and shared one new search after the reload. The response cache lives in memory.
- Checked the action map for eligibility, icons, gestures, menus, loading and return paths. Verified
  active controls across 360, 375, 1024 and 1280 px. Historical and completed practice games contained
  neither Hint nor Check at 375, 1024 and 1280 px. Only disposable guest fixtures were used.
- Limits. Signed-in interaction, real phone safe areas and physical touch behavior remain unverified.
  Compact Check still requires holding Hint. See E2.15 for the deferred alternative.

### Local commit inventory

Ranges include both endpoints. Run `git log --reverse --oneline bb637c0..HEAD` for the individual steps.

| Work | First | Last |
| --- | --- | --- |
| Plan and candidate selection | `a997568` | `27ab66d` |
| Adaptive clues | `a399e52` | `a06f110` |
| Check | `3d50827` | `9422669` |
| Shared analysis and sessions | `d120cb7` | `0409d6a` |
| Layout review | `dd9ed0d` | `32b4eb6` |
| Compact implementation | `392a653` | `f622c84` |
| Desktop implementation | `7aa7a36` | `fdba387` |
| Regression and guest fix | `ea2c53e` | `607baf6` |

The H2 report commit follows the guest fix. No push, merge or deployment. Group I awaits separate approval.

### Signed-in review and approved integration before Group I

The user approved option B. Verify signed-in flows, integrate origin/main, rerun checks, merge and push main.
Group I remains separate. S1–S3.1 resolved the live dictionary warning and refresh issues.

- S1 (45) Share Analyze's board dictionary warning detection. Test mixed and unrelated errors.
- S2 (45) Let Hint and Check retry after explicit approval without exposing results.
- S3 (45) Scope approval to the current position and share it with both Analyze surfaces.
- S3.1 (40) Retain progress for the identical warning position while waiting for renewed approval.
- S4 (0) Verify the signed-in session and record the integration checks. Use a local opponent fixture
  if there is no saved opponent turn. Leave saved games unchanged.

### S4 — Signed-in verification and integration evidence

- After H2, the local app reused the in-app browser's signed-in session. Manual Check worked before
  results. Restoring TRAINER after reload opened the unlocked recap. Analyze showed both dictionaries.
- On a saved live turn, previously unrecognized board words forced the player to open Analyze.
  S1 `ba99470`, S2 `22a4241` and S3 `d8aae25` share the warning without revealing solutions.
  Verified cancellation, Check before clue one and a dictionary-specific clue with results closed.
  S3.1 `0d68878` preserved all four clues through reloads and renewed approval on that same position.
- No account game was on an opponent turn. In the signed-in app, a temporary browser-local practice
  fixture verified disabled controls before entry, a JOIN clue, two-second Check and 22-point Analyze.
  Removed the fixture and test page. No saved turns changed. A server-backed opponent turn remains untested.
- Fetched `origin/main` at `6c5ba2d`. Already included in the feature branch. After the fixes,
  `pnpm vitest --run` passed 527 tests in 102 files. `pnpm typecheck`, `pnpm build` and
  `git diff --check origin/main..HEAD` passed. The integration uses a fast-forward and a normal push.
  The local-only notes above describe earlier checkpoints. The approved push covers main only.

## I — Historical turns and completed games (next pipeline)

Groups A–H are complete. Review the [historical practice journeys](hint-history-journeys.md) before coding.
The approved order is historical turns first, then assess whether completed games need a separate experience.

- [x] I1 (0) Inspect pre-move board and rack availability in saved games, guest games and older records.
  See the journey document for code findings. Live records and deployed permissions remain unverified.
- [x] I2 (0) Record the approved historical choices. Completed-game decisions remain deferred.
- [x] I3 (0) Break historical practice into tested phases based on I2. Assess completed games afterward.
  Keep replay attempts separate from live turns. Preserve saved moves, scores, rack, bag and game history.

### Questions for I2 only

- Should replay cover both players or only your own past turns?
- When the original rack is missing, should replay use only observed tiles, accept a typed rack or skip the turn?
- Should the original move and score stay hidden until the player checks an attempt or requests a reveal?
- Should a completed game open at a selected turn or offer a sequence of challenges?
- Should replay progress resume per game and turn or restart each time?

## P — Check the visible placement before submission

Approved after production review. Work locally on `codex/check-visible-placement` before Group I.
Clue revisions and hold animations remain separate proposals.

- P1 (45) Show the verified main word, actual score and target result. Check the full REJOINS message
  in the rendered strip and retain the exact gap below the cutoff.
- P2 (45) Check the current Manual preview when displayed, otherwise the unsubmitted rack draft.
  Test JOINERS played down H2–H8, an empty attempt and restoration of the previous draft.
- P3 (0) Verify both paths in the compact UI and record test evidence.

### P3 verification

- P1 `19557ff` preserved the entire Check message. P2 `14cc353` connected the visible Manual placement.
- In local guest Chrome at 360 × 800, held Hint for two seconds with JOINERS played as REJOINS
  down H2–H8. Both the unsubmitted rack draft and Analyze preview showed
  **REJOINS · 94 pts · Top 3 ✓** on one line with an empty rack. Neither required Submit.
- The preview restored its score and 1 of 14 controls after five seconds. Check reused the preview
  analysis. The separate draft run made one Analyze request from a fresh page.
- Typecheck and all 529 tests passed. No physical phone or production verification. Paused before Group I.

## R — Two-second hold feedback

- R1 (45) Add progress around the compact bulb using the Check timer. Test taps, cancellation and completion.
- R2 (0) Verify compact Manual and Game layouts, reduced motion and desktop separation. Record evidence.

### R2 verification

- R1 `56a1d3e` passed six timer tests and typecheck. The progress ring shares the two-second Check duration.
- Local Chrome at 360 × 800 in light mode showed a half-filled ring after about one second on Manual.
  Early release cleared it silently. A complete hold checked REJOINS for 94 points in the Top 3.
  A following tap gave the first clue. The button stayed in place.
- At 768 × 1024 on the dark opponent turn, sliding out canceled progress and reduced motion showed
  a steady ring. At 1320 px the separate desktop Check remained visible.
- Browser simulation only. No physical device or production checks. Clue revisions remain pending.

## V — More specific progressive hints

- V1 (40) Identify the actual bonus, cross-word count and end of an existing word. Test misleading cases.
- V2 (45) Separate board, scoring, word and rack clues so one kind cannot use all four taps.
- V3 (45) Add a final scoring question based on a real rack tile. Test JOINERS against shared Analyze.
- V4 (0) Record the updated clue table, mobile verification and tests. Leave the original decision log intact.

### V4 revised clue table and verification

Option B approved for the final tile question. Name the tile directly while keeping the answer and coordinates hidden.
Each stage offers at most one clue. Skip unsupported stages and keep only compatible placements for later clues.
Check still uses the original cutoff. These rules refine D13 and D26 for both modes.

| Stage | Example | Selection |
| --- | --- | --- |
| Board | Can you form 3 words at once? | Count the main word and crosses, or suggest a region or direction. |
| Tactic | Can you reach a double letter? | Identify the premium, extension end or parallel opportunity. |
| Word | Can you use all seven tiles? | Suggest a verified bingo or the full word length. |
| Detail | Can you double your J? | Prefer a specific tile bonus on equal support. Allow rack or length details. |

On an empty board with JOINERS, the board stage is skipped. The next three examples above appear in order.
All three top plays double J. Two also use all seven tiles. The fourth tap recaps the three clues.
With CAT across H8–J8 and JOINERS, the clues instead suggest the right half, a back extension and all seven tiles.

- V1 `85d0101`, V2 `3a36edc`, V3 `350ff19`. Typecheck and 532 tests passed.
- Local guest Chrome at 360 × 800 verified the JOINERS sequence and recap on Manual and the live opponent turn.
  Each fresh page made one Analyze request. All three clues fit without scrolling.
- No physical device or production testing. Group I remains deferred.

### I4 — Historical practice implementation

H1–H3 and H5 were approved together. See the [journey record](hint-history-journeys.md).
I4.1–I4.7 add authorized rack snapshots, reconstruct the pre-turn board, and connect isolated practice.
The compact hold and desktop Check reuse the live Hint computation. Reveal opens the saved result.
Progress resumes within the browser session. Leaving practice discards the tile draft.

Typecheck and 568 tests passed. Local Chrome at phone width verified missing-rack entry, Hint resume,
Check, Reveal and unchanged guest game data. Signed-in data and physical devices remain unverified.
Completed-game sessions remain deferred for review after historical practice.

### I7 — Selected-turn practice in completed games

The player approved reusing historical practice for completed games. The entry includes the final
turn and earlier selected turns. Separate challenge sequences remain deferred.

Typecheck and all 568 tests passed. Local mobile-width Chrome verified final and earlier turns,
Hint, Reveal, return and unchanged guest game data.

On 2026-12-27 the in-app browser verified one signed-in production game. The final turn's
Reveal, earlier turn's temporary rack, hold-to-Check invalid-word feedback, Hint recap and
unchanged saved score and turn count all worked. See the [journey record](hint-history-journeys.md).
Physical iPhone verification remains open.

The iPhone 16e Xcode simulator on iOS 26.3 also verified production Manual Board Hint
and hold-to-Check with JOINERS in Guest mode. Signed-in historical practice was verified
in the in-app browser. The simulator was not signed in.
