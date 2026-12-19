# Offensive Foresight Implementation Revamp

The [mobile-first revamp](foresight-revamp.md) sets delivery order and limits for both modes.
This earlier plan records the Offensive prototype through Manual Board Phase 1.

This revamp reorganizes the current prototype around the deterministic result
catalog. Each phase should be committed separately. Keep production code
subphases below 50 changed lines and documentation subphases below 120 lines.

## Phase 0 — contract freeze

- Approve the eligibility codes and completed-result codes in the catalog.
- Define the canonical position key and the comparison with Analyze’s best
  move.
- Add shared TypeScript types for eligibility, result code, flags, and output.
- Add no runtime behavior change yet.

Exit check: a reviewer can classify every table row without reading engine
implementation details.

## Phase 1 — explicit Analyze prerequisite

Status: implemented for Manual Board; Ongoing Game pending

- Replace automatic Analyze preparation from a Foresight click with a blocked
  `ANALYZE_REQUIRED` state.
- Enable Foresight only for a matching completed Analyze result.
- Disable it during Analyze, stale-position, and Analyze-error states.
- Preserve shared cache reuse and in-flight deduplication for Analyze itself.

Exit check: blocked Foresight sends no API request and does not silently run
Analyze.

## Phase 2 — position-key and invalidation boundary

- Centralize the position-key builder.
- Invalidate Analyze and Foresight when board, rack, dictionary, rules, blank,
  or analysis-version inputs change.
- Clear old Foresight output on invalidation.
- Ensure Manual Board and Ongoing Game use the same eligibility rule.

Exit check: an old successful result can never unlock Foresight for a changed
position.

## Phase 3 — pure Offensive engine layers

- Keep board projection, rack-leave calculation, draw enumeration, probability,
  future-play search, bingo monitoring, and ranking as separately testable
  functions.
- Pass only the completed Analyze candidate set into the engine.
- Preserve bounded-depth and partial-search metadata.
- Keep supplied response projection separate from automatic response search.

Exit check: each engine layer has deterministic input/output tests.

## Phase 4 — pattern classification

- Add the primary result-code classifier.
- Add primary and secondary justification codes from the [justification
  catalog](foresight-offensive-justification-catalog.md).
- Add confirmation, tradeoff, bingo, probability, and response flags.
- Ensure Discovery does not require a future draw.
- Ensure Setup never displays a favorable draw without a connected future play.

Exit check: fixture examples map to predictable table rows and flags.

## Phase 5 — API and UI result surface

- Validate eligibility at the request boundary.
- Render the button label and panel message from the catalog codes.
- Show one primary result and supporting scenarios.
- Show probability, ranking, bingo lanes, response coverage, duration, and
  partial/unavailable disclaimers.

Exit check: every possible endpoint in the catalog has a visible deterministic
UI ending.

## Phase 6 — test and manual verification

- Implement the catalog test matrix in the companion gating QA document.
- Add fixture-backed classification tests for Setup, Discovery, confirmation,
  tradeoff, bingo, non-bingo, blank, and partial cases.
- Add Manual Board and Ongoing Game tests at desktop and compact breakpoints.
- Verify pending unsubmitted Ongoing Game tiles are handled or explicitly
  blocked.

Exit check: automated tests pass and manual QA records match the catalog.

## Future Defensive boundary

Defensive Foresight must not reuse Offensive `resultCode` values for warnings.
If Defensive is added later, define a separate `defensiveResultCode`, separate
evidence flags, separate fixture requirements, and separate disclaimers.
