# Hint training decision log

Started 2026-12-20 on `feature/hint-training` from `main` at `6c5ba2d`.

**Current stage** — Planning only. No feature code or board actions have changed.
Computation decisions are recorded. Next, build and test candidate selection from the shared Analyze response before wiring up any controls. Q7–Q11 belong to the later mobile review.

**Goal** — Let a player try to find a competitive move independently before seeing the answers. Measure success by how little help the player needs.

## Confirmed decisions

| ID | Decision | What to preserve |
| --- | --- | --- |
| D1 | Support Manual Board and Game. | Both use the same clue logic. Design for mobile first. Desktop comes later. |
| D2 | Keep Hint and Analyze available as distinct actions. | A player can ask for help, open full analysis whenever they choose, then return to hints. Hint alone must never open results or preview an answer. |
| D3 | Use up to three highest-scoring distinct words from the initial Analyze results. | Analyze owns the search. Hint reads its output. No hint-specific query, endpoint, placement lookup, or second search. |
| D4 | Preserve revealed clues for the same challenge. | Opening Analyze midway must preserve progress. Once all available hints are revealed, every further Hint tap shows the complete set again, even after switching controls. |
| D5 | Reuse the strip above the board for mobile hints. | Inspect existing status, last move and placement navigation behavior before settling the layout. Flag overlap and ask for a decision before changing or hiding controls. |
| D6 | Work in stages. | Computation first, then mobile UI inspection and decisions, then integration in both modes. Defer desktop work. |
| D7 | Q1 resolved (B). Count each word once. | Rank each distinct word by its highest-scoring placement in the initial results. Another placement of the same word cannot take a second slot. |
| D8 | Q2 resolved. Analyze owns dictionary selection. | Both buttons use the same dictionary logic, defaults and overrides even when Hint opens first. Hint has no separate dictionary list, selector or fallback. Future changes belong in Analyze and flow through to Hint. |
| D9 | Q2a resolved. Combine results across Analyze’s dictionaries. | Pool the initial results, keep each word’s best score and select the top three unique words overall. Retain every dictionary that returned each word before trimming to three. |
| D10 | Show a small dictionary label for exclusive results. | When Analyze compares multiple dictionaries and only one returns the word, show “CSW2024 only” using the actual dictionary name. Omit the label for shared words and single-dictionary searches. Keep hidden answers hidden. |
| D11 | Q3 resolved. Ties at the third-place score count. | Keep three unique words for clues. Any legal placement scoring at least the third word’s best score succeeds, even if the attempted word is outside that set. Use the actual placement score. |
| D12 | Train board vision, scoring strategy and vocabulary. | Help players spot opportunities on the board, understand how to earn more points and find words themselves. See D13 for clue order. |
| D13 | Use adaptive progression (option B). | Choose the first clue from opportunities in the top moves, such as a hook, parallel play or premium square. Each later clue becomes more specific while staying consistent with all earlier clues. |
| D14 | Help the player find any of the top three moves. | All three are valid hint targets. Clues need not lead to the highest-scoring move. D11 still governs which attempts count as successful. |
| D15 | Offer at most four hints per position. | Stop earlier when useful, distinct clues run out. After the last clue, every Hint tap shows all unlocked clues again. Only Analyze reveals the answer. |
| D16 | Q5 resolved. Keep unlocked hints for the same challenge, including after refresh. | Preserve progress across rack shuffles, Analyze, previews, Tile Bag, Menu, draft placements and undoing attempts. Reset when the original board, actual rack letters or Analyze dictionary selection changes, or a game turn is submitted. |
| D17 | Show the exact point gap when checking an attempt. | For a legal move below the cutoff, subtract the actual score from the qualifying score. With 35 against 43, show “8 points short of the top 3.” At or above the cutoff, confirm success. Keep the answers hidden. |
| D18 | Reuse the status strip above the board for five seconds. | Temporarily show attempt feedback in Game’s LastMoveIndicator or Manual Board’s PlacementCycler. Then restore the previous label or preview. If the underlying state changed, show the current status instead of stale text. |
| D19 | Check a tentative move on demand, even before the first hint. | Checking never consumes, reveals or resets a clue, opens results or submits a move. Use the same Analyze computation and D17–D18 feedback at every hint level. Idle time alone never triggers a check. |
| D20 | Mobile and tablet only — hold Hint for two seconds. | Keep the gesture hidden on the visible button. A completed hold checks once. Releasing it must not also trigger a tap. A normal tap requests a hint. |
| D21 | Desktop follow-up — provide a separate Check button. | Use the same check action as the compact layouts. Desktop Hint has no hold gesture. Defer layout and implementation until after mobile. |
| D22 | Q6 resolved. Detect Manual Board attempts automatically by tile source. | Rack tiles form a tentative move. Alphabet editor tiles are permanent board edits. Check uses the board and full rack from before the first tentative tile, even if the player never pressed Hint. No training toggle is required. |
| D23 | Q6a resolved. Keep tentative tiles in place during nonconflicting permanent edits. | Apply the edit to the underlying board, reset hints and refresh the challenge through shared Analyze. Evaluate the draft against the revised board and full rack, excluding tentative tiles from the underlying board. |
| D24 | Q6b closed. Preserve existing occupied-square behavior. | Leave unrelated board editing behavior unchanged. Hint adds no replacement gesture, automatic swap or confirmation prompt. |
| D25 | Q3a resolved. Use all available words up to three. | With two distinct words, use both. With one, use that word alone. Apply the score cutoff to the last available qualifying word. If Analyze succeeds with no playable words, show “No playable words found.” Skip clues and score comparisons. |
| D26 | Q4 resolved for the first version. Use the eight adaptive clue categories below. | Prefer useful shared clues, progress from broad to specific and keep at least one move consistent with every clue. Skip spoilers and repetition. Use only existing Analyze data and local board rules. |

