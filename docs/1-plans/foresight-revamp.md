# Foresight revamp

**Mobile first across the backend, frontend and UI.** This plan covers Offensive and Defensive
Foresight on Manual Board and Ongoing Game. Tablet and desktop adaptations follow mobile acceptance.
Preserve existing behavior on those screens while mobile work proceeds.

See the [live Vercel audit](../3-inspections/foresight-vercel-audit.md) for production results,
the corrected guest inventory and outstanding QI and UM failures.

The [original intent](../foresight.md) is to decide whether a setup justifies sacrificing points now
and identify the danger it opens. The [audit](../foresight-audit.md) records the 38.3 s first result,
the skipped TRY selection and the impossible M4 warning. Those are local engine observations.
The one-second mobile goal still needs device measurements.

The [implementation record](#implementation-record) lists local commits, timing results and open checks.
A checked step has local verification. Open steps below include partially verified work.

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
- [x] **0b** Separate server time for dictionary loading, placement generation and continuation search.
  Verify the IVY run identifies time spent before the first populated response.
- [ ] **0c** Record the device, browser, network, cache state and position for both board pages.
  Keep cold runs, warm runs and cache hits separate.

## Phase 1 — Make the selected move trustworthy

- [x] **1a** Pin the exact pending placement ahead of alternatives. Select TRY sixth in the IVY
  summary and verify it appears first. Keep the observed opponent move distinct.
- [x] **1b** Project the pending move before checking existing hooks. After IVY, reject MOUTHS at
  occupied M4 and retain TIVY and JIVY at M1.
- [x] **1c** Validate crosswords for proposed hooks. Reject a dictionary extension with an illegal cross.
- [x] **1d** Distinguish unseen tiles from drawable tiles. Verify an empty bag can coexist with
  unknown opponent tiles. Check a blank-only hook separately.
- [x] **1e** Show evidence limits. Verify tile frequency cannot be read as opponent possession
  and a limited search never declares a play safe.

## Phase 2 — Return a useful mobile answer quickly

- [x] **2a** Reuse matching Analyze placements. Reject stale board, rack, dictionary or bag inputs.
- [x] **2b** Bound quick Offense to the selected move and a small shortlist using retained tiles.
  Verify scope is explicit and the real bag remains intact.
- [x] **2c** Let quick Defense start during deep Offense. Verify the client sends it immediately.
- [ ] **2d** Keep deep generation from blocking the server. Verify a concurrent quick request finishes
  before a long placement does. Split worker or scheduling changes into independently tested children.
- [x] **2e** Cancel obsolete server work. Verify editing the rack stops old work and ignores late events.
- [ ] **2f** Send compact updates only when useful content changes. Measure bytes and renders on a phone.
  Preserve partial results on stream failure.

## Phase 3 — Make the mobile drawer actionable

- [x] **3a** Lead with play, square, score and cost versus Analyze. Verify the IVY card explains
  the two points given up versus TIVY. Keep the board first and the rack directly below it.
- [x] **3b** Separate tiles kept, tiles needed together and alternate draws. Verify the player can
  distinguish a blank, a letter and a board coordinate without opening a glossary.
- [x] **3c** Show one legal danger first. Put unchanged board risks and supporting calculations
  under details. Verify warnings wrap on a 360 px screen without horizontal scrolling.
- [x] **3d** Preserve preview and return behavior. Verify selecting a future play stages only the
  current move, closes the drawer and never spends a predicted draw.
- [x] **3e** Offer deeper search explicitly. Keep quick results visible through loading, failure
  and reopen. Verify switching modes preserves the selected placement.

## Phase 4 — Verify mobile speed and decision quality

- [ ] **4a** Target p95 at or below one second from tap to first useful paint for each quick mode.
  Run 30 trials per condition on each page, including Defense during deep Offense. Report cold,
  warm and cached results separately. Count scoped no-findings, exclude spinners and report timeouts.
- [ ] **4b** Replay IVY, TRY, CITOLA, BIDE, blanks and endgames. Record illegal warnings, missed
  threats and top-five setup recall against reviewed examples. Compare decision time with manual play.
- [x] **4c** Check natural and blank scores separately. Verify the display distinguishes conditional
  points from expected totals and states whether an intervening move was modeled.
- [ ] **4d** Keep distinct squares separate when grouping the same word. Verify deep search can
  still discover a reviewed setup outside the quick shortlist.

## Phase 5 — Adapt tablet and desktop after mobile acceptance

- [ ] **5a** Verify tablet portrait and landscape with touch, board above rack and no clipped controls.
- [ ] **5b** Adapt the desktop inline panel and keyboard navigation. Verify the same input produces
  the same placement, score, warnings and scope as mobile using the shared backend.
- [ ] **5c** Repeat the mobile checks after wider layout changes. Record regressions before release.

## Implementation record

Local commits on 20 December 2026. Every implementation commit includes at most 50 added and deleted
code and test lines combined. Documentation records cross-page behavior in the
[mobile action map](../mobile-board-action-map.md). The [audit](../foresight-audit.md) describes the earlier build.

| Step | Local commits | Verified outcome |
| --- | --- | --- |
| 0a, 0b | `0a4c563`, `c09be0c` | Separate server stages and the first populated browser result. |
| 1a–1c | `46666e0`, `6775eaf`, `2cbb044` | TRY first, M4 closed, M1 open, illegal cross rejected. |
| 1d–1e | `db6eb99`, `e143fe1` | Hidden tiles stay distinct from the drawable pool. Blank-only hooks covered. |
| 2a | `3d7a8b5` | Reject stale placements and reuse legal scores. |
| 2b.1–3 | `0b1402a`, `e6bc978`, `0714828` | Check up to five Analyze placements with kept tiles. |
| 2b.4 | `4a3b2e7` | Local HTTP checks separate quick, expanded and selection-specific cache entries. |
| 2b.5 | `0381d8f` | Isolated dictionary setup in the HTTP suite. All 443 tests passed. |
| 2c | `18c57f3` | Independent Offensive and Defensive requests. |
| 2d.1, 2e | `093d3e1`, `012562f` | Yield and stop at placement boundaries. Single placements remain synchronous. |
| 2d.2 | `d5be29e` | Concurrent request regression uses a small deterministic dictionary. |
| 2f | `23574f6` | Changed leaders stream once, preserving partial groups. |
| 3a–3c | `dd3b14d`, `b37824c`, `a032a9f` | Point cost, kept tiles, draw options and new hooks appear separately. |
| 3d.1–3 | `26270b1`, `66e3909`, `7cf14ab` | Compact drawer, staged IVY survives reopening, both modes reachable. |
| 3d.4 | `e756997` | Document drawer behavior and the existing shared Analyze request in Game. |
| 3e.1–2 | `48120e9`, `fd5f948` | Wider search is optional. Quick results remain available. |
| 4b | `b243f64` | Confirmed ABIDE remains open at D1 and CITOLA is checked at J2. |
| 4c | `5d9a5f5` | Equal draw chances can have different scores for a blank and a natural tile. |
| 4d.1–2 | `5a5e404`, `2fd0ea6` | Separate locations and directions. Check beyond the shortlist. |
| 4d.3 | `269fadb` | Reserve a quick result for a direct legal extension such as TIVY. |
| 3e.3 | `61124af` | Keep wider selection independent and show the physical draw required. |

### What a result means

Quick Offense checks the selected placement first, then fills the shortlist from Analyze. The server
matches each placement against legal moves. It shows up to three next plays per placement using retained
tiles. The current order follows selection and Analyze. Wider search checks all current placements
for follow-ups needing at most **one** newly drawn tile. It preserves the real refill size for odds.
Neither mode predicts an intervening opponent move. Multi-letter draw setups are outside these UI checks.

Defense prioritizes the selected play. It checks exposed one-letter extensions and separates pre-existing
risks. The opponent rack remains unknown. CITOLA's tactical safety along the triple-word lane remains
unverified. The test confirms its placement and rules out an unsupported block recommendation.

### 0c, 4a and 5 — Browser checks

Headless Google Chrome with local guest data and a loopback server. The IVY position used the reference
board and rack on both pages. Timings use the request action mark through two animation frames after
usable content renders. These approximate paint and exclude the time a player spends choosing a move.
They are local browser measurements. Physical phones, cellular networks and production cold starts remain
unverified.

- On a production client build, 30 repeated cached switches per mode at 360 px gave p95 values of
  33 ms for each Manual mode and under 35 ms for each Game mode.
- An earlier stress run overlapped the full suite and another browser run. One automation click timed out
  at four seconds even though the Defensive results subsequently appeared. This remains relevant under load.
- Replayed the IVY preview and checked JIVY during wider search at 360, 768, 820, 1024 and 1440 px on both
  pages. The document fit each viewport. The 1024 and 1440 px checks included keyboard activation.
- All nine Foresight board JSON fixtures still carry `reviewed: false`. Measuring recall and comparing
  decision time with a player require reviewed labels and manual timing data.

### IVY timing results

Thirty fresh 360 × 800 browser contexts per page on the development server. Each staged IVY,
reopened quick results, started wider search and switched to Defense. The server stayed warm
and could reuse matching responses. These are p95 values rounded to whole milliseconds.
No automation timeouts occurred in this separate run. The later TIVY visibility change and
wider panel refinements were outside this sample.

| Page | First Offensive check | Reopen with IVY selected | Defense after starting wider search |
| --- | ---: | ---: | ---: |
| Manual Board | 74 ms | 62 ms | 88 ms |
| Ongoing Game | 149 ms | 74 ms | 84 ms |

Direct CSW2024 engine replay with all 84 unseen tiles bypassed the response cache. Dictionary
loading took 326 ms once. Across 30 warm calls per mode the p95 was 34 ms for quick Offense and
1.2 ms for Defense. One wider run produced its first group in 57 ms and finished 148 placements
in 13.64 s. This used the one-new-tile scope. The original 38.3 s observation covered the first
placement of a substantially broader search. Do not compare the two as equivalent workloads.

Final smoke checks confirmed TIVY at M1 in the quick results and JIVY in Defense on both pages
at 360 and 1024 px. The production build, typecheck and full Vitest run passed. The largest code
change in a single step was 43 lines including deletions. Remaining open checks include real devices,
cold and warm measurements isolated from cache hits, server responsiveness on difficult individual
placements, phone rendering costs and reviewed decision quality.
