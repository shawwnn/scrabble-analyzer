# Grouped Offensive and Defensive Foresight Implementation Plan

Status: grouped result path implemented; manual acceptance remains.

Implementation checkpoint: Product Phases 1–6 now have a backward-compatible
server contract, grouped Offensive and Defensive rendering, five-candidate
diversity caps, probability-first branch ordering, and regression coverage.
Desktop and mobile surfaces reuse the same grouped panels. Broader fixture
review and manual board interaction remain acceptance work.

This plan turns the `IXIA` edge case into a deterministic result collection:
up to five unique current plays, each with multiple nested future branches or
defensive threat groups. It follows the captured details in
[the grouped-branch edge case](foresight-grouped-branch-edge-case.md), the
[Offensive catalog](foresight-offensive-result-catalog.md), and the
[Defensive catalog](foresight-defensive-trigger-catalog.md).

## Global invariants

- A current-play group is identified by word, exact coordinates, direction,
  and the tiles placed; identical groups render once.
- Different placements of the same word remain different candidates.
- The top-level result contains at most five current-play groups.
- Offensive branches describe favorable draws and connected next-turn plays.
- Defensive branches describe independent enemy exposures and legal replies.
- Every probability has a status: `exact`, `partial`, `structural`, or
  `unavailable`; missing bag data is never displayed as `0.0%`.
- Hidden opponent letters remain hypotheses. A known bag count is not proof of
  an enemy rack.
- Existing Normal Analyze output remains the source for current candidates.
- Offensive and Defensive result namespaces remain separate.

## Requested product phase sequence

These are the six visible milestones requested for the grouped-result feature.
The existing Phase 0 contract vocabulary is a prerequisite, but the product
work proceeds in this order. Each milestone may split into numbered subphases
when its production change would exceed 50 lines or its documentation/test
change would exceed 120 lines.

### Product Phase 1 — group repeated IXIA results

Normalize raw scenarios by current word, exact placement, direction, and tiles
played. Three IXIA draw scenarios must become one expandable IXIA play with
three nested branches. Different IXIA placements remain separate.

Exit tests:

- Repeated IXIA scenarios render once.
- Draw branches remain complete under the IXIA parent.
- Coordinate or direction changes create a new parent group.
- Input ordering does not change grouping.

### Product Phase 2 — return up to five unique current plays

Apply the top-level cap after deduplication. Branch count must not consume the
five current-play slots. Six unique current plays produce five groups plus a
visible partial-search outcome.

Exit tests:

- Five unique groups are rendered in deterministic order.
- Six raw IXIA variants still consume one group.
- A late unique word is retained despite earlier branch volume.
- Partial search reports its cap rather than silently hiding candidates.

### Product Phase 3 — nest Offensive draw/future branches

For every retained current play, show favorable draw tiles, exact probability,
connected next-turn word, coordinates, score, bingo/premium status, and reason.
The current play remains the parent; branches never appear as fake alternatives.

Exit tests:

- E/U/A or other favorable draws appear under one parent.
- Illegal future words are excluded.
- Bingo, premium, hook, extension, and ordinary branches are distinguishable.
- Branches retain unavailable probability status when the bag is missing.

### Product Phase 4 — nest Defensive A1/D4/H-V-Z threats

For every retained current play, show independent enemy threat groups. The IXIA
example must be able to show A1 triple-word access, D4 double-letter access,
and H/V/Z exploitation through the B1=`I` anchor without repeating IXIA.

Exit tests:

- A1 and D4 remain separate threat groups.
- H/V/Z routes are searched from evidence, not hard-coded as enemy letters.
- Legal replies show coordinates, score, and dictionary coverage.
- Hidden racks remain uncertain and never become invented rack contents.

### Product Phase 5 — rank branches by probability and future value

Use the live bag for exact draw probabilities. Rank comparable branches by
probability, then future value and deterministic score/word tie-breakers. Keep
rare high-value bingos visible and separate measured zero from unavailable.

Exit tests:

