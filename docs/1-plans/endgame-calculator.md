# Endgame Calculator

**Status: Marked for Thursday review (December 24, 2026). Planning only.**

## Product idea

Help a player who is behind decide how to play the final turns to maximize their chance of winning. Compare sequences of moves using the current rack, possible opponent racks, and the physical tile bag. Show how many points each player could score over three turns and how favorable draws and replies affect the outcome.

The motivating question is “I am 100 points behind. Can I still win if I play well and draw the right tiles, and what might my opponent hold?”

## Saved example

[Photo 1](../images/endgame-calculator/photo-1.jpg) preserves the original screenshot.

| Input | Observed value |
| --- | --- |
| Your score | 276 |
| Opponent | Martin R. |
| Opponent score | 376 |
| Score deficit | 100 |
| Your rack | E R I N A W O |
| Physical tiles in bag | 2, as displayed by the tile bag icon |
| Last move banner | Martin R. played OW for 14 points |
| Turn | Your turn, inferred from the enabled rack and submit area |
| Board | Visible in screenshot; transcription and validation pending |
| Opponent rack | Hidden |

The screenshot alone does not establish the opponent's exact rack, bag order, dictionary or tile distribution. Verify the board, blanks and the displayed bag count against a position export before calculating. The banner is recorded as shown and has not been reconciled with the board.

## Proposed behavior

- Accept the board, both scores, player rack, side to move, tile rules and physical bag count. Derive unseen tiles from the complete distribution minus visible board tiles and the player's rack. Account for blanks by their physical identity.
- Support a known opponent rack when explicitly supplied. Otherwise enumerate or sample feasible hidden racks from the unseen pool, with the remaining tiles forming the bag. Never count the same tile in both places.
- Search legal alternating moves for up to three turns per player as a starting horizon, stopping at game end. Branch on draws without replacement and plausible opponent replies. Keep the same sampled hidden state consistent across a sequence.
- Rank candidate first moves by estimated win probability, with expected final score margin and immediate score as supporting measures. Show expected and possible scores for each side, the score gap, and representative sequences with coordinates and draw assumptions.
- Distinguish favorable scenarios from estimated overall chances. Report uncertainty, model assumptions, sample size where applicable, and whether results are exact or approximate. Offer a best-case comeback line and strong opponent replies.
- Apply the selected rules for going out, rack deductions and transfers, passes and other end conditions. End early when the game ends. For positions still live at the horizon, label the score margin as projected and avoid presenting it as a final win probability without a continuation model.

## Probability and opponent model

Use physical tile multiplicities and condition on any verified rack or draw information. A uniform distribution over feasible hidden tile assignments is a baseline assumption. It is not proof of what the opponent holds. Observed plays can inform an optional opponent model when supported by a documented likelihood model. Compare strong replies with a stated opponent policy and show sensitivity to that choice. Include ties separately and document how wins are scored.

For the screenshot, no numerical win chance is established yet. The 100-point deficit and two bag tiles alone are insufficient. Validate the complete position and rules before estimating odds.

## Review checklist

- Confirm whether “three turns” means three turns each or three total plies.
- Confirm dictionary, rules, board transcription and bag count semantics.
- Review existing [bag state design](../edge/endgame-bag-state-design.md) and [endgame fixtures](../edge/endgame-fixtures/README.md) before implementation.
- Decide how to bound search latency and expose approximate results.
- Test known racks, hidden racks, repeated letters, blanks, zero tiles in bag, early going out and final scoring.
- Verify that a 100-point comeback estimate accounts for both players' scoring and end-of-game adjustments.
