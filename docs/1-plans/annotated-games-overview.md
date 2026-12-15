# Annotated Games and Replay

## Status

Implementation complete locally on `feature/complete-game-scoring`.

## TL;DR

- `Reference Games` are public development records at `/analyzer/references`.
- `Ongoing Games` and `Game History` are private, authenticated user data.
- New games open directly into a mobile-first board setup.
- Play, pass, exchange, and resign actions are persisted as turns or terminal events.
- Normal endings settle known unplayed tiles and resignation preserves current scores.
- Completed games show the persisted winner, final scores, and known tile adjustments.
- Ongoing and completed games support read-only turn replay with Previous/Next,
  arrow keys, and return-to-current/latest controls.
- Automated verification passes: typecheck, 87 tests, build, and diff check.
- Manual viewport and Supabase migration checks remain before release.

Each implementation phase has a hard limit of 200 lines in its own Markdown file.
Longer material must be split into another phase or a focused reference document.

## Product goal

Let an authenticated user annotate Scrabble games played against an opponent,
save every action, resume ongoing games, and replay completed games turn by turn.

This is not real-time multiplayer. The user records both their own and their
opponent's observed moves on one shared board.

## Three data domains

| Domain                | Name            | Audience   | Storage                    |
| --------------------- | --------------- | ---------- | -------------------------- |
| Development records   | Reference Games | Public     | `reference_documents`      |
| Unfinished user games | Ongoing Games   | Owner only | `games` and related tables |
| Finished user games   | Game History    | Owner only | `games` and related tables |

The current `/analyzer/gameplay` page becomes Reference Games. It must not be
mixed with private user history. Existing deep links may redirect for compatibility.

## User entry points

Detailed product stories and acceptance examples are documented in
[annotated-games/user-stories.md](annotated-games/user-stories.md).
Remaining hardening, cleanup, and verification work is tracked in
[annotated-games/phase-09-follow-up-workstreams.md](annotated-games/phase-09-follow-up-workstreams.md).

- `/analyzer/references`: public reference-game review.
- `/games`: authenticated Ongoing Games list.
- `/new-game`: board-first game setup, retained from the existing route.
- `/games/:gameId`: active annotation board and replay.
- `/history`: authenticated completed-game list.
- `/history/:gameId`: completed-game replay.

## Action model

Each normal turn has exactly one action:

- `play`: place tiles, score, draw replacements, and advance the turn.
- `exchange`: exchange selected tiles, score zero, and advance the turn.
- `pass`: keep the rack, score zero, and advance the turn.

Resignation is a terminal game event, not a normal board move. It records who
resigned and why the game ended.

## Game-ending rules

The game ends when one of these conditions occurs:

1. A player resigns.
2. Both players pass twice in succession. For two players this is four
   alternating passes. A scoring play resets the pass streak.
3. The tile bag is empty and the player who just played has an empty rack.

The final pass that reaches the pass threshold must show a confirmation modal.
The bag must be empty before the four-pass deadlock can complete. Normal
settlement subtracts the known user rack and adds it to the opponent; an unknown
opponent rack is not invented. Resignation keeps both scores unchanged and the
non-resigning participant wins.

## Replay behavior

Every turn stores a deterministic board snapshot after the action. The active
ongoing state is separate from the latest completed turn:

```text
Turn 1 → Turn 2 → Turn 3 → Current turn
```

Previous/Next buttons and left/right keys work for Reference Games, ongoing
games, and completed history. Historical turns are read-only.

When an ongoing game is historical, show **Return to current turn** and keep
the action controls visible but disabled. Completed games use **Go to latest
turn** because they have no active turn.

## Mobile-first principles

- Board width is the primary layout constraint.
- Tap-to-select and tap-to-place are the primary tile interactions.
- Action buttons are grouped in a reachable sticky area.
- Exchange and resignation use bottom sheets or dialogs.
- Replay status and return-to-current controls remain visible on small screens.
- No horizontal page scrolling at 320px–390px viewport widths.

Desktop and tablet may add columns, sidebars, and larger review panels without
changing the mobile interaction model.

## Reuse inventory

- `ScrabbleBoard`: shared 15×15 board renderer.
- `usePointerDragDrop`: existing touch and pen drag path.
- `useBoardEditor`: reuse for reference/manual correction patterns, not as the
  complete live-game state machine.
- `BlankTileDialog`, `MobileTilePicker`, and `KeyboardTileStatus`.
- `shared/coordinates.ts` and `shared/tiles.ts`.
- `server/game/rules.ts` and dictionary validation on the server.
- `server/routes/gameplayReferences.ts` and `reference-store.ts` for public data.
- Existing `AuthProvider` and server auth middleware for ownership checks.

The current replay logic in `MultiTurnReferences.tsx` must be extracted into
shared navigation code before the private game UI is built.

## Related existing plans

- `gameplay-reference-review-mvp.md`: current public reference-review contract.
- `gameplay-review-feature-checkpoint.md`: existing board/editor reuse details.
- `persistence-plan.md`: prior API and Supabase persistence direction.
- `design-db-schema.md`: prior `games`, `game_players`, and `turns` model.

These documents remain historical/design inputs; this plan resolves their
overlap for the new mobile-first annotated-game flow.

## Phase dependency order

```text
01 Contract
  ↓
02 Replay foundation → 03 Reference Games migration
  ↓
04 Private persistence
  ↓
05 Board-first setup
  ↓
06 Turn actions and endings
  ↓
07 Ongoing and History replay
  ↓
08 Verification and rollout
  ↓
12–16 Endgame contract, settlement, persistence, Practice parity, and results
```

## Documentation rule

Each phase document contains: goal, dependencies, scope, non-goals, reuse,
data/API changes, acceptance criteria, and tests. Keep each phase below 200
lines. Use separate reference documents for schemas or long examples.