- Common E draws outrank scarce A draws when branch class is comparable.
- A rare high-value bingo remains visible with its lower probability.
- Multi-tile draws use without-replacement probability.
- Missing bag data never displays as `0.0%`.

### Product Phase 6 — adopt grouped result contracts

Make grouped candidate and nested branch/threat contracts the source of truth
for both Manual Board and Ongoing Game. Keep a temporary flat adapter only for
legacy consumers, and migrate the UI to grouped accordions after contract
tests pass.

Exit tests:

- Offensive and Defensive grouped responses cannot cross-parse.
- No retained branch or threat is lost through serialization or adaptation.
- Desktop and mobile show the same group identities and nested evidence.
- Existing Analyze gating, live-bag evidence, and stale-result protections stay
  intact.

## Delivery limits and commit rule

- Each production-code phase targets fewer than 50 changed lines.
- Each documentation phase targets fewer than 120 changed lines.
- Split a phase into numbered subphases when either limit would be exceeded.
- Add focused tests before the phase commit, then run the relevant suite.
- Commit each completed phase locally before starting the next phase.
- Do not change current Foresight behavior until its replacement phase has
  focused tests and a migration/rollback path.

## Phase 0 — contract and fixture freeze

### 0.1 Freeze the grouped response vocabulary

- Define `currentPlayGroup`, `offensiveBranch`, `defensiveThreatGroup`, and
  `probabilityEvidence` as separate concepts.
- Preserve current single-scenario fields as a compatibility adapter only.
- Define stable result identity fields and deterministic ordering fields.
- Add explicit `PARTIAL_SEARCH`, `NO_ACTIONABLE_THREAT`, and
  `DATA_UNAVAILABLE` outcomes to the lookup tables.

Tests:

- Contract accepts zero, one, and five candidate groups.
- Contract rejects six top-level groups after normalization.
- Contract accepts many branches under one current-play group.
- Contract rejects a branch with no parent group identity.
- `unavailable` probability is accepted without being converted to zero.

### 0.2 Freeze representative fixture cases

Add reviewed=false research fixtures or test-only fixtures for:

- `IXIA` with repeated raw scenarios that must group together.
- The same word at two placements that must remain separate.
- A candidate with E/U/A favorable branches and unequal bag counts.
- A candidate with A1 triple-word and D4 double-letter exposure.
- B1=`I` with H/V/Z threat hypotheses.
- A missing-bag request and an unknown opponent rack.

Tests:

- Fixture loader preserves board coordinates and rack letters exactly.
- Fixture metadata records whether coordinates are projected or committed.
- Every fixture names the expected group count and branch count.

Exit: catalogs, fixtures, and compatibility terminology agree on the grouped
shape before any search or UI work begins.

## Phase 1 — candidate identity and normalization

### 1.1 Build deterministic current-play fingerprints

- Normalize word casing, direction, coordinate order, and tile coordinates.
- Include blank identity/letter assignment in the fingerprint.
- Include all placed tile coordinates, not only the starting square.
- Keep the current rack/leave outside the identity but inside the payload.

Tests:

- Same move with reordered tile arrays produces the same fingerprint.
- Same word at a different coordinate produces a different fingerprint.
- Horizontal and vertical placements never collide.
- Blank and ordinary letter assignments never collide.
- A cross-word-producing move retains every placed coordinate.

### 1.2 Normalize and group raw scenarios

- Convert each raw engine scenario into one current-play group.
- Merge duplicate branches by parent fingerprint, draw multiset, future word,
  future placement, and direction.
- Merge evidence lists without losing the strongest coverage label.
- Preserve source scenario IDs for diagnostics and fixture review.
- Sort groups using the existing Analyze order until ranking is introduced.

Tests:

- Three `IXIA` raw scenarios produce one group with three branches.
- Two IXIA placements produce two groups.
- Duplicate branch evidence merges deterministically.
- Empty raw input returns an empty collection, not a fake group.
- Grouping is stable regardless of input scenario order.

Exit: the UI can receive a diverse top-level collection without changing the
underlying search engine yet.