## Adaptive clue guide

These examples illustrate possible messages. The row order does not prescribe
the order of hints. Choose only clues supported by the actual position.

| Category | Example shown to the player | When it helps and what to avoid |
| --- | --- | --- |
| Board vision | Explore the lower half of the board. | Use a broad region containing the new tiles. Skip a region that splits the placement or merely points to the opening square. |
| Scoring strategy | Look for a way to multiply a tile’s score. | Check newly covered premium squares. Distinguish letter from word bonuses. A blank on a letter premium earns no extra points. |
| Parallel play | Try forming multiple words in one play. | Use actual crosswords. Only suggest playing alongside another word if the board geometry supports it. |
| Hook | Try extending an existing word. | Verify that a new tile extends an existing word at one end. A simple crossing is insufficient. |
| Vocabulary | Think of a six-letter word. | Count the full main word, including existing letters. Avoid spelling fragments or clues that give away a short answer. |
| Rack utilization | Consider using your Z. | Check the tiles played from the rack. An existing Z or a blank assigned Z does not establish that the player has a Z tile. |
| Bingo | Can you use all seven tiles? | Use Analyze’s bingo flag. Emptying a rack of fewer than seven tiles does not qualify. |
| Direction | Explore vertical placements. | Use the main word direction. Skip it if a single tile forms words in both directions and the clue would be misleading. |

### Choosing the next clue

1. Start with the best placement for each of up to three distinct words. Keep the entire candidate set for scoring, even after the clues narrow the search.
2. For each possible clue, identify the remaining placements that actually satisfy it. Discard unsupported, obvious or repetitive clues. Never display the answer, exact coordinates or an answer preview.
3. Prefer a broad clue that fits several placements. If none share a useful clue, choose one supported by a remaining move. Keep only matching placements for the next clue. Never switch to a move that contradicts an earlier clue.
4. Increase specificity only when the player asks. Stop at four or when no useful clue remains. Further taps recap the unlocked clues. Check uses the original qualifying score and never advances the sequence.

**Example** — Suppose two moves form crosswords and a third does not.
“Try forming multiple words in one play” keeps the first two in play.
If only the second is vertical, “Explore vertical placements” narrows the
clues to that move. A later clue must still fit the second move. The third
move still counts as a successful attempt.

## How Hint should follow future Analyze changes

At the starting commit, [Manual Board](../client/pages/AnalyzerManual.tsx) and
[Game analysis](../client/components/game/GameAnalysisPanel.tsx) both use
[the shared analysis cache](../client/lib/shared-analysis-cache.ts). It reuses
completed results and in-flight promises for matching requests. Each caller
currently builds its own request. The cache alone cannot prevent their options
from drifting.

Proposed implementation contract for D3

