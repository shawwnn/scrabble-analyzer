# Phase 03 — Reference Games Migration

## Status

Implemented on this branch. The legacy route remains available as a redirect.

## Goal

Rename and adapt the current public development tool so users understand that
it contains reference records, not their private game history.

## Dependencies

- Phase 01 contract.
- Phase 02 replay foundation.

## Existing source and behavior

- `client/pages/MultiTurnReferences.tsx` loads the public reference list and one
  selected JSON-shaped record through the API.
- `server/routes/gameplayReferences.ts` exposes list, read, and correction APIs.
- `server/lib/reference-store.ts` reads Supabase `reference_documents` when
  configured and local JSON otherwise.
- `server/gameplay-references/multi-turn/full-game-001/game-data.json` remains seed/source
  data, not a user game.

## UI changes

- Rename the analyzer navigation label from `Gameplay` to `Reference Games`.
- Prefer `/analyzer/references` for the new entry point.
- Keep `/analyzer/gameplay` as a redirect during migration so existing links
  continue to work.
- Use the shared `TurnPager` and `ReplayStateBanner`.
- Keep public access without authentication.
- Keep manual board correction explicitly labeled as reference review.

## Persistence boundary

Reference correction may continue to update `boardAfter` and review status in
`reference_documents`. It must not call user-game APIs or create owner records.

## Acceptance criteria

- A signed-out user can open Reference Games.
- Existing reference links redirect or continue to render.
- Game and turn selection remain URL-addressable.
- Left/right keys and touch Previous/Next use shared navigation.
- The page never appears in private Game History.
- The page identifies itself as reference/review material.

## Tests

- Route redirect test or route-level smoke test.
- Public reference list/read tests.
- Shared pager regression tests.
- Manual mobile verification for board, selector, pager, and correction panel.

## Non-goals

- No authenticated user-game storage.
- No change to reference JSON shape beyond an adapter if required.
- No live-game controls.
