# Live Foresight audit

20 December 2026 · [Vercel app](https://scrabble-analyzer.vercel.app/analyzer/manual) · local reference `35ef625`

**Partial pass.** The mobile quick check and the IVY defensive flow work. The feature still misses
important setups a player would want help discovering. QI is the clearest example. All four documented
bingos were legal in live Analyze, yet the wider result gave the player no QI group to inspect.

Use the [revamp plan](../1-plans/foresight-revamp.md) for current behavior and the
[original acceptance checklist](../foresight.md#offensive-acceptance-checklist) for strategic intent.
These differ in scope. The quick check intentionally uses kept tiles only. The wider check allows one new
tile. Several original examples need two. The reference boards are marked unreviewed. Replaying a legal
move establishes feasibility, without proving it is strategically best.

## Findings in priority order

### P0 — A selected setup can disappear from wider results

1. Load [QI at K7](../../server/gameplay-references/single-turn/foresight-qi-k7-board.json) in CSW2024.
   Select QI down at K7. It scores 11 and leaves A C E N N Y.
2. Quick results for QI included YAE, YEA and QIN. Each uses kept tiles, as specified.
3. Send the same position to `POST /api/foresight` with `scope: "expanded"` and QI as the candidate.
   The completed response took **39.45 s** over the network and checked 350 placements. This was time
   to completion. Time to first streamed result was not measured in this replay.
4. The five final plays were ENE at O2, EEN at E4, ENE at E5, YE at M3 and YEN at M3.
   QI was absent. Its quick card remains available, but the player cannot inspect wider draws for it.
5. Project QI, add one specified draw to the leave and request the named word from
   `/api/analyze/placements`. The live server confirmed all four reference plays.

| Draw | Legal next play | Score |
| --- | --- | ---: |
| E | CAYENNE down from B3 | 76 |
| T | TENANCY down from B1 | 93 |
| R | CANNERY down from B1 | 85 |
| L | LYNCEAN down from B1 | 82 |

[Search](../../server/lib/foresight-search.ts) uses the shortlist only for quick mode. Expanded mode
keeps five leaders across the board. The [comparator](../../shared/foresight.ts) prefers fewer required
draws before comparing points. Two placements of ENE can occupy two slots. The final response alone
cannot tell us which QI branches survived intermediate pruning.

**Fix first** by keeping a separate result for the exact selected placement, including its best legal
one-tile draws. Return it before scanning other placements. Test that QI keeps the four verified routes
and that the broader recommendations can still change independently.

### P0 — UM gets stuck after a dictionary override

[UM at I8](../../server/gameplay-references/single-turn/foresight-um-i8-board.json) contains YOG.
The live CSW2024 analysis rejected that existing word with HTTP 400. The documented
[override](../board-aware-analysis-and-dictionary-overrides.md) let Analyze and placement lookup proceed.
UM scored 15. Supplying the selected move and the same override to quick Foresight returned
`unavailable`, zero placements and “No matching placements. Run Analyze again.”

The [request schema](../../server/routes/foresight.ts) omits the override and the engine rejects
invalid existing board words. Preserve explicit consent for that exact position while still validating
newly formed words, or explain the limitation directly. Retrying unchanged input cannot fix it.

### P1 — The original two-tile examples exceed the current search scope

Live placement checks confirmed DAISIES at K1 for 96 after UM with I and S under the override.
After GOR, TRAINER, DRAGNET and TANAGER are legal across from E11 for 83, 91 and 87 respectively.
Each needs two draws. Neither current UI mode can find these routes. Offer a bounded two-tile check
for a selected play if these examples remain acceptance requirements.

### P1 — Defensive evidence still needs interpretation

- [IVY](../1-plans/foresight-defensive-live-hook-branches.md) correctly showed TIVY and JIVY at M1
  and omitted the impossible MOUTHS at M4. The displayed shares were 7.1% and 3.6% including blanks.
  The drawer says the opponent's rack is unknown, yet labels the group “LIKELY” and repeats “Watch for
  TIVY at M1” twice. Both prompts come from the [same component][defense-card]. Show the prompt once
  and distinguish legal availability from likelihood of a reply.
- Five controlled IVY checks passed on the live Defensive endpoint. Empty inventory gave no warning.
  T alone gave TIVY and J alone gave JIVY. A lone blank supported both alternatives. Two T tiles and
  one J ranked TIVY first at 66.7% and JIVY second at 33.3%.
- The CITOLA group returned 77 existing hooks and no recommended block. It did not evaluate the
  row-one triple-word lane. NEOLITH exposed NEOLITHS at M9, without a before/after count of
  seven-letter lanes. Neither result proves the proposed defensive benefit. A separate comparison
  of board access would answer these questions without pretending to know an opponent rack.

[defense-card]: ../../client/components/analyzer/DefensiveForesightCandidateGroupSummary.tsx

## Live mobile evidence

[Quick drawer at 360 px](foresight-vercel/ivy-quick.png) ·
[Defensive drawer at 360 px](foresight-vercel/ivy-defense.png)

Headless Chrome used isolated guest contexts on the deployed Manual Board and Ongoing Game routes.
The IVY board and rack were supplied through the app's restore state and guest storage. Live API
responses were used throughout. No saved account games, reference records or deployment settings changed.
The served JS filename `index-BQLXUBSw.js` matched the local build. This does not identify the server commit.

The table gives one corrected sample per page and width, in milliseconds. The app measures from the
request action to two animation frames after populated results render. All viewports were 800 px high.

| Width | Page | First quick | Reopen with IVY | Defense |
| ---: | --- | ---: | ---: | ---: |
| 360 | Manual | 347 | 511 | 529 |
| 360 | Game | 820 | 340 | 292 |
| 820 | Manual | 657 | 595 | 310 |
| 820 | Game | 977 | 343 | 475 |
| 1440 | Manual | 309 | 310 | 309 |
| 1440 | Game | 626 | 278 | 492 |

Both pages staged IVY at M2, showed 32 points versus 34 for TIVY, and returned the M1 warning.
Game Defense remained usable after starting wider search at 360 px. Switching back showed the completed
wider results. Document width matched viewport width on each check.

**Correction to the earlier benchmark.** The original synthetic Game inventory accidentally omitted two
tiles. Its first live check took 1,427 ms and reported 7.3% and 3.7%. The earlier local Game browser
timings used that same helper. The corrected runs above use [the standard distribution](../../shared/tiles.ts)
with 84 unseen tiles. The timing difference cannot be attributed to tile count alone. Network, warmup
and cache state varied. These samples do not establish the one-second p95 target on physical phones.

## Fixture coverage

The [fixture instructions](../../server/gameplay-references/single-turn/FORESIGHT_FIXTURES.md) describe
the input format. For all nine board files and two incident files, I requested live CSW2024 Analyze,
matched the exact placed squares and submitted the reference placement first for quick checking.
Ten passed standard validation. UM required the separate override check described above.
Only four of those ten appeared in the initial five Analyze suggestions at the reference placement.
A manually supplied placement tests whether a play can be evaluated, not whether the app will discover it.

| Position | In first five | Observed result |
| --- | --- | --- |
| AVA I2 | No | 15, keeps ACEN. Quick included CAVA at I1. FAVA, LAVA and KAVA verified separately. |
| CITOLA J2 | Yes | 28, keeps SE. Full word recognized using existing A at O2. |
| DOT D3 | No | 19, keeps AQLI. Live follow-up with Z confirmed AIZLE at J4 for 34. |
| GOR J8 | No | 6, keeps AENRT. Three two-tile bingos confirmed separately. |
| HIERODULE F8 | Yes | 64 and an empty rack. Correct current-turn bingo. |
| IVY M2 | Yes | 32, keeps LBTR. TIVY in quick results. Both M1 hooks in Defense. |
| NEOLITH M2 | No | 22, keeps I. The corridor comparison remains unverified. |
| ORZO H6 | No | Sixth, 33, keeps FHRY. Quick showed FY twice on different squares and FRY. |
| QI K7 | No | 11, keeps ACENNY. Missing from the completed wider results. |
| UM I8 | Blocked | Analyze override worked. Foresight rejected the position. |
| VARIOLATE G1 | Yes | 36 after placing TE at N1 and O1. ABIDE remained available at D1. |

Additional regression check on the IVY board selected sixth-ranked TRY. Defense returned TRY first
with TRYE and TRYP at M5. The four ORZO examples AREFY, REEFY, REIFY and ROOFY also matched the
documented squares and scores in separate placement checks. Only QI and IVY received wider searches.
The other examples establish legal follow-ups without asserting that wider search would surface them.
