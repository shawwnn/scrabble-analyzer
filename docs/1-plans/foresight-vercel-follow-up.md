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
