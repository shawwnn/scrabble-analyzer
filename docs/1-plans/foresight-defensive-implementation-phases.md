# Defensive Foresight Implementation Phases

Status: approved to begin; Defensive Foresight remains separate from
Offensive Foresight

Current checkpoint: phases 0–6 are implemented as an isolated Manual Board
vertical slice, and Phase 6A now reuses that vertical slice in Ongoing Game.
Phase 7 has fixture-contract QA and focused detector coverage; additional
reviewed defensive games remain data work. Phase 8 has stale-result
protection, timing, a default-on `VITE_ENABLE_DEFENSIVE_FORESIGHT` rollout
flag, and passing production verification. Manual desktop/mobile interaction
review remains a user-validation step, not an untested code path.

QA checkpoint: the full suite passes 56 files and 315 tests, and both client
and server production builds pass.

The [Defensive Trigger Catalog](foresight-defensive-trigger-catalog.md) is the
contract. The implementation proceeds in small commits. Keep each production
code phase below 50 changed lines and each documentation phase below 120
changed lines. Split a phase into numbered subphases when it would exceed the
limit. Run focused tests before each local commit, then continue.

## Phase 0 — contract freeze

- Add shared defensive request, response, warning, confidence, and evidence
  types.
- Add the trigger catalog and fixture requirements.
- Keep Defensive out of the existing Offensive response shape.

Exit: every warning maps to one catalog trigger and has a safe uncertainty
label.

## Phase 1 — live evidence boundary

- Reuse the live remaining-tile snapshot read-only.
- Normalize board, rack, opponent play, pending play, and turn metadata.
- Reject incomplete evidence with `DATA_UNAVAILABLE`.
- Add bag and evidence contract tests.

Exit: no detector can infer hidden tiles from score alone.

## Phase 2 — pure trigger detectors (implemented)

Split into subphases when needed:

1. Low-score/small-play and multiple-S signals.
2. Blank non-bingo and endgame one-/two-tile signals.
3. Pending hook and extension exposure.
4. Bingo lanes, premium access, and restricted parallel hooks.

Exit: detectors return evidence only; they do not rank moves or mutate state.

## Phase 3 — opponent reply search (implemented for known racks)

- Generate legal opponent replies from plausible rack hypotheses.
- Search bingos, hooks, parallel plays, and premium-square access.
- Calculate exact or unavailable probability from the live bag.
- Report bounded search coverage.

Exit: every warning can point to a legal reply or is marked as a weak signal.

## Phase 4 — defensive candidate comparison (implemented for known racks)

- Evaluate Normal Analyze candidates after projection.
- Compare opponent opportunity before and after each candidate.
- Calculate immediate score cost and threat reduction separately.
- Rank only when the evidence supports a tradeoff.

Exit: a lower-scoring move is recommended only with visible threat-reduction
evidence.

## Phase 5 — defensive API and deterministic results (implemented)

- Add a defensive request mode or isolated defensive endpoint.
- Validate the trigger and evidence contract at the request boundary.
- Return one primary warning and supporting evidence.
- Preserve `NO_ACTIONABLE_THREAT` and `DATA_UNAVAILABLE` as valid outcomes.

Exit: no defensive response can be mistaken for an Offensive result.

## Phase 6 — Manual Board UI (implemented)

- Keep the Analyze prerequisite used by Offensive Foresight.
- Add an explicit Offensive/Defensive mode choice.
- Show a collapsible defensive panel with trigger, confidence, threat,
  affected coordinates, probability, and recommended block.
- Support pending unsubmitted plays without changing the board.

Exit: users can inspect a warning before submitting a move.

## Phase 6A — Ongoing Game defensive integration (implemented)

The existing Ongoing Game surface currently exposes only Offensive Foresight.
Reuse the Manual Board defensive endpoint, request builder, mode selector,
panels, live-bag state, and rollout flag. Do not create a second defensive
engine or reconstruct the tile bag.

Split this extension into bounded subphases:

1. **6A.1 data and gating:** reuse the shared Analyze cache and require a
   current Analyze result plus a selected placement for the user’s turn.
2. **6A.2 pending user play:** send `activePlacementPreview.move` as the
   unsubmitted defensive position without mutating the game board.
3. **6A.3 observed opponent play:** adapt valid `pending` plus validation data
   into `opponentMove`; never treat an opponent rack count as rack letters.
4. **6A.4 desktop surface:** replace the single offensive-only panel with the
   shared Offensive/Defensive mode selector and conditional panels.
5. **6A.5 mobile action:** add the mode-sensitive Foresight action to the
   Ongoing Game action bar and update the mobile action map.
6. **6A.6 QA and lifecycle:** reset defensive results per turn/position,
   protect against stale requests, test both roles, and run the full build.

Ongoing Game has pending-user-play and observed-opponent-play coverage. Low-
score, blank, S-signal, and endgame warnings become available when an observed
opponent move is entered. Known-rack bingo/premium comparison remains
unavailable unless explicit opponent-rack data is later supplied.

Exit: both player roles can invoke the selected defensive mode from the shared
desktop panel or mobile/tablet action bar, with live-bag evidence and stale
response protection preserved.

## Phase 7 — fixtures and QA

- Add defensive fixtures for every catalog trigger.
- Keep new fixtures `reviewed: false` until manually verified.
- Test known S signals, blanks, endgame plays, hooks, premiums, and blocks.
- Test missing bag data and unknown opponent racks.

Exit: fixture output matches the catalog and never overstates certainty.

## Phase 8 — performance and rollout

- Add cancellation, stale-position protection, timing, and coverage labels.
- Verify desktop and mobile flows.
- Keep Defensive behind a feature flag until fixture review is complete.
- Only then consider combined Offensive/Defensive recommendations.

Defensive Foresight does not alter Offensive ranking. Any combined view must
show points gained, future value created, and opponent value denied separately.
