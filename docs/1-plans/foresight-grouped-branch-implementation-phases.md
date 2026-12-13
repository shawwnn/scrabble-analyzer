# Grouped Offensive and Defensive Foresight Implementation Plan

Status: planned; no production-code change is authorized by this document.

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
