# Foresight — Product Concept

Status: active Offensive and Defensive prototypes; fixture review continues

Use the [mobile-first Foresight revamp](1-plans/foresight-revamp.md) for both modes and their delivery checks.
See the [Foresight audit and recovery plan](foresight-audit.md) for measured
delays, reproduced warning errors and the proposed one-second quick check.

## Working definition

**Foresight** is a two-turn planning analysis. It evaluates candidate moves for
the current turn not only by the points they score immediately, but also by the
quality of the position they create for the next turn.

The current **Analyze** action answers:

> What is the highest-scoring move I can make right now?

Foresight answers:

> Which move should I make now to create the strongest scoring opportunity on
> my next turn?

The best Foresight move may score fewer points immediately if it creates a
substantially better follow-up opportunity.

## User-facing distinction

| Feature | Primary goal | Suggested short label |
| --- | --- | --- |
| Analyze | Maximize the current turn | **Maximize this turn** |
| Foresight | Plan the current turn for a strong next turn | **Plan your next score** |

Suggested explanation:

> Analyze maximizes your score now. Foresight plans this move around your next
> scoring opportunity.

## Foresight modes

Foresight should eventually have two distinct modes:

| Mode | Purpose | Product behavior |
| --- | --- | --- |
| **Offensive Foresight** | Find a current play that creates the strongest scoring opportunity for the player’s next turn, or discover a high-value current play that a shallow search missed. | Recommend a move, explain the leave and setup, and show favorable follow-up plays or draws. |
| **Defensive Foresight** | Warn when a current play or the opponent’s recent play may expose a dangerous reply, rack pattern, or next-turn bingo threat. | Surface a risk warning with the specific hook, tile signal, or blank-tile evidence behind it. |

The two modes may share board and rack analysis, but they answer different
questions. Offensive Foresight asks, “How can I create or find my next big
score?” Defensive Foresight asks, “What threat am I exposing, and what might
the opponent already be preparing?”

## Offensive Foresight

Offensive Foresight is the first implementation target. The collected fixtures
show two related offensive patterns:

- **Next-turn setup:** choose a current play because its leave, hooks, premium
  access, or board lane creates strong follow-up opportunities after a
  favorable draw.
- **Offensive discovery:** identify a high-value current play assembled from
  separated anchors or apparently disconnected rack tiles, such as the
  `HIERODULE` bingo example, even when a straightforward dictionary search does
  not surface it.

The first end-to-end version was approved as the prerequisite boundary. The
new Defensive plan now proceeds separately and must not alter Offensive
ranking or result codes.

### Offensive result ranking and preview contract

Offensive Foresight enumerates all legal current moves from the analyzed board
and rack, including moves omitted from Analyze's displayed suggestions. It
groups repeated placements under one current word and returns up to five
distinct current words. Each group contains distinct connected next-turn word
branches.

Rank future branches and current-word groups deterministically by:

1. A result with a real next-turn play ranks ahead of a current-only result.
2. Fewest required tiles from the next refill. A move that can be made entirely
   from the rack leave ranks above every branch that needs a draw, regardless
   of score.
3. Highest probability that the normal refill supplies the missing tile
   multiset, calculated without replacement from the live unseen bag. A blank
   can substitute for any missing letter; repeated letters require repeated
   copies or blanks.
4. Highest potential two-turn points (current play plus follow-up score), then
   stable score and coordinate tie-breakers.

The refill size is the number of tiles used by the supporting move, capped by
the number of tiles remaining in the bag. Existing board letters and tiles in
the rack leave do not count as draws. The result shows the follow-up word and
score, supporting move and coordinate, potential two-turn points, required
draw count, missing letters, refill size, and estimated draw probability.
Potential points do not guarantee the board remains open: intervening opponent
moves are not modeled by this Offensive calculation.

Clicking a current-word result row or any nested future-word branch stages the
branch's supporting move from the analyzed board and currently available rack.
The predicted future word and its draw tiles are never placed. The separate
expand/collapse control continues to open the group. Selecting another branch
for the same supporting move reuses that move without consuming rack tiles a
second time. The preview changes only on an explicit result selection; it does
not automatically change when results arrive. Existing committed board tiles
stay fixed, and an unsubmitted draft is replaced with the selected supporting
move. Closing the results panel leaves the preview in place. Manual Board keeps
the selected preview snapshot if its source board or rack is edited, labels it
as belonging to the previous position, and invalidates the old analysis results.
Clear preview returns to the current source position; selecting a result from a
new analysis replaces the snapshot.

## Defensive Foresight — safety boundary and current MVP

Defensive Foresight remains a separate pipeline from Offensive Foresight. Its
trigger safety contract is defined in the
[Defensive Trigger Catalog](1-plans/foresight-defensive-trigger-catalog.md)
and its delivery sequence is defined in the
[Defensive Implementation Phases](1-plans/foresight-defensive-implementation-phases.md).
The current MVP warns about suspicious or exposed positions without
presenting an inference as certainty. It is available on Manual Board after
Analyze and a selected placement; it does not silently run Analyze.