## Phase 2 — live tile-bag probability evidence

### 2.1 Normalize the bag snapshot

- Consume the existing live tile-bag contract; do not reconstruct a second
  bag in Foresight.
- Count unseen copies by letter and blank separately.
- Record total available tiles at the exact decision point.
- Remove the current candidate's played tiles before evaluating its future
  draw, while preserving the candidate's leave separately.
- Return `unavailable` when the snapshot is absent, invalid, or stale.

Tests:

- Repeated E tiles produce the correct count.
- A blank is not counted as every possible letter simultaneously.
- A played tile is not available for the next draw.
- A known board tile is not counted as unseen.
- An empty bag returns exact zero-event probabilities, not an error.
- A stale bag key is rejected as unavailable.

### 2.2 Calculate one- and multi-tile events

- Calculate one-tile probability as count divided by available total.
- Calculate multi-tile probability without replacement.
- Use a canonical sorted draw multiset for cache keys and display labels.
- Distinguish event probability from the probability of at least one usable
  branch in a group.
- Preserve exact numerator, denominator, and draw count for explanation.

Tests:

- One E draw with 4 E tiles in a 40-tile bag returns 10%.
- Two different required tiles use the without-replacement formula.
- Two copies of one required tile use the correct combination count.
- Impossible draws return exact 0%.
- Empty or missing bag evidence returns `unavailable`, not 0%.
- Probability is invariant under draw-letter input order.

### 2.3 Rank probability evidence

- Rank by exact probability first when the branch class is comparable.
- Use expected future value as a secondary signal, not as a replacement for
  probability.
- Keep rare branches visible when their score or bingo value is material.
- Mark probability ties and preserve deterministic score/word tie-breakers.

Exit: every branch can explain its draw probability, bag evidence, and
uncertainty status without claiming the hidden opponent holds a tile.

## Phase 3 — Offensive nested branch search

### 3.1 Generate future branches per current-play group

- Start from each normalized current-play group and its post-play leave.
- Project the current move onto a copy of the board.
- Enumerate favorable draw events from the live bag.
- Add the drawn tiles to the leave and search legal next-turn plays.
- Record only connected, legal future plays with exact coordinates.
- Keep bingo, premium-square, hook, extension, and ordinary continuations
  as distinct branch evidence types.

Tests:

- IXIA creates one parent group with multiple future branches.
- A favorable draw that cannot form a legal word is omitted.
- A bingo branch records seven tiles and `bingo: true`.
- A premium-square branch records the premium coordinate.
- A branch using a board anchor records the connected word.
- A branch requiring a tile absent from the bag is not labeled favorable.

### 3.2 Cap search without losing diversity

- Apply the five-group cap after grouping, never before grouping.
- Apply branch caps inside each parent group.
- Preserve at least one branch for every retained current-play group when
  search budget is exhausted.
- Return `PARTIAL_SEARCH` with group and branch caps in the message.
- Do not let three IXIA draw variants consume all five top-level slots.

Tests:

- Six unique current plays return five groups and `PARTIAL_SEARCH`.
- Six raw IXIA variants still return one IXIA group.
- A late-discovered unique word is retained when an earlier group has many
  branches.
- Branch truncation never changes the parent group count.
- Search ordering produces the same capped output on repeated runs.

### 3.3 Attach the explanation

- Explain the current score, leave, draw, next word, coordinates, and future
  score in one branch record.
- Explain why the branch is favorable: bingo, premium, hook, extension, or
  high expected future value.
- Use `PROBABILITY_UNAVAILABLE` when structure exists without a usable bag.

Exit: Offensive Foresight produces diverse current-play groups with nested,
probability-ranked future branches and no duplicate Alternative rows.

## Phase 4 — Offensive ranking and compatibility

### 4.1 Rank current-play groups

- Preserve Normal Analyze order as the first deterministic input.
- Add future branch value, probability coverage, bingo value, and leave
  quality as explicit ranking fields.
- Keep current score, expected future score, and combined score separate.
- Set `CONFIRMS_ANALYZE` when the group matches Analyze's best move.
- Set `LOWER_IMMEDIATE_SCORE` for a future-value tradeoff.

