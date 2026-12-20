# Hint training decision log

Started 2026-12-20 on `feature/hint-training` from `main` at `6c5ba2d`.

**Current stage** — Planning only. No feature code or board actions have changed.
Q1 and Q2 are settled. Resume with Q2a for multiple dictionaries, then Q3–Q6.

**Goal** — Let a player try to find a competitive move independently before seeing the answers. Measure success by how little help the player needs.

## Confirmed decisions

| ID | Decision | What to preserve |
| --- | --- | --- |
| D1 | Support Manual Board and Game. | Both use the same clue logic. Design for mobile first. Desktop comes later. |
| D2 | Keep Hint and Analyze available as distinct actions. | A player can ask for help, open full analysis whenever they choose, then return to hints. Hint alone must never open results or preview an answer. |
| D3 | Use the three highest-scoring distinct words from the initial Analyze results. | Analyze owns the search. Hint reads its output. No hint-specific query, endpoint, placement lookup, or second search. |
| D4 | Preserve revealed clues for the same challenge. | Opening Analyze midway must preserve progress. Once all available hints are revealed, every further Hint tap shows the complete set again, even after switching controls. |
| D5 | Reuse the strip above the board for mobile hints. | Inspect existing status, last move and placement navigation behavior before settling the layout. Flag overlap and ask for a decision before changing or hiding controls. |
| D6 | Work in stages. | Computation first, then mobile UI inspection and decisions, then integration in both modes. Defer desktop work. |
| D7 | Q1 resolved (B). Count each word once. | Rank each distinct word by its highest-scoring placement in the initial results. Another placement of the same word cannot take a second slot. |
| D8 | Q2 resolved. Analyze owns dictionary selection. | Both buttons use the same dictionary logic, defaults and overrides even when Hint opens first. Hint has no separate dictionary list, selector or fallback. Future changes belong in Analyze and flow through to Hint. |

## How Hint should follow future Analyze changes

At the starting commit, [Manual Board](../client/pages/AnalyzerManual.tsx) and
[Game analysis](../client/components/game/GameAnalysisPanel.tsx) both use
[the shared analysis cache](../client/lib/shared-analysis-cache.ts). It reuses
completed results and in-flight promises for matching requests. Each caller
currently builds its own request. The cache alone cannot prevent their options
from drifting.

Proposed implementation contract for D3

1. Give Analyze one reusable way to build and run the initial request. Keep each mode's board and rack sourcing, eligibility checks, warmup, dictionary warnings and overrides. Separate obtaining data from opening results.
2. Whichever button runs first starts normal Analyze work if needed. The other joins that work or reads its result. Repeated taps must never start competing searches.
3. Derive clues locally from the original points-ranked candidates. Keep the player's hint progress separate from the result cache and from the visibility of either panel. Changing a display sort or opening a preview should not rewrite clues.
4. When Analyze changes its dictionaries, request options, ranking or result shape, update the shared path and its tests. Avoid copying today's settings into Hint. Revisit D3 explicitly if Analyze stops providing enough scoring data.

[Analyze groups](../client/lib/suggestion-groups.ts) expose the best placement
for each word. For example, BREAK at 48 and 46, BRAKE at 44 and BAKER at 42
yield BREAK (48), BRAKE (44) and BAKER (42). Verify that the initial response
covers the ranking without fetching more placements.

Both modes currently request CSW2024 and NWL2023. Analyze can display separate
dictionary sections. Q2a concerns how to form one quiz from those sections,
not which dictionaries to request.

## Proposals awaiting approval

- Begin with an unaided attempt. Offer optional clues about strategy, board area, rack tiles and word length. Skip obvious or revealing clues. Keep every clue consistent with at least one remaining candidate.
- Let the player check a tentative move repeatedly without submitting it. Give broad feedback before showing exact ranks or score gaps. Never automatically reveal the solution.
- Keep training preferences, statistics and desktop layout on the backlog. The earlier suggestion to replace Analyze with Hint by default has no approval.

## Open decisions

Record each answer here, promote confirmed choices to the decision table, and append a dated entry below. Keep old IDs when a choice changes.

| ID | Ask at | Question | Suggested starting point |
| --- | --- | --- | --- |
| Q2a | Computation | When Analyze returns multiple dictionary sections without one overall ranking, which words qualify for the quiz? | Pool the sections, count each word once at its best score and retain its dictionary labels. Follow any shared overall ranking Analyze provides. |
| Q3 | Computation | What counts as success with ties or fewer than three candidates? | Accept legal scores at or above the last qualifying score. Avoid unsupported rank claims. |
| Q4 | Computation | Should clues narrow toward one target or always describe all three? How many levels? | Start with shared clues, narrow consistently, offer up to four useful clues. |
| Q5 | Computation | Which changes start a new challenge? Should progress survive reloads? | Keep progress across shuffle, temporary attempts and previews. Reset on a real position, dictionary or turn change. Start with session-only progress. |
| Q6 | Computation | Is checking attempts part of the first release? How should Manual distinguish an attempt from editing the board? | Keep the challenge position separate from draft tiles. Decide feedback detail before implementing checks. |
| Q7 | Mobile review | Does the first tap show a clue or start an unaided challenge? Does reopening midway advance it? | Reopen at the current level with an explicit Next hint action. |
| Q8 | Mobile review | Where do both buttons go? What happens when hints compete with last move, placement arrows or a warning? | Inspect narrow screens together before choosing priority, expansion and dismissal. |
| Q9 | Mobile review | Should Hint appear on opponent, historical, completed or read-only turns? | Start with playable user turns and Manual Board. Keep existing Analyze access. |

## Verification checklist by stage

### 1. Shared computation

- [ ] Trace the initial response in both modes. Resolve Q2a and Q3–Q6.
- [ ] Change Analyze’s dictionary configuration in a test. Verify Hint follows it in both modes and both button orders without changes to Hint.
- [ ] Count analysis calls for Hint first, Analyze first, rapid alternating taps and cached results. Expect one initial search per uncached matching request and zero additional searches for clues.
- [ ] Test empty results, one or two candidates, ties, duplicate words, blanks, opening moves, conflicting dictionaries and clues that would give away the answer.
- [ ] Test failed requests, retry, dictionary override and a late response after a position change. Never show stale hints.

### 2. Mobile inspection before integration

- [ ] Inspect Manual's [PlacementCycler](../client/components/PlacementCycler.tsx) and Game's [LastMoveIndicator usage](../client/pages/Game.tsx) with status text, previews and arrows.
- [ ] Check narrow widths, long clues, all hints reopened, drawer transitions and touch targets. Keep the board first and the rack directly below it. Show any conflicts to the user and settle Q7–Q9 before changing the layout.

### 3. Mobile integration

- [ ] Verify Hint → partial clues → Analyze → Hint preserves progress in both modes. Verify all clues → other controls → Hint repeatedly restores every clue.
- [ ] Verify hidden results do not leak through previews, selected moves or announcements. Checking an attempt must never submit a turn.
- [ ] Update the [mobile board action map](mobile-board-action-map.md) in the same change as the board actions, including IDs, icons, states, nested flows and return paths.

### 4. Desktop follow-up

- [ ] Revisit desktop controls after mobile sign-off. Reuse the shared computation.

## Change history

| Date | Record |
| --- | --- |
| 2026-12-20 | Captured D1–D6, separated earlier proposals from commitments and opened Q1–Q9. |
| 2026-12-20 | Resolved Q1 and Q2 as D7 and D8. Opened Q2a for the case where Analyze returns separate dictionary rankings. |
