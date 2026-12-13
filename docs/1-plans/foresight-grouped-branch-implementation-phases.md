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