1. Give Analyze one reusable way to build and run the initial request. Keep each mode's board and rack sourcing, eligibility checks, warmup, dictionary warnings and overrides. Separate obtaining data from opening results.
2. Whichever action runs first (Hint, Check or Analyze) starts normal Analyze work if needed. Each subsequent action joins that work or reads its result. Repeated taps must never start competing searches.
3. Derive clues locally from the original points-ranked candidates. Keep the player's hint progress separate from the result cache and from the visibility of either panel. Changing a display sort or opening a preview should not rewrite clues.
4. When Analyze changes its dictionaries, request options, ranking or result shape, update the shared path and its tests. Avoid copying today's settings into Hint. Revisit D3 explicitly if Analyze stops providing enough scoring data.

[Analyze groups](../client/lib/suggestion-groups.ts) expose the best placement
for each word. For example, BREAK at 48 and 46, BRAKE at 44 and BAKER at 42
yield BREAK (48), BRAKE (44) and BAKER (42). The [server ranking](../server/lib/analyze.ts) groups by word and sorts by
best score before taking up to ten groups per dictionary in an unfiltered
summary. This covers the top three without a placement lookup. The
[response builder](../server/routes/analyze.ts) includes the primary dictionary
in `comparisons`. Avoid counting its top-level copy twice. Use the returned
[move fields](../shared/api.ts) and original board for clues. Keep the current
summary size and dictionary names out of Hint logic.

Both modes currently request CSW2024 and NWL2023. Analyze can display separate
dictionary sections. Use the compact label wording from [Analyze’s results](../client/components/analyzer/SuggestionGroupTables.tsx).
The label describes the returned results. Absence from a limited list does
not prove a word is invalid in another dictionary.

### Manual Board attempt tracking

The [board editor](../client/hooks/useBoardEditor.ts) changes the board and rack
immediately. Capture the position before the first successful rack placement.
Keep track of which tiles came from the rack when they move or a blank is
assigned. Moving a board tile clears placement history, so undo history alone
cannot identify the attempt. Checking must leave the draft intact.

## Proposals awaiting approval

- Keep training preferences, statistics and desktop layout on the backlog. The earlier suggestion to replace Analyze with Hint by default has no approval.

## Open decisions

Record each answer here, promote confirmed choices to the decision table, and append a dated entry below. Keep old IDs when a choice changes.

| ID | Ask at | Question | Suggested starting point |
| --- | --- | --- | --- |
| Q4 | Computation | How should Hint choose clues among the available moves? | Start with shared clues and narrow consistently. |
| Q7 | Mobile review | After another panel closes, should tapping Hint recap the previous clues or advance? | Resume at the next clue until the recap limit in D15. |
| Q8 | Mobile review | Where do both buttons go? What happens when hints compete with last move, placement arrows or a warning? | Inspect narrow screens together before choosing priority, expansion and dismissal. |
| Q9 | Mobile review | Should Hint appear on opponent, historical, completed or read-only turns? | Start with playable user turns and Manual Board. Keep existing Analyze access. |
| Q10 | Mobile review | How should a canceled hold, empty attempt or invalid play behave? | Cancel without unlocking a clue. Show a brief instruction for missing or invalid tiles. |
| Q11 | Mobile review | Is the gesture simply unadvertised or restricted to a specific account? | Treat hidden as unadvertised unless account access is required. Review accessible controls. |

## Verification checklist by stage

### 1. Shared computation

- [x] Trace the unfiltered summary ranking and dictionary comparisons. Record Q4 in D26.
- [ ] Build a pure candidate selector first. Test duplicate words, the repeated primary dictionary, score ties and zero to three available words. Verify the original Analyze response stays unchanged.
- [ ] Test each category with a matching position and a misleading near miss from the guide. Verify a move excluded by a clue can still pass Check.
- [ ] From TRAINER, place TRAIN by tap or drag before requesting a hint. Check against the original board and TRAINER, leaving TRAIN and the remaining ER intact. Repeat with a moved tile, assigned blank, undo and a full rack play. Verify alphabet placements change the source position.
- [ ] With TRAIN still tentative, add a permanent tile on another square. Verify TRAIN stays put, ER remains visible, old clues clear and Check uses the edited board without TRAIN plus the full TRAINER rack. Ignore stale results from before the edit.
- [ ] Change Analyze’s dictionary configuration in a test. Verify Hint follows it in both modes and both button orders without changes to Hint.
- [ ] Verify a shared word with different scores occupies one slot without a label. Check exclusive labels in both directions, a renamed dictionary and a single-dictionary search.
- [ ] Count analysis calls for Check first with the original rack and board, Hint first, Analyze first, rapid alternating taps and cached results. Expect one initial search per uncached matching request and zero additional searches for clues.
- [ ] With scores of 48, 46 and 43, accept a fourth word scoring 43 or higher. Reject a 42-point placement and any illegal move.
- [ ] Verify that tap five after four clues and tap three after two available clues both recap the unlocked set without revealing the answer.
- [ ] Verify that different positions can produce different first clue types and that at least one candidate fits the entire clue sequence.
- [ ] Test empty results, one or two candidates, ties, duplicate words, blanks, opening moves, conflicting dictionaries and clues that would give away the answer.
- [ ] Test failed requests, retry, dictionary override and a late response after a position change. Never show stale hints.

