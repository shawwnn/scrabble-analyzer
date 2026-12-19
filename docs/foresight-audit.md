# Foresight audit and recovery plan

20 December 2026 · Scrabble Analyzer · revision `1f0e494` · Manual Board and Ongoing Game

Follow the [mobile-first revamp plan](1-plans/foresight-revamp.md) for implementation and verification.

**Start with the selected move.** Show what it scores, what you keep, one useful next play and
one legal danger. Make wider searches optional. On one reference board the first Offensive result
took **38.3 seconds**. Defensive could answer in milliseconds but skipped the selected play and
reported an occupied square in separate checks. A faster spinner would leave all three problems.

## Why this started and where it changed

The [original concept](foresight.md) asks whether giving up points now buys a better next turn.
Offense should also find setups missed by Analyze. Defense should identify a specific reply you
open or evidence of an opponent's plan. The practical test is whether a player can decide faster
and with more confidence than checking by hand. The reported experience fails that test.

- Early [reference positions](../server/gameplay-references/single-turn/FORESIGHT_FIXTURES.md) and
  [defensive plans](1-plans/foresight-defensive-implementation-phases.md) captured specific tactical questions.
  Fixture intent is valuable. A submitted move alone does not establish the best move.
- [Progressive loading](1-plans/foresight-progressive-loading-phases.md), including `2473c0d` and `2a645ae`,
  introduced candidate updates and early status.
  An early message can arrive with zero usable moves. The plan still lists live UI acceptance as pending.
- `cf5d06e` serialized modes.
  One long search now determines when the other may start. Either mode can be first.
- `28ac55f` replaced up to five supplied words with every legal current placement, included refills after
  bingos and changed ranking.
  Better discovery potential, much more work before completion. Five is now an output limit. The current loop
  emits groups only after finishing a placement.

This history identifies changes in behavior. There is no before-and-after user timing or evidence
that one commit explains every complaint.

## What I reproduced

Local Node 24.18.0, CSW2024,
[IVY incident](../server/gameplay-references/single-turn/foresight-incidents/foresight-defensive-ivy-live-hooks.json).
Use its occupied squares and rack L B T R Y V I. Subtract both from the standard distribution
to get 84 unseen tiles including blanks. These are direct engine timings, excluding network,
queue, shared Analyze and browser paint. One local sample cannot establish production percentiles.

- Loading the dictionary in a fresh process took 345 ms.
- Run `searchForesightScenariosProgressively` with that pool and default depth, serializing progress.
  148 placements counted in 17 ms. First populated update at 38,302 ms for TIVY. The two progress bodies
  totaled 58,899 bytes.
- Stop at first callback past 15 seconds.
  The callback could only stop after placement one. Total completion time remains unknown. Costs vary by
  placement.
- Run `searchDefensiveForesight` with IVY pending and first five score-sorted moves, dictionary loaded.
  29.8 ms first call, 0.47–0.80 ms over three repeats. Twelve warnings across five groups.
- Diagnostic only, first five Analyze summary moves with an empty pool to isolate retained tiles.
  19.8 ms for all five. This changes the question and omits draw-dependent plays. Implement an explicit scope
  before shipping this shortcut.

**Two reproducible errors** using `analyzeBoard` summary suggestions on that position

1. Pass all ten suggestions with the sixth, TRY, as `pendingMove`. The returned groups are
   TIVY, IVY, VLY, BYRL and BY. TRY is missing. With an empty candidate list the same pending
   move gets its own group. A player can spend time reading the wrong analysis.
2. Inspect IVY at M2 down. Its Y occupies M4 and makes MOUTHY. Defense still lists MOUTHS
   at M4. The original board warning repeats across all five groups. Keep the legitimate
   possibilities TIVY and JIVY at M1 and reject MOUTHS at M4 after IVY.

## Bottleneck inventory

P0 affects the immediate decision. P1 affects quality or scale. P2 is follow-up work.
The timings above are measured. Other costs below follow from code and need profiling to quantify.

### Waiting and responsiveness

