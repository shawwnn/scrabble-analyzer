# Gameplay References

This is the home for both kinds of gameplay reference.

- `single-turn/` contains board and rack positions in `<scenario>-board.json` files. The Single-Turn References page loads these positions for review.
- `multi-turn/` contains complete or partial played sequences. Each `full-game-###/` folder contains `game-data.json` and `game-record.md`. The Multi-Turn References page browses their turns.

Keep existing filenames and document IDs stable. Add a single-turn board at the top level of `single-turn/` to make it visible in the page. Supporting incident JSON in `single-turn/foresight-incidents/` is used by tests and is not a board position in the page.

The API and seed command share file discovery in `server/lib/reference-files.mjs`. With Supabase configured, the API reads `reference_documents`. After changing source JSON, run `pnpm db:seed-references` against the intended database to publish it. This upserts Git records unless the site's version has been edited. Site edits carry `origin: "site"` and
remain authoritative in Supabase. Download JSON from the page and place it in this directory when a site
record should also be checked into Git. The seed never deletes database rows.