### Defensive value is not immediate score

A defensive play may be worth choosing even when it scores only a modest number
of points. Its value is measured by how much it reduces the opponent’s best
available next-turn play on the current board, not by its own immediate score.
For example, a 15-point move that blocks a likely 90-point bingo or removes
access to a premium lane may be better than a 30-point move that leaves the
opponent an easy comeback.

The defensive comparison should therefore estimate:

- the opponent’s strongest legal reply after each candidate move;
- the reduction in the opponent’s bingo or high-score probability;
- the premium squares, hooks, lanes, and key tiles denied by the move;
- the risk of a comeback as the board becomes smaller or more closed; and
- the player’s own remaining leave and ability to respond afterward.

This makes Defensive Foresight a minimization problem: choose the move that
best limits the opponent’s future scoring potential while preserving a viable
position for the player.

### Opponent rack and remaining-tile threat model

To calculate this kind of defense, Foresight must evaluate more than the
player’s current rack. It needs the current board, the candidate resulting
board, the known opponent rack when available, and the remaining tile pool.

A particularly dangerous state is a short player leave paired with an opponent
rack containing a blank and several one-point tiles. That combination can have
many bingo completions and may create a painful comeback even when the
opponent’s current score is not yet threatening. Defensive Foresight should
compare the candidate move against those possible opponent bingos and explain
which tiles, lanes, or premiums make the risk high.

When the opponent rack is not known exactly, the calculation should use the
remaining tile counts and report a range or confidence level. It should never
claim to know a hidden rack from one clue alone.

### Blocking premium territory and key tiles

Another defensive play is to occupy or obstruct the square where the opponent
is most likely to land next. This includes:

- denying a reachable triple-letter or triple-word square to a `Z` or another
  high-value tile;
- closing a lane that supports several opponent bingos;
- covering a hook or extension before the opponent can exploit it; and
- occupying one of the few remaining premium squares when the board has
  become clunky or nearly exhausted.

Premium squares should be treated as territory. Their defensive value rises as
the board shrinks and fewer equivalent scoring locations remain. A move that
occupies a premium square may therefore be strategically superior even when
its immediate score is low, because it removes a scarce resource from the
opponent’s next-turn search.

### Constrained letters and parallel-play blockers

Some defensive placements are valuable because the resulting letters create
few legal parallel plays or cross-checks for the opponent. V and C can be
useful examples in the right position, but this is not a universal property of
the letter: it must be tested against the actual board geometry and active
dictionary. `CH` is an important counterexample to a blanket assumption, while
candidate pairs such as `NY`, `BY`, `FY`, `MY`, `KY`, and `ST` must likewise be
validated against the selected lexicon rather than hard-coded as valid or
invalid.

The defensive search should count the opponent’s legal parallel and
perpendicular plays before and after a candidate move. A move that reduces
those replies can have high defensive value even if it does not create a
large-scoring word of its own.

### Suspicious low-scoring opponent plays

An opponent who plays an `S` for a modest score can be a warning signal rather
than an ordinary scoring move. Plays around 20 points or below—especially in
the 11–19 range—should be marked as **fishy** when the surrounding board and
tile information support that interpretation. One possible explanation is
that the opponent holds additional `S` tiles or is preserving a rack that can
produce a bingo next turn.

This must remain a probabilistic warning. A low score by itself does not prove
that the opponent holds multiple `S` tiles; the alert should show the evidence
and confidence instead of asserting hidden information.

### Endgame one- and two-tile plays

In the endgame, the defensive bell should also ring when the opponent plays
only one or two tiles. A tiny play can mean that the opponent is preserving a
six- or five-tile leave with bingo-friendly combinations, rather than spending
the rack on an ordinary score. The danger is higher when the board has only a
few open lanes, the remaining tile pool contains useful bingo complements, or
the opponent is known to hold a blank or other flexible tile.

For each one- or two-tile opponent play, Defensive Foresight should inspect:

- the opponent’s possible remaining rack sizes and bingo-friendly leave
  patterns;
- the known or inferred remaining tile counts;
- whether a blank could combine with the preserved tiles;
- the opponent’s best available bingo lanes on the current board; and
- whether the player can block those lanes before the opponent’s next turn.

The alert should say that the play **may indicate a bingo-ready leave**, then
show the specific lanes, tile combinations, or premium squares that make the
threat credible. It should not treat every one- or two-tile play as proof of a
bingo rack; the endgame context should increase the warning sensitivity and
the displayed confidence.

### Dictionary-based exposure warnings

Before the player submits a word, Defensive Foresight should be able to check
the resulting board against the dictionary and identify dangerous opponent
hooks and extensions. For example, playing `URGENT` may expose the prefix
extension `TURGENT`. If the player’s resulting leave does not retain the `T`
needed to make that extension themselves, the interface should warn that an
opponent holding a usable `T` may be able to capitalize on the exposed lane.

The same position can be classified differently by the two modes. `URGENT`
could be an **offensive** Foresight play when the player retains `T` and can
plan to use the extension on the next turn; it could require a **defensive**
warning when the extension is left available to the opponent instead.