Tests:

- Foresight can confirm the Analyze best move without changing its score.
- A lower-scoring setup can outrank a higher-scoring move only with evidence.
- A rare 100-point branch is not silently discarded for a common low score.
- A zero-probability branch cannot be ranked as likely.
- Identical groups have identical rank output across runs.

### 4.2 Adapt the existing response

- Convert grouped results to the current response only at the compatibility
  boundary, if an existing consumer still requires flat scenarios.
- Keep the new grouped response as the source of truth for new UI work.
- Add migration tests proving no branch disappears during adaptation.
- Preserve current error, unavailable, and timing metadata.

Exit: the new collection can be introduced without breaking current Offensive
consumers, and every ranking decision is inspectable.

## Phase 5 — Defensive projected-threat search

### 5.1 Project every candidate independently

- Start from the same normalized current-play groups used by Offensive.
- Project each candidate onto a separate board copy.
- Recompute premium-square access, anchors, hooks, parallels, and bingo lanes.
- Record all newly affected coordinates, including A1, D4, and B1 in the
  captured IXIA case when those coordinates apply to the actual placement.
- Never infer a coordinate from the word string; use move tiles and board data.

Tests:

- IXIA projection identifies the B1 `I` anchor when the analyzed move places it
  there.
- A1 triple-word access is reported only when a legal enemy placement reaches
  that square.
- D4 double-letter access is reported independently from A1.
- A premium square already occupied is not reported as newly accessible.
- Horizontal and vertical threat lanes remain separate.
- Candidate projections do not mutate one another or the source board.

### 5.2 Search legal enemy replies

- Search dictionary-valid hooks, extensions, parallels, bingo lanes, and
  premium-square plays against each projected candidate.
- Attach the exact enemy word, direction, coordinates, score, and premium
  squares to every legal reply.
- Search H, V, Z, and every other tile route discovered from the bag or known
  opponent rack; do not hard-code only the observed letters.
- Keep structural routes when no legal word is found, but label their coverage.

Tests:

- A legal reply using B1=`I` is attached to the B1 threat group.
- H, V, and Z routes are searched when those tiles are available.
- A dictionary-invalid imagined word is excluded from legal replies.
- A legal high-score reply retains its score range and premium coordinates.
- A route with no reply remains structural, not `legal-threat`.
- Multiple replies under one exposure group remain visible and deterministic.

### 5.3 Preserve evidence boundaries

- Use live bag counts for tile availability only.
- Use known opponent rack letters only when explicitly supplied.
- Use opponent rack count as a count, never as invented letters.
- Mark hidden-rack results as structural or partial coverage.
- Keep low-score, blank, S-signal, and endgame triggers as supporting evidence;
  none alone proves a dangerous rack.

Tests:

- A hidden opponent rack never appears as a guessed letter list.
- A known H count changes availability evidence but not rack certainty.
- Missing bag evidence produces `DATA_UNAVAILABLE`.
- A blank non-bingo signal does not automatically create a legal bingo reply.
- A small opponent play with no legal continuation remains a weak signal.

Exit: each candidate has an auditable set of independent enemy exposure groups,
with exact coordinates and honest legal-reply coverage.

## Phase 6 — Defensive grouping, severity, and blocking comparison

### 6.1 Group independent threats under one current play

- Group by current-play fingerprint first.
- Group threats by trigger, affected coordinates, anchor/hook, and reply class.
- Keep A1, D4, and B1 H/V/Z routes as separate reasons under one IXIA group.
- Merge duplicate legal replies without merging different exposure reasons.
- Preserve all supporting evidence and the strongest safe coverage label.

Tests:

- IXIA renders once with at least three independent threat groups when found.
- Repeated A1 raw warnings merge into one A1 group.
- A1 and D4 warnings never merge merely because the parent word is equal.
- H/V/Z tile routes remain distinct when their reply words differ.
- Threat-group ordering is stable under input permutation.

### 6.2 Rank threat severity

