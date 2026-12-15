# Foresight Reference-Game Turn Review Plan

Status: temporary research plan

## Objective

Review complete reference games one turn at a time to discover which Foresight
signals are supported by actual play. Each turn must be reviewed in two passes:

1. Run the existing **Normal Analyze** workflow first and record the played
   move, best available move, score gap, and any rack or board observations.
2. Run a **preliminary Foresight review** using the current Offensive and
   Defensive business-logic checklists.

Do not let the Foresight hypothesis influence the Normal Analyze result. The
normal result is the baseline; the Foresight review is a second interpretation
of the same position.

## Current reference-game inventory

The repository currently contains:

- **1 complete reference game:** `full-game-001`
- **23 total turns:** 12 by You and 11 by Judor
- **Dictionary:** CSW2024
- **22 turns marked `verified` and 1 turn marked `needs-review`**
- **Turn 2** is the current correction target because its played placement
  needs review; later boards depend on sequential state inheritance.

The six `foresight-*-board.json` files are valuable position fixtures, but they
are not complete games and should not be counted as additional turn-by-turn
games. No second complete game is currently present under
`server/gameplay-references/multi-turn/`.

## Review unit

For every turn, record:

- game ID and turn number;
- side: You or opponent;
- board before the move, derived from the previous verified turn when needed;
- rack before the move and bag count;
- actual played word, coordinates, direction, score, and score after;
- Normal Analyze best move, score, rank, and score gap;
- whether the played move agrees with the normal recommendation;
- rack leave and board changes when the placement is verified;
- preliminary Offensive Foresight signals;
- preliminary Defensive Foresight signals when the turn is an opponent move or
  the candidate exposes an opponent reply;
- confidence and unresolved coordinate or tile questions.

## Normal Analyze pass

The first pass for each turn is deliberately ordinary:

1. Reconstruct the board and rack before the played move.
2. Run the current Analyze action without Foresight weighting.
3. Record the top recommendation and the displayed alternatives.
4. Compare the actual played move with the immediate-score result.
5. Record the immediate score gap before considering future value.
6. Mark the turn `normal-analyze-reviewed` only after the board and rack are
   correct.

If the board cannot be reconstructed exactly, stop the turn at
`needs-board-review`; do not infer a Foresight conclusion from an uncertain
position.

## Stop-and-review protocol

The review is intentionally sequential:

1. Analyze exactly one turn with Normal Analyze.
2. Append the normal result to the temporary worksheet.
3. Decide whether the turn is a genuine Foresight candidate.
4. If it is a candidate, append the reason, exact favorable draw(s), and real
   connected follow-up play(s) or defensive threat(s).
5. If it is not a candidate, append the reason no Foresight entry was created.
6. Stop and wait for the next review instruction before analyzing the next
   turn.

The temporary worksheet is a review notebook, not a place to force every turn
into a Foresight example. A turn without a supported future opportunity or
threat must be recorded as “no candidate” and left out of the training set.

## Preliminary Foresight pass

After the Normal Analyze pass, inspect the same position using the current
Foresight observations.

### Offensive signals

- modest current score with a strong rack leave;
- removal of awkward, expensive, or unbalanced tiles;
- named favorable draws and exact connected follow-up plays;
- a hook or extension family rather than only a single bingo;
- premium-square or high-value-tile access;
- a clunky board with few immediate lines;
- disconnected anchors that enable an overlooked current bingo;
- a current leave that preserves a key hook tile; and
- number of draws required based on the leave size.

### Defensive signals

- opponent plays an `S` for roughly 20 points or less, especially 11–19;
- opponent plays only one or two tiles late in the game and may preserve a
  bingo-friendly leave;
- opponent uses a blank for a non-bingo;
- the candidate exposes a dictionary hook or extension such as
  `URGENT` → `TURGENT`;
- the opponent can reach a scarce premium square with a high-value tile;
- a move opens several bingo lanes or parallel plays; and
- a low-scoring blocking move may reduce the opponent’s best reply.

The preliminary pass must label each signal as `observed`, `possible`, or
`not observed`. It must not claim a hidden rack or probability without tile
count evidence.

## Review order

Review `full-game-001` chronologically from Turn 1 through Turn 23. The
temporary worksheet tracks every turn, but the first high-value reviews are:

1. Turns 1–4: establish the opening board and validate sequential state.
2. Turns 10, 12, and 14: low-scoring opponent moves and possible preserved
   leave signals.
3. Turns 17–23: late-game and zero-bag positions for defensive and comeback
   signals.
4. Turns 5, 15, and 17: blank-tile positions for leave and future-value
   analysis.
5. All remaining turns: complete the normal baseline before drawing broader
   conclusions.

The order is only a priority guide. The final record remains chronological.

## Output produced per reviewed turn

The permanent source should remain the gameplay reference JSON and verified
turn data. The temporary worksheet is only a review queue. A turn becomes a
Foresight training example only after:

- the board and rack are verified;
- the Normal Analyze result is recorded;
- the Foresight reason is written in plain language;
- all favorable tiles and connected follow-up coordinates are specific; and
- the record is reviewed rather than merely inferred from a screenshot note.

## Adding more games

When another complete game is available, add it as
`server/gameplay-references/multi-turn/full-game-002/` with `game-record.md` and
`game-data.json`. Update the inventory, then review its turns using the same
two-pass workflow. Do not mix full-game turn records with single-position
Foresight fixtures.

