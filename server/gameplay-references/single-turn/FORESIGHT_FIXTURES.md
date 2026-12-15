# Foresight fixture instructions

Use one *-board.json file for each Foresight position.

- Keep the current board in root-level occupied_tiles coordinates.
- Keep the current rack in root-level rack.
- Keep is_foresight: true and reviewed: false at the root.
- Preserve the existing fixture fields: board, words, last_active_word,
  and user_suggested_best_word.
- Add the training record under foresight with:
  board_coordinates, current_rack, submitted_play, rack_before,
  rack_after, reason, favorable_tile_draws, and after.
- For Defensive Foresight candidates, also add defensive_observation with the
  observed threat, blocked access, remaining access, and confidence. Keep this
  evidence descriptive; it does not replace the runtime warning contract.
- Every favorable_tile_draws entry must name the specific tile or tiles and
  include a connected play_from_favorable_tile_draw with exact coordinates.
- Set reviewed to true only after the board, rack, play, and Foresight
  continuation have been checked.

## Loading fixtures

The JSON files are the source data in Git.

- With no Supabase server configuration, the API reads `server/gameplay-references/single-turn`
  directly.
- With `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` configured, the API
  reads the Supabase `reference_documents` table instead of the local files.
- Apply the `reference_documents` SQL migration once when setting up a new
  database. Do not run a migration for every new fixture.
- After adding or editing JSON, run this idempotent sync from a trusted shell:

  ```bash
  pnpm db:seed-references
  ```

  The command upserts all fixture and gameplay-reference JSON into Supabase.
  It preserves references edited on the site; export those explicitly before updating Git.
- Refresh the Single-Turn References page after seeding. The API lists fixture IDs without
  the `-board.json` suffix, such as `foresight-gor-j8`.

## Current collection phase

Keep adding and syncing fixture JSONs while the Foresight dataset is being
built. The current implementation only provides the read-only tile-state
contract and exact favorable-draw probability primitive; it does not yet
implement full Foresight gameplay ranking. Leave new
records as `reviewed: false` until their board coordinates, rack transition,
submitted play, reason, favorable draws, and connected follow-up plays have
been checked. The eventual feature should be designed from the patterns in
this collected dataset.
