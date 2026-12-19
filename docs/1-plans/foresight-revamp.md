# Foresight revamp

**Mobile first across the backend, frontend and UI.** This plan covers Offensive and Defensive
Foresight on Manual Board and Ongoing Game. Tablet and desktop adaptations follow mobile acceptance.
Preserve existing behavior on those screens while mobile work proceeds.

The [original intent](../foresight.md) is to decide whether a setup justifies sacrificing points now
and identify the danger it opens. The [audit](../foresight-audit.md) records the 38.3 s first result,
the skipped TRY selection and the impossible M4 warning. Those are local engine observations.
The one-second mobile goal still needs device measurements.

## Rules for every implementation phase

- Prefer the smallest complete change. **50 changed code lines is the ceiling.** Aim well below it.
  Count additions plus deletions across source and tests for the entire phase or subphase.
  Keep every changed line within **120 characters**, including documentation.
- Split oversized work before coding. Give each child an ID, one outcome and an independent check.
  For example, split 2b into 2b.1 for request scope and 2b.2 for the search bound. Track the children
  individually. The parent then summarizes them and carries no extra implementation.
- Apply DRY, KISS and SOLID. Reuse existing validators, move identities and request helpers.
  Give each unit one responsibility. Avoid speculative abstractions, duplicate page logic, unrelated
  formatting and compressed code that only serves the line limit.
- Document **or** commit each completed phase or subphase locally before starting the next.
  Record its ID, change, verification result and remaining limitations in the log below or in the
  local commit message. A planned checkbox alone does not record completion.
- Check the whole change, including new files. Review staged additions and deletions with
  `git diff --cached --numstat`, check width and run `git diff --cached --check` plus relevant tests.
  Split again if a check fails on size. Keep the behavior and its regression coverage together.
- Follow the [mobile action map](../mobile-board-action-map.md). Update it in the same change as
  any action or nesting change, including icon, surface, states, return path and stable action ID.

## Phase 0 — Establish the mobile baseline

- [ ] **0a** Capture tap, request start and first usable paint on a phone. Verify an empty progress
  message never ends the timer.
- [ ] **0b** Separate server time for dictionary loading, placement generation and continuation search.
  Verify the IVY run identifies time spent before the first populated response.
- [ ] **0c** Record the device, browser, network, cache state and position for both board pages.
  Keep cold runs, warm runs and cache hits separate.

## Phase 1 — Make the selected move trustworthy

- [ ] **1a** Pin the exact pending placement ahead of alternatives. Select TRY sixth in the IVY
  summary and verify it appears first. Keep the observed opponent move distinct.
- [ ] **1b** Project the pending move before checking existing hooks. After IVY, reject MOUTHS at
  occupied M4 and retain TIVY and JIVY at M1.
- [ ] **1c** Validate crosswords for proposed hooks. Reject a dictionary extension with an illegal cross.
- [ ] **1d** Distinguish unseen tiles from drawable tiles. Verify an empty bag can coexist with
  unknown opponent tiles. Check a blank-only hook separately.
- [ ] **1e** Show evidence limits. Verify tile frequency cannot be read as opponent possession
  and a limited search never declares a play safe.

## Phase 2 — Return a useful mobile answer quickly

- [ ] **2a** Reuse matching Analyze placements. Reject stale board, rack, dictionary or bag inputs.
- [ ] **2b** Bound quick Offense to the selected move and a small shortlist using retained tiles.
  Verify scope is explicit and the real bag remains intact.
- [ ] **2c** Let quick Defense start during deep Offense. Verify the client sends it immediately.
- [ ] **2d** Keep deep generation from blocking the server. Verify a concurrent quick request finishes
  before a long placement does. Split worker or scheduling changes into independently tested children.
- [ ] **2e** Cancel obsolete server work. Verify editing the rack stops old work and ignores late events.
- [ ] **2f** Send compact updates only when useful content changes. Measure bytes and renders on a phone.
  Preserve partial results on stream failure.

## Phase 3 — Make the mobile drawer actionable

- [ ] **3a** Lead with play, square, score and cost versus Analyze. Verify the IVY card explains
  the two points given up versus TIVY. Keep the board first and the rack directly below it.
- [ ] **3b** Separate tiles kept, tiles needed together and alternate draws. Verify the player can
  distinguish a blank, a letter and a board coordinate without opening a glossary.
- [ ] **3c** Show one legal danger first. Put unchanged board risks and supporting calculations
  under details. Verify warnings wrap on a 360 px screen without horizontal scrolling.
- [ ] **3d** Preserve preview and return behavior. Verify selecting a future play stages only the
  current move, closes the drawer and never spends a predicted draw.
- [ ] **3e** Offer deeper search explicitly. Keep quick results visible through loading, failure
  and reopen. Verify switching modes preserves the selected placement.

## Phase 4 — Verify mobile speed and decision quality

- [ ] **4a** Target p95 at or below one second from tap to first useful paint for each quick mode.
  Run 30 trials per condition on each page, including Defense during deep Offense. Report cold,
  warm and cached results separately. Count scoped no-findings, exclude spinners and report timeouts.
- [ ] **4b** Replay IVY, TRY, CITOLA, BIDE, blanks and endgames. Record illegal warnings, missed
  threats and top-five setup recall against reviewed examples. Compare decision time with manual play.
- [ ] **4c** Check natural and blank scores separately. Verify the display distinguishes conditional
  points from expected totals and states whether an intervening move was modeled.
- [ ] **4d** Keep distinct squares separate when grouping the same word. Verify deep search can
  still discover a reviewed setup outside the quick shortlist.

## Phase 5 — Adapt tablet and desktop after mobile acceptance

- [ ] **5a** Verify tablet portrait and landscape with touch, board above rack and no clipped controls.
- [ ] **5b** Adapt the desktop inline panel and keyboard navigation. Verify the same input produces
  the same placement, score, warnings and scope as mobile using the shared backend.
- [ ] **5c** Repeat the mobile checks after wider layout changes. Record regressions before release.

## Completion log

| ID | Change | Verification | Remaining work |
| --- | --- | --- | --- |
| Planning | Recorded mobile priorities and phase limits | Reviewed against audit and action map | 0a onward |