### Blank-tile and non-bingo signals

If the move record shows that the opponent used a blank tile to make a
non-bingo word, Defensive Foresight should raise the possibility that the
opponent retained a powerful leave and may be preparing a bingo on the next
turn. This is another signal, not proof: the warning should identify the blank
usage, the resulting leave or board access when known, and the possible
follow-up threat.

Potential defensive warning output should include:

- the exposed word, hook, or lane;
- the specific tile or blank usage creating the risk;
- the opponent reply or bingo family found by the dictionary search;
- whether the warning is based on known tiles, inferred tile counts, or only a
  low-confidence heuristic;
- an uncertainty label such as possible, likely, or high risk.

## Implementation order and current status

1. Finish and validate Offensive Foresight using the collected fixture set.
2. Approve the offensive calculation and explanation flow end to end.
3. Implement Defensive Foresight as a separate capability with its own
   fixtures, warning language, tile-inference rules, and tests. The isolated
   API, known-rack comparison, pending-hook warnings, Manual Board mode, and
   rollout guard are now implemented; fixture expansion and broader game-flow
   integration remain follow-up work.

Defensive Foresight must remain separate from the Offensive result contract.

## Two-horizon calculation

The initial model can evaluate a move in two stages:

1. Generate legal candidate moves for the current board and rack.
2. Score the immediate result of each candidate.
3. Apply the candidate to create a projected board state.
4. Evaluate the next-turn opportunities created by that state.
5. Rank candidates using both the current score and the projected future value.

This is better described internally as **two-turn lookahead** or
**future-turn optimization** than as a generic “two-way calculation.”

## What counts as a good setup

The future value of a move may include:

- access to premium squares;
- useful hooks, extensions, and parallel-play lanes;
- a favorable tile leave and rack balance;
- the probability of drawing tiles that complete a strong play;
- preserving or creating a high-scoring board lane;
- denying the opponent an easy counterplay;
- avoiding an opening that gives the opponent a larger opportunity than the
  one being created.

“Setup” should therefore mean more than leaving a visible word opening. It is
the resulting combination of board structure, rack quality, tile access, and
opponent risk.

## Uncertainty

Unless the next rack is known, Foresight cannot promise a specific next-turn
score. It should present a projection, range, or confidence level instead.
For example:

> Scores 28 now and creates a strong estimated 50–70 point opportunity next
> turn.

The calculation may eventually use the remaining tile bag, known opponent
tiles, likely draws, and multiple future-rack scenarios. Reference games should
help determine which of these signals are most useful in practice.

## Latency and interaction

Foresight is allowed to take several seconds longer than Analyze because it is
performing a more expensive search. The UI should make the deeper calculation
explicit, for example with a state such as:

> Thinking ahead…

The result should explain the tradeoff rather than only show a single rank:

- points scored now;
- projected next-turn value or range;
- the setup created;
- the main risk, especially an opponent counterplay.

## Open questions

1. Does Foresight optimize only the player’s next turn, or also model the
   opponent’s intervening reply?
2. How should current points be weighted against projected future points?
3. Should the result optimize expected value, best-case potential, or a balance
   between upside and risk?
4. How much should known tile information affect the projection?
5. Should Foresight recommend a lower-scoring move when it improves rack
   balance or reduces the opponent’s options?
6. Should users be able to choose a conservative, balanced, or aggressive
   planning style?

## Reference games

Downloaded reference games will be added here as they become available. They
should be used to collect concrete examples where:

- the highest immediate score is not the best strategic move;
- a quiet move creates a large follow-up score;
- a tempting setup is punished by the opponent;
- tile leave and board control matter more than raw immediate points.

Each useful example should eventually record the position, candidate moves,
immediate scores, resulting next-turn opportunities, and why the preferred
Foresight move wins.

Current reference cases:

- [2024 Word Cup, Round 29 — UM at I8](../server/gameplay-references/single-turn/foresight-um-i8-board.json)
- [2024 Word Cup, Round 30 — QI at K7](../server/gameplay-references/single-turn/foresight-qi-k7-board.json)
- [2024 Word Cup, Round 30 — GOR at J8](../server/gameplay-references/single-turn/foresight-gor-j8-board.json)
- [2012 North American Championship, Round 3 — AVA at I2](../server/gameplay-references/single-turn/foresight-ava-i2-board.json)
- [2012 North American Championship, Round 3 — ORZO at H6](../server/gameplay-references/single-turn/foresight-rzo-h6-board.json)
- [2012 North American Championship, Round 3 — HIERODULE at F8](../server/gameplay-references/single-turn/foresight-hierodule-f8-board.json)
- [2024 Word Cup, Round 19 — NEOLITH at M2 (defensive research candidate)](../server/gameplay-references/single-turn/foresight-neolith-m2-board.json)
- [User-provided position — DOT with a Z-fishing line through J6](../server/gameplay-references/single-turn/foresight-z-j6-board.json)
- [User-provided position — CITOL at J2 forming CITOLA (defensive research candidate)]
  (../server/gameplay-references/single-turn/foresight-defensive-citola-j2-board.json)