- **P0** [Queue](../client/lib/sequential-foresight-queue.ts) runs one job with one waiting slot. The 120 s
  timeout starts on execution. Reselecting the active or cached job can clear the waiting job.
  Keep quick checks independent of deep work. Test rapid mode switches and explicit cancellation.
- **P0** [Offensive loop](../server/lib/foresight-search.ts) regenerates current plays despite Analyze. Each
  placement runs synchronous future generation before yielding. A busy Node process can delay even independent
  Defensive requests.
  Reuse matching Analyze placements for a quick pass. Isolate deep CPU work in a bounded worker or yield
  inside generation. Changing the client queue alone is insufficient.
- **P0** [Future search](../server/lib/foresight-future-branches.ts) rebuilds and validates each board,
  generates with up to seven constrained wildcard slots, expands real and blank variants, then deduplicates
  and sorts. The 96-route scoring cap comes late.
  Bound work before expansion. Start with retained tiles, then targeted single-letter extensions. Preserve
  broad discovery on demand.
- **P1** [Probability](../server/lib/foresight-probability.ts) recounts tiles and runs combinatorics per
  physical path. Blank-inclusive odds are cached only within a placement.
  Reuse counts and cache by pool, refill size, requirement and probability type. Profile generation and odds
  separately.
- **P1** [Route](../server/routes/foresight.ts) writes full snapshots after each placement including the same
  branches in scenarios and groups. No response backpressure handling or disconnect check in the loop.
  [Client](../client/lib/foresight-api.ts) parses every event.
  Stop obsolete work, throttle unchanged updates, send one representation and respect write pressure.
- **P1** Completed Offensive cache holds eight keys for five minutes. Client cache clears on position change.
  Cold dictionary load, fresh positions, concurrent misses and [Game](../client/pages/Game.tsx) shared Analyze
  misses still cost time.
  Record each stage and deduplicate identical in-flight work. Keep position invalidation.
- **P1** [Panel](../client/components/analyzer/ForesightPanel.tsx) displays elapsed time only with groups.
  Progress timer starts after enumeration. Cached completion retains original duration.
  [Defense](../server/routes/foresight-defensive.ts) returns one JSON response.
  Measure click to usable result including queue. Separate waiting, processing and cached time. No deliberate
  animation delay found.
- **P2** [Warning collection](../server/lib/foresight-defensive-warning-collection.ts) repeats board scans per
  candidate and hook lookup twice. Known-rack comparisons and replies can repeat Analyze.
  Compute baseline once, reuse projected results. Measure again before optimizing this already fast sample.

### Accuracy and trust

- **P0** [Defensive search](../server/lib/foresight-defensive-search.ts) prioritizes opponent evidence,
  otherwise the first five candidates ahead of pending. Known-rack comparison considers ten, so a recommended
  block can lack a displayed group.
  Pin the exact selected placement first. Separate observed opponent moves from proposed plays. Always explain
  the recommended block.
- **P0** [Existing hooks](../server/lib/foresight-defensive-existing-hooks.ts) use the old board. [New
  hooks](../server/lib/foresight-defensive-hook-candidates.ts) check bounds, letter counts and dictionary
  spelling. Neither proves all resulting crosswords legal. Literal counts miss blank-only routes.
  Project first, validate every affected word and square, then distinguish newly opened, unchanged and closed
  dangers.
- **P0** [Request builder](../client/lib/defensive-foresight-request.ts) sends no opponent rack from either
  page. [Reply search](../server/lib/foresight-defensive-replies.ts) and block comparison require it. Hook
  percentage is a letter's share of the pool. Small-play signals are heuristics.
  Show evidence limits. Use only legitimately known tiles. Avoid treating a tile fraction as opponent
  possession or a clean report as safety.
- **P1** [Tile state](../client/lib/foresight-tile-state.ts) distinguishes derived Manual inventory from
  persisted Game inventory. Requests send arrays without that distinction. An empty draw bag can coexist with
  an opponent holding useful tiles.
  Carry source, unknown rack size and drawable count separately. Test late-game and confirmed-empty cases.
- **P1** [Comparator](../shared/foresight.ts) prefers a future move, fewer missing tiles, higher draw odds,
  then projected points before weighted score. A weak zero-draw route can outrank a much stronger one-tile
  opportunity.
  Explain the ordering. Show the immediate cost versus Analyze and separate reliable plays from speculative
  upside.
