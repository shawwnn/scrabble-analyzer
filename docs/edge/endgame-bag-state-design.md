# Endgame bag state design

## Decision

Persist the physical bag count and opponent rack count as separate game state. Keep the existing saved bag as the pool of unseen tile identities. Opponent letters remain optional and need not be stored as a rack.

For a fully entered user rack, the invariant is `unseenCount = physicalBagCount + opponentRackCount`. During initial rack entry, include the user's unentered starting tiles as a separate reserve. The saved bag length alone cannot establish the physical count.

## New games and rack entry

- Start with seven tiles reserved for each player and 86 physical tiles in the bag. The existing UI lets the user enter their seven starting tiles gradually, so track the unentered starting slots until that entry is complete.
- Initial user rack selection transfers tiles out of unseen inventory without reducing the physical bag count. This also applies when the opponent plays first.
- Once the initial rack is entered, any later user draw consumes physical bag tiles. A short rack after exhaustion is valid and must not trigger rack entry.

## Turn transitions

- For a play, compute `draw = min(tilesPlayed, physicalBagCountBefore)`. Reduce the physical count by `draw`.
- On a user play, remove the selected replacements from unseen inventory. The user's rack becomes `oldRack - tilesPlayed + draw`.
- On an opponent play, remove only the placed tile identities from unseen inventory. Update the opponent count to `oldOpponentCount - tilesPlayed + draw`. Their draw transfers tiles within unseen inventory and requires no letter entry.
- Validate the opponent cannot play more tiles than their count. When the count reaches zero with an empty physical bag, end the game. Apply the same ending rule to the user's rack.
- Passes leave counts unchanged. Exchanges require at least seven physical tiles and leave the physical count unchanged. An observed opponent exchange does not change the aggregate unseen count.

## Existing games

Use nullable counts for games whose physical state cannot be established. Backfill only when the recorded history proves the counts. Otherwise request the physical count and any unentered user reserve needed to reconcile the unseen total. Derive and validate the opponent count within 0–7. Preserve the existing explicit empty-bag confirmation as a way to reconcile a physically empty bag. Never infer that seven unseen tiles necessarily means seven drawable tiles.

## Persistence and consistency

Write count transitions in the same locked action RPC transaction as the board, bag, rack and turn. Add a migration and update RPC compatibility handling. Revalidate the counts against the expected game state on write, including rack entry and manual bag reconciliation. Reload the counts with the game. Mirror transitions in guest practice.

## Implementation checks

Use physical counts for both turn previews, draw limits, exchange eligibility, short-rack prompts and game endings. Cover first-player order, partial initial rack entry, last-tile draws by either player, observed opponent plays, exchanges, confirmed empty bags, legacy reconciliation, concurrent saves and reloads.