## Current phase: defensive MVP plus data collection

Foresight remains a reference-data collection effort alongside two narrow
prototypes. Continue uploading Foresight fixture JSONs as new positions and
photo series become available. Keep the board coordinates, rack transition,
submitted play, textual reason, specific favorable tile draws, and connected
follow-up plays in each record; defensive candidates may also record
`defensive_observation`.

The collected examples are not yet sufficient to claim a final general-purpose
ranking model. Defensive probability is exact only for supplied bag evidence;
hidden opponent racks remain unavailable unless explicitly provided.

### Current Offensive implementation checkpoint

The first vertical slice is now available on Manual Board and Ongoing Game:
the one-button panel reuses or prepares Normal Analyze, consumes the existing
read-only tile-bag snapshot, projects current candidates, searches exact
refills up to seven tiles under a hard scenario cap, reports connected future
moves, and exposes exact probability plus transparent expected-future ranking
evidence. Discovery
bingos can also be returned without requiring a favorable draw.

The bingo monitor reports horizontal and vertical routes from the bounded
future analyzer suggestions and labels that coverage explicitly. It is not an
exhaustive bag or automatic opponent-response model. A known intervening move
can be supplied to the engine and is labeled as provided; full scenario replay
and automatic response search remain follow-up Offensive work.

### Defensive research candidate — NEOLITH at M2

The new [NEOLITH fixture](../server/gameplay-references/single-turn/foresight-neolith-m2-board.json)
records a defensive Foresight position from 2024 Word Cup Round 19. The player
is already safely ahead and has two blanks remaining in the bag. From the rack
`E H I I N O T`, the player uses six tiles to play `NEOLITH` down `M2:M8`,
reusing the existing `L` at `M5`, scoring 22 points and leaving `I`.

This is not an offensive draw-and-bingo example. Its value is defensive:
filling the M-column corridor materially reduces the opponent's accessible
seven-letter comeback routes. The position review identifies column B, the
`A8` hook, and the `OUZEL` anchor with E/L access as the remaining practical
bingo-prone areas. The six-tile play also creates one replenishment draw toward
the two known blanks, but the fixture does not treat that draw as guaranteed.

This example motivates a derived Foresight lane state. Each calculation should
recompute or cache the accessible seven-letter corridors, anchors, hooks,
premium squares, blank-dependent routes, and the change in opponent access
before and after each candidate move. The state should describe board geometry
and legal opportunities; it should not become a second persisted tile-bag
source of truth. The fixture remains `reviewed: false` while the exact lane
enumeration and defensive comparison are being validated.

### Z-fishing research candidate — AIZLE through J6

The [Z-fishing fixture](../server/gameplay-references/single-turn/foresight-z-j6-board.json) records
an offensive setup from the user-provided position. The visible rack is
`A Q D L T I O`, and the computed `DOT` candidate scores 19 while leaving
`A Q L I`. The critical leave letters for the concrete continuation are `A`
and `L`; the board already supplies `I` at `J5` and `E` at `J8`.

If a `Z` is drawn, `AIZLE` can be played down `J4:J8`, placing the `Z` on
the triple-letter square at `J6` for a computed score of 34. The screenshot
description calls the square `M6`, but the repository's standard A–O map and
premium metadata identify the visible triple-letter square as `J6`; `M6` is
not a triple-letter square.

The screenshot shows 52 tiles in the bag but not its hidden composition. Under
the explicit scenario that both Z tiles remain, playing three tiles and drawing
three gives an exact at-least-one-Z chance of `C(52,3) - C(50,3)` over
`C(52,3)`, or 11.31%. That is below the proposed 33–50% threshold. The
single AIZLE line contributes only about 3.85 expected future points before
opponent response and alternative continuations, so this fixture does not
justify Z-fishing by itself. It does establish the required Foresight data:
leave letters, draw count, tile-count assumption, premium target, exact future
coordinates, and a probability-qualified recommendation.

### Current Defensive implementation checkpoint

The Manual Board mode selector exposes Offensive and Defensive separately.
Defensive requests reuse the completed Analyze result and the read-only live
tile-bag snapshot. With a pending unsubmitted play, the engine can report
dictionary-backed hook exposure and restricted hooks. With a supplied
opponent rack, it additionally searches legal bingo/premium replies and
compares Normal Analyze candidates for threat reduction. The response states
whether coverage is `known-opponent-rack`, `pending-play-only`, or
`unavailable`, and may include a recommended blocking move.

Manual Board does not currently know an opponent rack, so its defensive
surface will honestly show pending-play evidence or `DATA_UNAVAILABLE`; low
score, blank, endgame, bingo-lane, premium, and candidate-block warnings need
ongoing-game turn data or an explicit opponent-rack input in a later phase.

## Draft working definition — subject to revision

Foresight selects the current move with the strongest combined value across
the current turn and a projected future turn. It is not simply a search for
the highest immediate score or a generic prediction of a future bingo.

The current fixtures suggest these repeatable patterns:

