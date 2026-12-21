# Endgame physical bag count and replacement draws

## Status

Pending investigation and fix. The reported game state has not been reproduced from a saved game. The code confirms that unseen inventory can be treated as drawable inventory while the opponent's rack is hidden.

## Reported behavior

The user reports one physical tile remaining before the opponent's move. After the opponent plays and draws the last tile, the user's turn should begin with zero tiles available to draw. Instead, the app shows seven tiles and prompts for another draw after the user's move.

The second attached photo shows “4 tiles available · 7 unseen inventory” and “Draw 3.” The seven tiles could be the opponent's rack. The photos alone cannot establish the saved inventory or whether the physical-empty flag was set.

## Reverse sequence

Start with seven tiles on the user's rack and one physical tile in the bag. If the user plays three tiles:

1. The user should draw exactly one tile and finish with five tiles on the rack.
2. The physical bag is now empty. The opponent plays from their existing rack without drawing.
3. On the user's next turn, any move should be saved without a replacement prompt. The user may have a short rack.

If six opponent tiles and one physical bag tile are stored together as seven unseen tiles, the current user-turn calculation can request three replacements. If the saved inventory contains only the one physical tile, the current limit correctly requests one. When the opponent draws the last tile instead, unseen inventory may remain at seven even though the physical bag is empty.

## Code findings

- `client/pages/Game.tsx` derives `availableBagCount` from the saved bag length and `bagEmptyConfirmed`. The user-turn replacement limit uses this count.
- `client/lib/tile-bag-inventory.ts` reserves an estimated opponent rack for the displayed count on the opponent's turn only. That display calculation does not limit user-turn draws.
- Opponent rack input is temporary. `server/routes/games.ts` removes observed tiles placed on the board from the saved inventory, but does not persist the opponent's remaining rack or their subsequent draws.
- `shared/game-action-rules.ts` returns zero drawable tiles when the physical-empty flag is confirmed. The existing **Tiles & bag → Mark physical bag empty** action provides a manual workaround. Its confirmation must be preserved.
- The server also uses the drawable inventory to validate manual replenishment. Any fix needs consistent client, server and guest-practice behavior.

## Acceptance checks

- Cover each player starting a turn with exactly one physical bag tile, including plays of one and multiple tiles.
- After either player draws the last tile, show zero drawable tiles and prevent replacement prompts for both players, even if unseen opponent tiles remain.
- Allow short racks and end the game when a player empties their rack with the physical bag empty.
- Verify the opponent can record remaining observed tiles after the bag is empty without treating them as new draws.
- Verify counts, manual confirmation and game state survive reopening a saved game. Include tests for confirmed empty bags and legacy games with no tracked opponent rack count.

## Investigation notes

The likely cause is conflating unseen tiles with drawable tiles. The saved state from the reported game is still needed to confirm the exact sequence. Consider persisting enough opponent rack information or physical bag count to distinguish the two, with a safe approach for existing games.

The [count-only JSON sequences](./endgame-physical-bag-sequences.json) record both turn orders and expected draws. They can serve as a starting point for regression tests. They contain no board coordinates or tile letters and cannot replay a legal move by themselves.

The [three simulated games](./endgame-fixtures/README.md) include legal move histories, board coordinates, racks, bag order, screenshots and per-turn counts. They provide replayable examples starting with seven physical tiles remaining.

## Phased investigation

### Phase 1 — Reproduce and measure (completed)

The [draw audit](./endgame-fixtures/draw-audit.json) projects the current count functions and draw formula onto the three correct simulated histories. It assumes the physical-empty flag is unset. Each turn is checked against the simulator's physical bag, and the simulator advances using the correct draw even after a mismatch.

- Game 1, turn 27 requests two replacements with zero physical tiles left.
- Game 2, turn 23 requests four replacements with two physical tiles left.
- Game 3, turn 33 misses the empty-rack ending because one unseen opponent tile remains.
- Short-rack entry can also be requested after physical exhaustion.

The characterization tests demonstrate the expected failures of the desired behavior using the current helpers. The existing mocked API tests pass. This audit models the UI and server formulas and does not constitute a browser or API replay of the full fixtures.

Run `node --import tsx scripts/audit-endgame-draws.ts` to regenerate the report. Run `node node_modules/vitest/vitest.mjs run server/game/endgame-inventory-characterization.test.ts` to check the characterization tests. The `it.fails` cases document currently unmet expectations.

### Phase 2 — Establish the source of truth

Choose how to persist physical bag count or opponent rack count, including unknown legacy games, manual rack edits, exchanges and the existing physical-empty confirmation. Specify how an opponent's unobserved draw changes the count without requiring their letters.

### Phase 3 — Implement consistent behavior

Apply the chosen state model to user and opponent turns, draw limits, rack-entry prompts, preview counts and endgame detection. Keep server validation and guest-practice behavior aligned. Preserve the existing confirmation flow and compatibility with saved games.

### Phase 4 — Verify end to end

Replay the three fixtures through the application and API. Add focused one-tile tests for both turn orders, empty-rack termination, reloads and legacy games. Replace the expected-failure characterization cases with passing regression assertions once the fix is in place.
