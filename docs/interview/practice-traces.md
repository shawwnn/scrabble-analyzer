# Guided code reading exercises

Interview preparation only. Use these alongside the [phased walkthrough](codebase-walkthrough.md). Set breakpoints or search for the named functions. Write down inputs, outputs and one failure case for each trace.

## Trace A — Analyze a board

1. Open `client/pages/AnalyzerManual.tsx`. Find the analysis action and the request it constructs. Identify where the board, rack and dictionary selection come from.
2. Open `client/lib/analysis-input.ts`. Convert a square such as key `7,7` with letter `A` into a row and column record. Check how a wildcard is represented.
3. Follow `client/lib/shared-analysis-cache.ts`. A sorted rack and sorted board entries make equivalent requests share a key. An in-flight promise prevents duplicate requests for that key.
4. Follow `client/lib/analyze-api.ts` into `server/routes/analyze.ts`. Find the Zod parse and the early error responses. Consider a request with an invalid exact sequence.
5. In `server/lib/analyze.ts`, find grid validation, existing-word checks, move generation and grouping. Note how an invalid board word can stop analysis unless the request allows it.
6. Find `generateMoves` in `server/lib/movegen.ts`. Follow a recursive branch through trie children. Look for rack counts, cross-check masks, placement and backtracking.
7. Find `scoreMove` in `server/lib/score.ts`. Explain which tiles receive premium multipliers and why a blank scores zero.
8. Return to `client/pages/AnalyzerResults.tsx`. Find how a selected word exposes placements. Follow the detail request to `handleAnalyzePlacements`.

Practice answer: “The browser sends a structured board and rack. The server validates them, searches the dictionary for legal placements, scores them, and returns grouped suggestions. The UI can request more placements for a selected word.”

## Trace B — Submit a game action

1. In `client/pages/Game.tsx`, search for `pending` and `submitGameAction`. Separate the temporary placement from the saved game state.
2. In `client/lib/game-api.ts`, inspect the action payload and request handling.
3. In `server/routes/games.ts`, find the `/:gameId/actions` handler. Identify checks for occupied squares and available rack tiles.
4. Follow placement rules in `server/game/rules.ts`, word extraction in `server/game/words.ts`, and scoring in `server/game/scoring.ts`.
5. Find the call to `record_annotated_game_action`. Inspect its SQL definition in `supabase/migrations/20261202_annotated_games_action_rpc.sql` and check later migrations for changes.
6. For end conditions, inspect `shared/game-action-rules.ts` and `shared/game-settlement.ts`. Compare a pass with a play that empties the rack when the bag is empty.

Practice answer: “The interface lets the player stage a move. The server checks the submitted action against game state and records it through the database RPC.”

## Trace C — Understand a hint and a future move

1. Open `client/hooks/useBoardHints.tsx` and `client/lib/hint-session.ts`. Find what identifies a challenge and how revealed hints are tracked.
2. Inspect `client/lib/hint-candidates.ts` and `client/lib/hint-clues.ts` to see how candidate moves become clues.
3. Follow `client/lib/foresight-api.ts` to `server/routes/foresight.ts`. Read `server/lib/foresight-search.ts` and `server/lib/foresight-probability.ts`.
4. Explain the difference between a guaranteed legal current move and a possible follow-up dependent on a future draw. For defensive warnings, inspect `server/routes/foresight-defensive.ts` separately.

## Trace D — Check a protected operation

1. Read `client/auth/AuthProvider.tsx` and `server/auth/request-auth.ts`.
2. Find `requireOwner` in `server/middleware/auth.ts` and its use in `server/index.ts`.
3. Explain the difference between a missing token, an unapproved account and missing server configuration.
4. Inspect `server/auth/owner.test.ts` for examples. Never copy values from a local `.env` file into interview notes.

## Trace E — Prove understanding

Choose a test related to one trace. Predict its result before running it. For example, run `pnpm exec vitest --run server/lib/bingo.test.ts`. Explain what the test establishes and what it leaves untested. If a test fails, inspect the failure before changing anything.
