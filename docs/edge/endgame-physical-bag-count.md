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

This historical audit models the pre-fix UI and server formulas. The regression tests now assert the corrected behavior.

Run `node --import tsx scripts/audit-endgame-draws.ts` to regenerate the report. Run `node node_modules/vitest/vitest.mjs run server/game/endgame-inventory-characterization.test.ts` to check the draw regressions.

### Phase 2 — Establish the source of truth (design documented)

The [bag state design](./endgame-bag-state-design.md) specifies separate physical and opponent rack counts, initial rack reserves, turn transitions, legacy reconciliation and atomic persistence.

### Phase 3 — Implement consistent behavior (completed)

Physical bag and opponent rack counts now drive tracked games. Initial rack entry, draw limits, previews, short racks, exchanges and game endings use the shared transitions. Legacy games with unknown counts require reconciliation before another turn. Apply `supabase/migrations/20261222_annotated_game_tile_state.sql` before deploying the updated server. The migration adds the state column and an atomic RPC overload. Guest practice uses the same transitions locally.

### Phase 4 — Verify end to end (local verification completed)

The three fixtures replay through the mocked action API. Tests cover both last-tile turn orders, legacy reconciliation, count transitions and ending rules. The full Vitest suite and TypeScript validation pass locally.

On 2026-12-22, the tile-state migration was applied to the configured Supabase production project. A read-only schema check confirmed the `tile_state` column and service-role execution permission on the new RPC.

The committed implementation was subsequently deployed to [Vercel Production](https://scrabble-analyzer.vercel.app). The application loaded and `/api/ping` returned `{"message":"ping"}`. Authenticated endgame play against production has not been exercised.