- Rank verified legal replies before structural signals.
- Consider premium access, reply score, threat multiplicity, tile availability,
  and coverage in a deterministic order.
- Show an overall exposure label only when its component reasons are present.
- Use `MULTIPLE_EXPOSURES` for two or more independent threat groups.
- Use `NO_ACTIONABLE_THREAT` when signals produce no material reply.

Tests:

- A verified 80-point A1 reply outranks a structural D4 possibility.
- Multiple medium threats can outrank one weak signal.
- A high current score does not erase a verified dangerous exposure.
- A `0.0%` measured tile event is not ranked as probable.
- `unavailable` coverage cannot become `high-risk` without new evidence.

### 6.3 Compare defensive alternatives

- Compare threat value before and after every retained candidate.
- Show immediate score cost separately from threats reduced.
- Recommend a lower-scoring move only when it blocks or reduces verified
  routes, not merely because it feels safer.
- Report blocked coordinates, removed replies, and remaining exposures.

Tests:

- A lower-score move that closes A1 is a `RECOMMENDED_BLOCK` when evidence
  supports the reduction.
- A move that closes A1 but opens D4 shows both effects.
- A candidate with no threat reduction is not recommended defensively.
- Comparison preserves the same five-candidate cap as Offensive.

Exit: Defensive Foresight returns up to five diverse current plays, each with
all independently explainable threats and a deterministic block comparison.

## Phase 7 — API and adapter integration

### 7.1 Define grouped transport contracts

- Add grouped candidate and nested branch schemas without mixing Offensive and
  Defensive warning fields.
- Keep `currentMove` and branch coordinates explicit and serializable.
- Require probability status and coverage on every branch/threat record.
- Include cap metadata, timing, dictionary, and source Analyze key.
- Reject malformed duplicate identities at the request/response boundary.

Tests:

- Valid five-group Offensive response parses with many branches per group.
- Valid five-group Defensive response parses with many threat groups.
- Missing branch coordinates are rejected.
- Missing probability status is rejected.
- Offensive warnings cannot parse as Defensive threat groups.
- Defensive outcomes cannot be mistaken for Offensive result codes.
- Cap metadata survives serialization and deserialization.

### 7.2 Adapt current endpoints safely

- Reuse the existing Analyze cache and live-bag request contract.
- Add a normalization adapter at the endpoint boundary rather than duplicating
  search logic in the client.
- Preserve current clients through a temporary flat-response adapter.
- Make grouped response fields the source of truth for the new UI.
- Return explicit unavailable/partial outcomes instead of empty alternatives.

Tests:

- Existing Offensive endpoint consumers still receive their compatibility view.
- New grouped consumers receive every retained branch.
- Adapter round-trip preserves group and branch fingerprints.
- A failed normalization returns a typed error, not partial silent data.
- The request uses the current live bag snapshot exactly once.

### 7.3 Handle pending and observed positions

- User-turn requests use the unsubmitted analyzed placement and projected board.
- Opponent-turn requests use visible observed tiles plus validation output.
- Never send a hidden opponent rack as if it were known.
- Keep current board and projected board distinguishable in the payload.

Tests:

- Pending user play remains unsubmitted after Foresight completes.
- Invalid pending placement is blocked before a request.
- Observed opponent tiles become one validated opponent move.
- Hidden opponent rack count is preserved only as count metadata.
- Board projection and source board are not swapped.

Exit: grouped results are transport-safe, backward-compatible, and correct for
both pending user plays and observed opponent plays.

## Phase 8 — nested result UI and accessibility

### 8.1 Desktop result surface

- Render up to five current-play accordions, not repeated alternatives.
- Show word, placement, score, leave, rank, and overall outcome in the header.
- Nest Offensive favorable branches below the current-play group.
- Nest Defensive threat groups below the current-play group.
- Keep branch details collapsed by default when there are many branches.
- Show probability, coverage, coordinates, score range, and explanation.

Tests:

- Three IXIA scenarios render one IXIA accordion.
- Five unique current plays render five top-level accordions.
- Six unique plays show the partial-search indicator.
- Each nested branch can expand independently.
- A collapsed parent hides all nested details accessibly.
- Offensive and Defensive labels never appear in the wrong panel.

### 8.2 Mobile and tablet result surface

- Reuse the existing Foresight mode selector and action bar.
- Keep the board and rack visible above the result panel.
- Use nested disclosure controls with touch-safe targets and stable IDs.
- Preserve the selected mode and expanded group while scrolling.
- Show a compact risk/probability summary before branch details.
- Return focus to the board when the panel collapses.

Tests:

- A mobile IXIA group expands without duplicating the current play.
- A long branch list scrolls inside the page without clipping disclosures.
- Keyboard and screen-reader users can open every group.
- Focus returns to the Foresight trigger after collapse.
- Loading, partial, unavailable, and error states preserve the same layout.

### 8.3 Explain uncertainty in the UI

- Display `unavailable` distinctly from exact `0.0%`.
- Label structural defensive signals as structural, not probable threats.
- Show hidden-rack limitations near the affected threat group.
- Never use “guaranteed” without exact evidence and a legal move.

Exit: users can inspect five diverse current plays and all nested reasons on
desktop, tablet, and mobile without losing context.

## Phase 9 — lifecycle, cache, and performance safeguards

### 9.1 Enforce Analyze prerequisite and shared cache

- Require a completed Analyze result for the exact current position key.
- Reuse the shared Analyze response instead of recomputing it inside Foresight.
- Include board, rack, dictionary, and turn/placement identity in the key.
- Permit Foresight to run again after a valid pending placement changes the
  analyzed position and a fresh Analyze result is available.
- Reject duplicate clicks while the same grouped request is running.

Tests:

- Foresight is blocked without Analyze.
- Matching cached Analyze data avoids a second Analyze computation.
- A changed rack invalidates the cache key.
- A changed board tile invalidates the cache key.
- A changed pending placement requires Analyze for the new key.
- A second click does not create duplicate requests.
- Offensive and Defensive cache entries do not collide.

### 9.2 Protect against stale results

- Capture a request identity before every asynchronous Foresight call.
- Invalidate that identity on turn change, rack change, board change, pending
  placement change, mode change, and navigation to history.
- Apply a response only when its identity still matches the current position.
- Clear both grouped result types when the source position becomes stale.
- Keep the board draft unchanged when a result is discarded.

Tests:

- A slow Offensive response cannot overwrite a newer Defensive result.
- A slow Defensive response cannot restore a cleared pending play.
- A turn advance discards both old result types.
- Entering history discards an active request safely.
- Returning to the current turn starts from an idle result state.
- A rejected request does not clear a newer successful result.

### 9.3 Bound runtime and memory

- Keep the five-current-play cap and explicit nested branch caps.
- Stop or mark partial search when the time budget is exceeded.
- Reuse projected board and bag-count structures within one request.
- Avoid recomputing identical draw events across current-play groups.
- Record elapsed time and cap/depth metadata for review.

Tests:

- A branch cap produces `PARTIAL_SEARCH`, not an empty response.
- A timeout returns partial evidence with an honest message.
- Repeated identical draw events hit the request-local cache.
- Five candidates do not allocate unbounded nested results.
- Timing metadata is present for ready, partial, unavailable, and error paths.

### 9.4 Preserve refresh and return paths

- Keep Foresight non-modal so the existing refresh behavior remains available.
- Return to the board without losing the current draft when the panel closes.
- Do not refresh the board while a request is still allowed to update it.
- Ensure mobile action-map IDs remain stable across Offensive and Defensive mode.

Tests:

- Pull-to-refresh remains disabled only by existing modal surfaces.
- Collapsing the panel preserves the current grouped result.
- Reopening the panel shows the same result for the same position key.
- A refresh or reload starts with no stale result.

Exit: repeated analysis, edits, turn changes, and slow responses cannot show
evidence for the wrong position, and bounded searches remain responsive.

## Phase 10 — verification, fixtures, and release gates