### 2. Mobile inspection before integration

- [ ] Inspect Manual's [PlacementCycler](../client/components/PlacementCycler.tsx) and Game's [LastMoveIndicator usage](../client/pages/Game.tsx) with status text, previews and arrows.
- [ ] Check narrow widths, long clues, all hints reopened, drawer transitions and touch targets. Keep the board first and the rack directly below it. Show any conflicts to the user and settle Q7–Q11 before changing the layout.

### 3. Mobile integration

- [ ] On mobile and tablet, verify idle time does nothing. Hold Hint for two seconds before any clue, midway and at the cap. Check exactly once per hold with no extra tap on release. Verify the next tap after an unaided check still gives clue one.
- [ ] In both modes, unlock hints, shuffle, try and undo a placement, open Tile Bag and Menu, then refresh the unchanged position. Verify the same clues and progress return.
- [ ] Change the source board, rack letters or dictionaries separately. Verify each resets hints, including after refresh. Verify submitting a game turn resets hints even if the next position looks identical.
- [ ] In both modes, verify a 35-point attempt against 43 shows an 8-point gap for five seconds, then restores the prior strip content. Check rapid retries and turn changes so an old timer cannot overwrite new feedback or restore a stale label.
- [ ] Verify Hint → partial clues → Analyze → Hint preserves progress in both modes. Verify all clues → other controls → Hint repeatedly restores every clue.
- [ ] Verify hidden results do not leak through previews, selected moves or announcements. Checking an attempt must never submit a turn.
- [ ] Update the [mobile board action map](mobile-board-action-map.md) in the same change as the board actions, including IDs, icons, states, nested flows and return paths.

### 4. Desktop follow-up

- [ ] Verify the dedicated desktop Check button works before any hint, shares the same feedback and preserves clue progress. Holding desktop Hint must never trigger Check.

## Change history

| Date | Record |
| --- | --- |
| 2026-12-20 | Captured D1–D6, separated earlier proposals from commitments and opened Q1–Q9. |
| 2026-12-20 | Resolved Q1 and Q2 as D7 and D8. Opened Q2a for the case where Analyze returns separate dictionary rankings. |
| 2026-12-20 | Resolved Q2a as D9 and D10. Combine results and label words found in only one of the compared dictionaries. |
| 2026-12-20 | Confirmed the third-place cutoff in D11. Split the fewer-than-three case into Q3a. |
| 2026-12-20 | Confirmed all three training goals in D12. Q4 still covers clue order, targeting and progression. |
| 2026-12-20 | Confirmed adaptive progression in D13. Target selection and the hint limit remain open under Q4. |
| 2026-12-20 | Confirmed any of the top three moves as a hint target in D14. The clue selection method and hint limit remain open. |
| 2026-12-20 | Confirmed a maximum of four useful hints in D15. Q4 now covers only how to choose clues. |
| 2026-12-20 | Resolved Q5 in D16. Refresh restores progress for the same challenge. |
| 2026-12-20 | Recorded exact score feedback (D17) and five-second status strip reuse (D18). Q6 still covers the trigger and draft handling. |
| 2026-12-20 | Recorded unaided checks (D19), mobile and tablet hold (D20), and the separate desktop button (D21). Q6 now covers Manual draft handling. |
| 2026-12-20 | Confirmed automatic Manual Board detection in D22. Q6a covers a setup edit during a tentative move. |
| 2026-12-20 | Confirmed option B for nonconflicting edits in D23. Q6b covers an occupied square. |
| 2026-12-20 | Closed Q6b as out of scope for Hint. D24 preserves the existing editor behavior. |
| 2026-12-20 | Confirmed D25 for fewer than three distinct words. Q4 remains open for clue selection. |
| 2026-12-20 | Recorded the initial eight clue categories and adaptive selection rules in D26. Next is shared computation, followed by mobile review. |
