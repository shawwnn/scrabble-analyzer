# Foresight fixes after the Vercel audit

The [exact production report](../3-inspections/foresight-vercel-audit.md) at `ee272e6` is the baseline.
Keep that report and its screenshots unchanged. Record local retests here. Local fixes do not imply deployment.

## Working rules

- Start on mobile for both the API and UI. Confirm tablet and desktop after the phone flow works.
- Keep each local implementation commit below 50 added plus deleted code and test lines. Prefer smaller changes.
  Limit every changed line to 120 characters. Split large steps before committing and record the child IDs.
- Reuse placement identity, legal move generation, scoring, draw probabilities and the existing request lifecycle.
  Apply DRY, KISS and SOLID by keeping selection, scoring and display independently testable.
- Update the [action map](../mobile-board-action-map.md) alongside changes to player controls.
  Check each diff and run focused tests. Record outcomes in a local commit or this log for every step.

## Comparison and delivery order

| Step | Audit finding | Reference and exit check |
| --- | --- | --- |
| A | Reproduce before editing | Replay the [fixtures][fixtures] on Vite. Capture UM rejection and QI omission. |
| B1 | UM loses approval | Carry [Analyze anyway][override] for this position only. Isolate the cache. |
| B2 | UM projected play | Preserve YOG only as existing evidence. Require legal new words and a 15-point UM. |
| C1 | QI disappears | Match exact tiles, direction and start. Keep that result apart from the five leaders. |
| C2 | Draw routes get pruned | Check all four [QI][qi] routes by draw, square and score, including CANNERY at B1. |
| C3 | Two-tile examples | Bound work to one placement. Verify DAISIES, TRAINER, DRAGNET and TANAGER. |
| C4 | Wider search wait | Offer selected draws without waiting for every placement. Keep quick results visible. |
| D1 | Duplicate IVY warning | Show one prompt. Use [live hook evidence][hooks] without implying possession. |
| D2 | CITOLA and NEOLITH | Compare access before and after. Distinguish a possible route from a prediction. |
| E | Regression check | Replay on the local API and in mobile Chrome. Run Vitest, typecheck and production build. |

The [original checklist](../foresight.md#offensive-acceptance-checklist) calls for actual favorable
continuations. The [first revamp](foresight-revamp.md) limited quick checks to kept tiles and wider
search to one new tile. Preserve both scopes. Use a separate selected-play check for deeper evidence.
Use the [Defensive catalog](foresight-defensive-trigger-catalog.md) to separate confirmed evidence
from unknown opponent behavior. A legal example does not establish the best strategic choice.

[fixtures]: ../../server/gameplay-references/single-turn/FORESIGHT_FIXTURES.md
[override]: ../board-aware-analysis-and-dictionary-overrides.md
[qi]: ../../server/gameplay-references/single-turn/foresight-qi-k7-board.json
[hooks]: foresight-defensive-live-hook-branches.md

## Local verification log

A · The unchanged dev server reproduced both P0 failures. UM scored 15 with the override, then
Foresight reported zero placements. QI finished 350 placements in 24.62 s and returned ENE, EEN,
ENE, YE and YEN. Separate placement requests confirmed the four referenced QI bingos.

### E2 · Local results against the original audit

Used the Manual Board on Vite, isolated guest Chrome and the real local endpoints. Restore each fixture's
occupied tiles and rack. Analyze, filter by the first letter and start square, then preview the exact move.
Use Analyze anyway only after inspecting a mismatch. Open Foresight and choose Check draws or Defensive.
These are single local runs at emulated widths. Cache state and automation affect elapsed times.

| Phase and local commits | Comparison with the audit |
| --- | --- |
| B1–B2 · c3ab660, de139fd | UM at I8 scores 15 after approval. Without approval YOG still fails. |
| C1 · a8455fe | QI at K7 stays separate from the five leaders, even when QIN ranks higher in Analyze. |
| C2.1–3 · 42e56c0, d19a6cd, b70be1c | QI preserves CAYENNE 76, TENANCY 93, CANNERY 85 and LYNCEAN 82. |
| C3.1 · 61d9772 | UM with IS gives DAISIES 96. GOR gives TRAINER 83, DRAGNET 91 and TANAGER 87. |
| C3.2 · 2ec18c3 | DOT gives AIZLE 34 at J4. AVA and ORZO retain the referenced one-tile words. |
| C4.1–3 · 10297f4, e5bdd9a, 27fb2b7 | Filtered CANNERY includes B1 down for 85 at 360, 820 and 1440 px. |
| D1 · a7e4c0c | IVY shows one prompt, possible TIVY and JIVY at M1 and no MOUTHS at M4. |
| D2.1–2 · b7cc393, 993bb92 | Count each direction, start and end once. Check crosswords, blanks and supply. |
| D2.3–4 · 5bd5e32, d290220 | CITOLA closes row 1 access. NEOLITH closes column M. Both cards verified at 360 px. |
| E1 · 7bb2361 | A regression test verifies the selected placement through changing streamed results. |

CITOL at J2 uses the existing A to form CITOLA. Horizontal row 1 triple-word spans fell from 1 to 0.
Seven-tile spans anywhere fell from 21 to 13. NEOLITH reduced vertical seven-tile spans in M from 5 to 0
and total spans from 55 to 47. Counts use the same unseen pool on both boards. They cannot establish
opponent possession, the best block or win probability. The source fixtures remain unreviewed.

### Remaining timing and scope limits

- QI streamed all four examples after 1 of 350 placements at 88 ms. Completion took 8.21 s with the
  same five leaders as baseline. The full scan remains slow. Selected results survive both updates.
- At 360 px, from the Foresight click returning through opening Check draws and filling the filter,
  QI took 0.95 s and UM took 1.79 s. Two-tile checks cover bingos only. One-tile non-bingos show one play per word.
- From the Defensive click returning to visible evidence, IVY took 189 ms, NEOLITH 328 ms and CITOLA 292 ms.
  Including drawer interaction after the initial Foresight click, these took 1.12, 1.25 and 1.22 s.
  The full flow misses the one-second goal. These observations cannot isolate animation or network cost.
- Next measure tap, drawer readiness, request start and first paint on a physical phone before changing transitions.
  Recheck cold UM and wider search separately. Production and the Ongoing Game UI still need post-change replay.

All 456 tests across 90 files passed, along with typecheck, production build and whitespace checks.
Vite warned about chunks over 500 kB. Each implementation commit changed 13–48 code and test lines.
The [reference tests](../../server/lib/foresight-reference.test.ts) pin the comparison to the saved boards.