1. A modest current score can be correct when the move creates stronger
   next-turn value.
2. The move often removes awkward or expensive tiles and preserves a flexible
   rack leave.
3. Board structure matters: clunky positions, existing anchors, open lines,
   premium access, and opponent access all affect future value.
4. Favorable draws must be specific tiles, not a vague claim that the rack is
   “good for a bingo.”
5. Each favorable draw should include an exact, legal, connected follow-up
   play with coordinates.
6. The number of future draws depends on the rack transition: a six-tile leave
   may need one draw, while a five-tile leave needs two.
7. The result should explain the tradeoff between points scored now, rack
   quality, board position, future upside, and risk.

Every Foresight result should eventually be explainable in this form:

> Play this now because it improves the current position and preserves one or
> more concrete, connected scoring lines for the next turn.

The final feature should eventually compare these future scenarios with
immediate-score alternatives and account for unseen-bag probability and
opponent responses. The current fixtures do not yet provide enough data for
those calculations, so this definition remains a working hypothesis.

## Second observation from the current fixture set — provisional

The six collected fixtures suggest that Foresight is broader than “find a
good next-turn bingo.” It evaluates a move by the concrete scoring
opportunities it creates or discovers beyond the immediate score.

The current examples show two offensive subtypes:

1. **Setup Foresight:** accept a modest current score because the resulting
   leave, hook, lane, anchor, or premium access creates a strong next-turn
   opportunity. `UM`, `QI`, `GOR`, `AVA`, and `ORZO` demonstrate this pattern.
2. **Discovery Foresight:** find a high-value current play that a shallow
   search may miss, such as `HIERODULE`, a 64-point bingo built from separated
   board anchors. This subtype does not require a future draw because the
   immediate current play is the discovery.

Across the setup examples, the repeatable signals are:

- immediate score is not sufficient: setup plays range from 6 to 33 points;
- the rack leave is intentional, often removing awkward tiles while retaining
  flexible or bingo-friendly combinations;
- favorable draws must be named specifically and connected to exact legal
  follow-up coordinates;
- future value may be a bingo family, a hook family, or access to a premium
  lane—not only one predicted word; and
- board geometry is part of the calculation: existing anchors, crosswords,
  open lanes, premium squares, and opponent access all change the value of a
  leave.

This gives the current working summary:

> Foresight evaluates the combined value of the current play and the concrete
> scoring opportunities it creates or uncovers after the play.

These observations remain provisional. The fixtures do not yet record every
alternative move, complete tile-bag probabilities, or the opponent’s rack,
and all current Foresight records remain `reviewed: false`. Defensive
Foresight therefore remains a planned capability rather than a pattern
confirmed by the current fixture set.

## Third observation — sequential full-game review (provisional)

The temporary worksheet now contains a turn-by-turn review of one complete
23-turn reference game. Normal Analyze was run first for every turn, then the
recorded move was checked for a concrete Foresight continuation. The review
confirmed five Offensive candidates: Turns 6, 7, 8, 9, and 17. No Defensive
candidate was confirmed.

The sequential review adds these reusable rules:

1. **Foresight is a state transition, not a static-board lookup.** Evaluate the
   candidate move, then account for the intervening opponent turn before
   scoring the player’s next opportunity. A continuation that works only on
   the immediately projected board is weaker evidence than one that survives
   a legal opponent response.
2. **A future play does not have to be a bingo.** Turn 17 `EAU` scored only 7
   but preserved `EEOO?`; after the exact `W,Z` draw and the intervening
   `GRAPEY`, `ZOOEAE` scored 68. High-scoring connected non-bingos, premium
   access, and blank preservation can therefore be valid Offensive Foresight
   value.
3. **A favorable draw must lead to the strongest useful continuation, not just
   any legal word.** The reference follow-up may differ from the engine’s best
   follow-up: the game recorded `ZO` for 49, while the same `W,Z` scenario
   supported `ZOOEAE` for 68. Store both the recorded move and the calculated
   best continuation.
4. **Low score, a blank, or an `S` is only a trigger for inspection.** Turns
   10, 12, 14, 15, and 20 produced review signals but were not promoted to
   Foresight because the leave or board produced no supported continuation or
   threat. These are important negative examples for avoiding false positives.
5. **Foresight can confirm a Normal Analyze best move.** Turn 7 `FIB` was
   already the current best play, yet its `IIMT` leave created a specific
   multi-draw bingo family. Foresight is therefore not defined only by
   sacrificing immediate points.
6. **Bag feasibility is a separate validation layer.** The worksheet currently
   proves legal board scenarios and exact draw-to-play connections; it does
   not yet assign draw probabilities. Exact bag reconstruction must happen
   from Turn 1 through the decision turn, be checked against recorded bag
   counts, and stop at the information cutoff so future turns do not leak into
   a real-time recommendation.

The current working formula is:

> Normal Analyze current move → projected leave and board → intervening
> opponent response → exact favorable draw scenario → strongest connected
> future play → bag and uncertainty validation.

## Shared Analyze dependency and cache contract