- **P1** [Branch scoring](../server/lib/foresight-future-branches.ts) multiplies one score by odds that
  include blanks. A blank can score less. This omits fallback plays and both pages omit the intervening
  opponent move.
  Label conditional points and tile odds separately. Test natural versus blank scoring. Reserve expected
  totals for a model covering distinct outcomes.
- **P1** Heuristics select up to 96 routes, 12 visible branches and five current words. Grouping by spelling
  can hide different squares or merge alternate draws across placements. Extension detection uses text alone.
  Bingo counts sample up to 12 routes before final rescoring.
  Retain placement identity, check geometry and disclose coverage. Keep the selected placement visible as
  rankings change.
- **P1** [Replay tests](../server/gameplay-references/single-turn/foresight-replay.test.ts) verify projection
  and rack subtraction. The real-dictionary [IVY search test](../server/lib/foresight-search.test.ts) uses an
  empty bag.
  Add full-pool latency checks and reviewed expected moves, forbidden warnings, coordinates and scores. Track
  misses separately from false alarms.

## Make the first result readable

I could not locate a fixed legend for “X, W, Y, Z … T, U, V”. The exact row remains unidentified.
The [Offensive cards](../client/components/analyzer/ForesightCandidateGroupSummary.tsx) concatenate
kept letters and list draw tiles. [Defense](../client/components/analyzer/DefensiveWarningSummary.tsx)
can truncate a reply list and show a bare percentage. Use explicit verbs and reveal details on demand.

| Current term | Plain meaning |
| --- | --- |
| Leave LBTR | You keep L, B, T and R. These are individual tiles. |
| Draw X, W | You need both tiles. Other options are separate. A question mark means a blank. |
| Hook | Add one letter to an existing word. M1 means column M, row 1. |
| Bingo monitor | Sample of plays using all seven rack tiles. |
| Supporting move / continuation | Play now / possible next play if the board stays open. |

**Example first card**

> Play **IVY at M2 down for 32**. TIVY scores 34 now, so IVY costs 2 points.
> Keep **L B T R**. If M1 stays open, add your T there next turn to make **TIVY**.
> An opponent with J could take M1 first for **JIVY**. Their rack is unknown.

Move alternate draws, detailed arithmetic, bingo samples and unchanged board risks under details.
The [current preview](../client/components/analyzer/ForesightCandidateGroupSummary.tsx) targets the
supporting move. Label it “Preview IVY now” and distinguish the future square visually.

## Delivery order

1. **Today, fix the selected move and false alarms first.** Add the TRY and IVY tests above,
   pin the pending placement, validate projected hooks and show the evidence limit. Require both
   positive and negative assertions. Keep unrelated baseline warnings out of the first card.
2. **Today, prototype a one-second answer.** Reuse matching Analyze data. Check the selected
   placement and a small shortlist for plays using kept tiles. Run quick Defense independently.
   Keep deep work opt-in and isolated. Label partial scope, show one clear card and preserve
   Analyze. Do not silently substitute an empty bag or discard setups outside the shortlist.
3. **Before release, verify speed and accuracy together.** Target p95 ≤1 s from tap to first
   useful answer per mode, including Defense requested during deep Offense. Count a scoped
   no-finding result, exclude spinners and empty progress. Run 30 trials per condition on Manual
   and Game, separating cold, warm and cache hits. Include IVY, CITOLA, BIDE, blanks and endgame.
   Log queue, Analyze, dictionary, generation, scoring, transfer, paint and final completion.
   Check that switching modes or editing a tile cannot show stale results.
4. **Then tune deep search.** Profile the expensive stages, repair probability and placement
   grouping, and compare reviewed setups against Analyze. Track top-five setup recall, illegal
   warnings, missed legal threats and time to decide versus manual review. Update the
   [board action map](mobile-board-action-map.md) with any action changes when implemented.

Audit verification ran `pnpm vitest --run foresight` with 73 passing tests across 21 files.
No production changes, device timings or complete deep-search benchmark are included.