### 10.1 Unit-test matrix

Add focused tests before integration work is considered complete:

| Area | Required cases |
| --- | --- |
| Fingerprints | Reordered tiles, blanks, cross-words, direction, and placement changes. |
| Grouping | Three IXIA scenarios become one; different IXIA placements remain separate. |
| Bag counts | Repeated letters, blanks, played tiles, empty bag, stale snapshot. |
| Probability | One tile, two different tiles, duplicate tiles, impossible draw, unavailable bag. |
| Offensive branches | Hooks, extensions, premium plays, bingos, ordinary continuations. |
| Offensive cap | Five groups, six groups, many branches under one group, partial search. |
| Defensive projection | A1, D4, B1=`I`, H/V/Z, horizontal and vertical lanes. |
| Defensive evidence | Known rack, hidden rack count, blank, S-signal, endgame signal. |
| Threat grouping | Multiple independent threats under IXIA; duplicate threat merge. |
| Threat ranking | Legal score, premium access, multiplicity, coverage, blocking value. |
| Outcome codes | No threat, exposure, multiple exposures, recommended block, unavailable. |

### 10.2 API and adapter tests

- Parse valid grouped Offensive and Defensive responses.
- Reject missing group identity, coordinates, probability status, or coverage.
- Preserve five-group and branch-cap metadata through serialization.
- Prove compatibility adapters do not lose any retained branch or threat.
- Prove Offensive and Defensive namespaces cannot cross-parse.
- Verify pending user moves use projected boards.
- Verify observed opponent moves use only visible validated tiles.

### 10.3 Fixture replay tests

For every grouped fixture, assert:

- expected top-level current-play group count;
- expected nested branch/threat-group count;
- exact current-play fingerprints;
- exact coordinates for every reported branch or reply;
- expected probability status and bag numerator/denominator when available;
- expected outcome or result code;
- expected coverage label and uncertainty wording;
- absence of duplicate current-play rows.

The IXIA fixture must specifically assert one IXIA parent, separate A1 and D4
threat groups, and a separate high-value-tile group when the search finds them.
It must not assert that H, V, or Z is held by the opponent unless a known
opponent rack is part of the fixture.

### 10.4 Component and interaction tests

- Render five current-play accordions with nested branches.
- Expand and collapse parent and child disclosures independently.
- Render Offensive and Defensive mode labels correctly.
- Show exact zero probability differently from unavailable probability.
- Show partial-search and coverage messages without hiding results.
- Preserve focus and keyboard navigation for every disclosure.
- Verify mobile action-map ID `foresight` remains stable.
- Verify pending draft, panel collapse, refresh, and return-to-board behavior.

### 10.5 End-to-end manual acceptance

1. Load the captured board and rack `XIGIPDA` in Manual Board.
2. Run Analyze and verify a current play can be selected.
3. Run Offensive Foresight and confirm no repeated IXIA top-level rows.
4. Expand IXIA and inspect distinct draw and future-play branches.
5. Confirm common bag tiles rank using their actual counts.
6. Switch to Defensive without changing the draft.
7. Inspect A1, D4, and B1 high-value-tile threats separately when found.
8. Confirm hidden opponent letters are described as uncertain.
9. Test a different current play and compare blocked routes.
10. Repeat the flow in Ongoing Game with a pending user play and an observed
    opponent play.

### 10.6 Release gates

- Typecheck passes.
- Focused grouping, probability, branch, threat, and fixture tests pass.
- Full test suite passes.
- Client and server production builds pass.
- No changed line exceeds 129 characters.
- No phase commit exceeds 50 production-code lines or 120 documentation lines.
- Manual desktop and mobile acceptance is recorded.
- Existing Offensive results remain available behind the compatibility adapter.
- Defensive remains honest about hidden racks and unavailable bag evidence.

Final exit: the feature is ready for implementation only after the grouped
contracts, both search pipelines, UI, lifecycle protections, fixtures, and
manual acceptance all pass. Defensive and Offensive changes remain separately
reviewable even when displayed by one mode selector.