Foresight and Analyze must share one canonical current-position analysis
result. The current prototype can prepare Analyze from a Foresight click, but
the proposed gating revision supersedes that behavior: Foresight is enabled
only after Analyze has successfully completed or a matching completed result
has been retrieved from the shared cache. See the [gating and deterministic
outcomes plan](1-plans/foresight-gating-and-outcomes.md).

The required behavior is:

1. When Foresight is requested, look up the Normal Analyze result using a cache
   key containing the exact board, rack, dictionary, rules, premium metadata,
   blank-tile state, and analysis version.
2. If a complete cached Analyze result exists, reuse it immediately.
3. If Analyze is already running for the same key, await that in-flight
   computation instead of starting a second one.
4. Under the revised policy, if no matching completed result exists, do not
   start Foresight; show `Analyze first` and wait for the user to complete
   Normal Analyze.
5. Use the cached Analyze move set as Foresight’s current-turn candidate source;
   do not rerun the same current-board search.
6. Spend the additional Foresight computation only on projected boards,
   opponent-response scenarios, draw scenarios, and future plays. Those
   projected analyses may use their own cache entries.
7. If the prerequisite Analyze computation fails or the position is invalid,
   stop Foresight and show the same actionable error rather than producing a
   partial recommendation.

The cache must retain the complete legal candidate data Foresight needs—not
only Analyze’s single displayed recommendation—including placements, scores,
rack leaves, projected board changes, crosswords, and legality metadata. This
keeps Analyze and Foresight on one source of truth while allowing Foresight to
take longer for its genuinely additional work.

The revised interface should expose `Analyze first` before the prerequisite,
then `Computing Foresight` after Analyze is ready. The existing
`Preparing Analyze` stage belongs to the current prototype and should be
removed or retained only for compatibility during the gating migration.

This review strengthens the Offensive plan but does not validate Defensive
Foresight. The detailed turn evidence remains in
`docs/foresight-reference-turn-review.tmp.md`.

## Scope decision — tile bag, probability, and Defensive Foresight

### Tile-bag reconstruction and probability scoring are separate but connected

These are not one indivisible feature:

- **Tile-bag reconstruction** determines which tiles remain possible at the
  decision point. It is a state/accounting problem: start from the standard
  distribution, replay known events from Turn 1 through the decision turn,
  validate against recorded bag counts, and distinguish known tiles from
  hidden opponent tiles.
- **Probability scoring** uses that reconstructed tile state to estimate the
  likelihood of favorable draws and future scenarios. It is a ranking and
  combinatorics problem that also needs draw count, opponent intervention,
  uncertainty, and scenario comparison.

They are interconnected because probability scoring needs a tile-state input,
but structural Foresight can run without either one by reporting only legal
scenarios. Reconstruction can also be implemented before probability scoring
to reject impossible draws and provide bag-confidence metadata.

The current decision gate is therefore:

1. **Structural Offensive Foresight:** current Analyze result, projected
   board, intervening response, exact favorable draw, and connected future
   play. This is the minimum explainable capability.
2. **Bag-state integration:** use the existing Manual Board or Ongoing Game
   tile-bag snapshot to validate remaining-tile feasibility and expose exact,
   derived, or unavailable bag confidence. Live flows must not reconstruct a
   second bag.
3. **Probability scoring:** later layer that ranks scenarios by draw
   probability and expected future value. It should not be silently implied by
   a legal favorable-draw example.

Probability scoring remains a separate product decision. Treating it as a
later layer prevents probability work from being mistaken for the basic
Foresight concept.

### Implementation checkpoint — read-only tile-state contract

The first implementation boundary is a read-only `ForesightTileState`
contract in `client/lib/foresight-tile-state.ts`. Foresight consumes this
snapshot; it does not own, monitor, mutate, or reconstruct the live bag.

- Manual Board adapts its existing `buildManualTileInventory` result and marks
  the snapshot `derived`, because it is calculated from the visible board and
  current rack.
- Ongoing Game adapts the persisted `game.bag` and marks the snapshot
  `exact` for the saved game state.
- The snapshot includes remaining physical tiles, bag count, source, a stable
  multiset fingerprint, and confidence metadata.
- Bag order and physical IDs do not change the fingerprint because probability
  scoring depends on tile counts, not draw-array ordering.
- If no bag snapshot exists, structural Foresight may continue, but a future
  probability scorer must report probability as unavailable rather than invent
  a reconstructed bag.

This contract is intentionally usable before probability scoring is built. The
first probability slice now consumes the snapshot through
`client/lib/foresight-probability.ts` and calculates the chance of one exact
favorable tile multiset. It does not add another tile-bag source of truth.

### Probability layer checkpoint — exact favorable draw only

The initial probability primitive is deliberately narrow:

- Input is the read-only `ForesightTileState` plus specific favorable tiles,
  including duplicates and explicit `?` blank tiles.
- The result is the chance of drawing that exact multiset without replacement;
  it uses combinations, so draw order does not matter.
- A requested letter is a physical letter. A blank is not silently substituted
  unless the favorable draw explicitly includes `?`.
- The result reports the normalized tiles, draw count, available counts,
  numerator, denominator, probability, percentage, and a status of calculated,
  impossible, unavailable, or invalid.
- This layer does not rank current moves, estimate future score, model an
  opponent, or claim that an exact draw is generally likely.

The first scenario boundary is now
`client/lib/foresight-offensive.ts`. It accepts a current Analyze `Move`, an
exact favorable draw, an optional connected future `Move`, and a textual
reason, then attaches the probability result. It does not yet generate
candidates, simulate the intervening board, model an opponent, or rank
scenarios. Expected future score, multiple draw sizes, and scenario ranking
remain later layers.

### Defensive Foresight has a separate current pipeline

Defensive Foresight is now authorized as a separate follow-up pipeline. It is
not merged into the current Offensive request, ranking, or result namespace.
Defensive warnings, opponent-rack inference, defensive ranking, and defensive
fixtures must follow the separate trigger catalog and phase plan.

The defensive business rules below remain the product requirements for this
new implementation stream.

## Implementation roadmap and business-logic checklists

Foresight should be implemented in separate phases. Offensive Foresight must
remain stable while Defensive Foresight is added. Both phases must
return explanations, not only an opaque score.

The product and delivery sequence for the one-button flow is maintained in
[Foresight Implementation Phases](1-plans/foresight-implementation-phases.md)
and the defensive stream is maintained in the linked Defensive plan above.
The immediate UI target is one `Foresight` action with a collapsible,
explainable result panel; no Offensive/Defensive mode selector is needed yet.

### Phase 0 — shared position contract

Before either mode ranks a move, the calculation must have a consistent
position model:

- [ ] Read the current board as exact coordinates and letters.
- [ ] Read the player’s current rack and calculate the rack after each
  candidate play.
- [ ] Apply the active dictionary and legal-placement rules.
- [ ] Preserve premium-square metadata and whether a premium has already been
  consumed.
- [ ] Use remaining tile counts when known; otherwise label the result as a
  scenario or estimate rather than a probability.
- [ ] For a two-turn plan, represent the intervening opponent response and the
  resulting board; do not evaluate the follow-up on a frozen board only.
- [ ] Make Foresight available without a prior manual Analyze action.
- [ ] Reuse a complete cached or in-flight Normal Analyze result instead of
  recomputing the current position.
- [ ] Cache-key the shared result by board, rack, dictionary, rules, premium
  metadata, blank state, and analysis version.
- [ ] Keep current-turn score, projected score, rack leave, and board state
  as separate values.
- [ ] Reject illegal overlaps, disconnected plays, invalid cross-words, and
  impossible rack transitions before ranking.

### Phase 1 — Offensive Foresight

#### Business goal

Choose or discover a current play whose combined value is stronger than its
immediate score alone. The first version should optimize the player’s next
scoring opportunity and explain the tradeoff.

#### Offensive business logic

1. Generate legal current-turn candidates from the board and player rack.
2. Score each candidate immediately.
3. Simulate the candidate on a projected board.
4. Calculate the resulting rack leave.
5. Enumerate specific favorable tile draws consistent with the remaining bag
   when bag information is available.
6. Apply an intervening opponent response scenario before evaluating the
   player’s next turn; distinguish a recorded response from a modeled best
   response.
7. For every favorable draw, generate connected legal next-turn plays with
   exact coordinates and scores.
8. Include non-bingo hook families and premium-lane access, not only bingo
   completions.
9. Rank candidates using transparent components: immediate score, projected
   future value, leave quality, board access, and opponent exposure.
10. Return the best candidate plus the strongest supporting scenarios, not only
   the candidate’s rank.

#### Offensive submodes

- [ ] **Setup:** preserve or create a leave, hook, lane, anchor, or premium
  access that produces strong next-turn opportunities. This covers `UM`,
  `QI`, `GOR`, `AVA`, and `ORZO`.
- [ ] **Discovery:** search for high-value current plays assembled through
  existing anchors or separated board structures, including non-obvious
  bingos such as `HIERODULE`.
- [ ] Do not require every Offensive result to have a favorable future draw;
  Discovery can be valuable because of the current play itself.

#### Offensive result contract

Every result should be able to show:

- [ ] current word, direction, start coordinate, placed tiles, and immediate
  score;
- [ ] rack before and rack after;
- [ ] the projected board change;
- [ ] specific favorable draw tiles or an explicit “no draw required” reason;
- [ ] connected follow-up word, coordinates, score, and bingo status when
  applicable;
- [ ] the intervening opponent response used and the resulting board state;
- [ ] the reason the move is preferable to a pure immediate-score choice;
- [ ] uncertainty when tile-bag or opponent information is incomplete; and
- [ ] a clear distinction between calculated result and human reference note.

#### Offensive acceptance checklist

- [ ] Reproduce the legal board transitions in all six current Offensive
  fixtures.
- [ ] Explain at least one favorable continuation for `UM`, `QI`, and `GOR`.
- [ ] Explain hook-family value for `AVA` and `ORZO`, even without a listed
  next-turn bingo.
- [ ] Detect or represent the current-turn discovery pattern in `HIERODULE`.
- [ ] Never show a favorable draw without an exact connected play.
- [ ] Never claim “guaranteed” or “high chance” without the tile-count basis.
- [ ] Keep Analyze’s immediate-score behavior separate from Foresight’s
  future-value ranking.
- [ ] Make deeper calculation time visible with a thinking/progress state.
- [ ] Keep the result explainable enough to compare current points with future
  opportunity.

#### Offensive phase gate

Keep Defensive Foresight isolated while the Offensive result contract, six
fixture replay, explanation, and ranking behavior remain stable. More
Offensive fixtures can continue to be added without changing the defensive
contract.

### Phase 2 — Defensive Foresight (separate active pipeline)

> **Scope boundary:** Implement this phase separately from Offensive Foresight.

#### Business goal

Choose or recommend a lower-risk current play, or warn about a submitted play,
when the main value is reducing the opponent’s best next-turn opportunity.
Immediate points are secondary. The primary defensive question is:

> After this move, how strong can the opponent’s next play be on this board?

#### Defensive business logic

1. Inspect the candidate player move or the opponent’s just-recorded move.
2. Simulate the resulting board, rack leave, and remaining tile pool.
3. Use the known opponent rack when available.
4. When the opponent rack is unknown, enumerate plausible racks from remaining
   tile counts and label the result as an inference.
5. Generate the opponent’s strongest legal replies, including bingos,
   extensions, parallel plays, and premium-square plays.
6. Compare the opponent’s best opportunities before and after the candidate
   move.
7. Prefer moves that reduce the opponent’s best score, bingo probability,
   premium access, or comeback potential, even when the defensive move scores
   fewer points.
8. Return the threat, the blocking action, the evidence, and confidence; do
   not silently alter or reject the player’s move.

#### Defensive threat categories

- [ ] **Exposed hooks and extensions:** detect replies such as `URGENT` being
  extended to `TURGENT`.
- [ ] **Suspicious low-score plays:** flag an opponent using an `S` for roughly
  20 points or less, especially 11–19, when the remaining-tile evidence makes
  multiple `S` tiles or a strong leave plausible.
- [ ] **Endgame one- and two-tile plays:** increase warning sensitivity when
  the opponent spends only one or two tiles and may preserve a bingo-friendly
  five- or six-tile leave.
- [ ] **Blank non-bingos:** flag an opponent who uses a blank in a non-bingo
  when the resulting leave or board access could support a next-turn bingo.
- [ ] **Premium territory:** identify reachable triple-letter/triple-word
  squares and recommend occupying or obstructing scarce premiums, especially
  for `Z` and other high-value tiles.
- [ ] **Bingo lanes and comeback routes:** close lanes that give the opponent
  several connected bingo options on a shrinking or clunky board.
- [ ] **Parallel-play blockers:** identify placements whose letters and board
  geometry leave few legal parallel or perpendicular replies. Validate letters
  against the active dictionary; do not hard-code assumptions about pairs such
  as `CH`, `NY`, `BY`, `FY`, `MY`, `KY`, or `ST`.

#### Defensive result contract

Every warning or defensive recommendation should show:

- [ ] the candidate move or opponent move being evaluated;
- [ ] the opponent reply, bingo family, hook, lane, tile, or premium square
  creating the threat;
- [ ] the opponent rack or tile-count evidence used;
- [ ] the defensive move or blocked square that reduces the threat;
- [ ] the estimated opponent opportunity before and after;
- [ ] confidence: possible, likely, or high risk; and
- [ ] a clear statement that hidden-rack conclusions are probabilistic.

#### Defensive acceptance checklist

- [ ] Demonstrate that a low-scoring move can outrank a higher-scoring move
  when it materially reduces the opponent’s best reply.
- [ ] Test a known `S` warning, an endgame one-/two-tile warning, and a blank
  non-bingo warning.
- [ ] Test dictionary-based exposure such as `URGENT` → `TURGENT`.
- [ ] Test denial of a reachable premium square, including a `Z` on a triple
  letter square.
- [ ] Test a clunky-board position where blocking one lane removes multiple
  opponent bingos.
- [ ] Show no warning as certain when the opponent rack or bag is unknown.
- [ ] Keep defensive warnings separate from Offensive ranking and allow the
  player to inspect the reason before submitting.
- [ ] Add reviewed defensive fixtures before using defensive heuristics as
  production rules.

#### Defensive phase gate

Defensive Foresight may proceed after the Offensive prerequisite is stable,
but it must remain behind its own feature boundary until defensive fixtures
contain known threat signals, defensive alternatives, and reviewed outcomes.

### Phase 3 — combined product behavior

After both modes are individually reliable:

- [ ] Let the player choose Offensive or Defensive Foresight explicitly.
- [ ] Keep the two scores and explanations separate rather than hiding them
  in one blended number.
- [ ] Optionally show a combined recommendation only when both modes have
  sufficient evidence.
- [ ] Make the tradeoff visible: points gained now, future value created, and
  opponent value denied.
