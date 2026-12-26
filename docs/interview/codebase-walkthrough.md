# Scrabble Analyzer codebase walkthrough

Interview preparation only. Use this as a reading plan to understand the code generated with Codex. Work through the phases in order, taking notes in your own words. The paths below point to the implementation. Check the current code when details change.

## Phase 1 — Run the project and find the entry points

Read `package.json`, `vite.config.ts`, `client/App.tsx`, and `server/index.ts`.

- `pnpm dev` starts Vite. Its Express plugin mounts the API in the same development server on port 8080.
- `client/App.tsx` mounts React, sets up providers, and defines routes. The root redirects to `/analyzer`. `client/components/AppShell.tsx` wraps the pages and `AnalyzerLayout` wraps analyzer routes.
- `server/index.ts` creates the Express app, installs middleware, and registers API handlers.
- `server/node-build.ts` serves the built SPA in the standalone production server. `api/index.ts` adapts the app for the Vercel entry point.
- `shared/` contains types and logic used on both sides. `client/` holds browser code and `server/` holds server-only code.

Try running the app and opening Analyzer and Games. Inspect a request in the browser Network panel. Explain where a URL is matched and where an API request is handled.

## Phase 2 — Understand the board and data contracts

Read `shared/api.ts`, `shared/game.ts`, `server/lib/board.ts`, `client/lib/analysis-input.ts`, and `client/components/ScrabbleBoard.tsx`.

- The analyzer uses row and column coordinates on a 15×15 board. The center is index 7 in zero-based coordinates.
- The editor represents occupied tiles in client state. `boardToAnalysisInput` converts keyed tiles into coordinate records, uppercases letters, and marks blanks.
- `buildGrid` creates the server grid and reports input issues. Board helpers read contiguous runs of tiles.
- `AnalyzeRequest` and `AnalyzeResponse` describe the network contract. Game types describe actions and persisted game data separately.

Trace one tile from a board square to a request record. Explain why a blank needs both its displayed letter and its blank status.

## Phase 3 — Follow one Analyze request

Read `client/lib/initial-analysis.ts`, `client/lib/shared-analysis-cache.ts`, `client/lib/analyze-api.ts`, `server/routes/analyze.ts`, and `server/lib/analyze.ts`.

1. The client prepares board, rack and dictionary choices.
2. The shared client cache normalizes request keys and reuses completed or in-flight requests.
3. The API helper sends the request to `POST /api/analyze`.
4. The route validates the body with Zod, loads the requested dictionaries, and calls `analyzeBoard` for each.
5. Analysis builds the grid, checks existing board words, generates moves, groups and ranks results, and returns summaries.
6. The results interface presents suggestions. Expanded placement details can be requested through `/api/analyze/placements`.

Read `client/pages/AnalyzerManual.tsx`, `client/pages/AnalyzerResults.tsx`, and `client/hooks/useAnalyzerSuggestions.ts` to see how the UI uses the results. The upload path also has `client/pages/AnalyzerUpload.tsx`, `client/pages/AnalyzerProcessing.tsx`, and the image handler in `server/routes/analyze.ts`. Inspect the server-side recognition function for the actual integration and validation.

Practice explaining the request from click to response without memorizing every function.

## Phase 4 — Understand move generation and scoring

Read `server/lib/dictionary.ts`, `server/lib/movegen.ts`, `server/lib/score.ts`, and `shared/compare-moves.ts`.

- The dictionary loader parses the configured word list into a trie and caches it in the server process. A trie follows letter branches and marks complete words.
- `generateMoves` searches horizontally and vertically. It tracks rack letter counts and blanks, follows trie branches, and uses cross-check masks to restrict letters that would form invalid perpendicular words.
- The search checks that an opening play covers the center or that a later play connects to the board. It records placed tiles, leftover rack, hooks and score.
- `scoreMove` accounts for tile values, premium squares, crosswords and the bingo bonus. Ranking uses the move comparison rules.

Walk through a tiny opening position with a known rack. Follow one recursive search branch and explain when it is rejected. Read `server/lib/moves.test.ts` and `server/lib/bingo.test.ts` for examples.

## Phase 5 — Explore game state and interactions

Read `client/pages/Game.tsx`, `client/lib/game-api.ts`, `shared/game.ts`, `server/routes/games.ts`, and `server/game/rules.ts`.

- The game page coordinates the board, working rack, pending tiles, actions and replay. Look at its state declarations first, then find the action submission handlers.
- The game API client exposes operations for loading games, submitting actions and updating rack or bag state.
- The server route handles persisted game operations. The actions route checks submitted state and records actions through a Supabase RPC, with compatibility handling.
- Read `server/game/rules.ts`, `server/game/words.ts`, and `server/game/scoring.ts` for placement validation, formed words and game scoring.
- Read `server/game/tile-bag.ts`, `shared/game-action-rules.ts` and `shared/game-settlement.ts` for tile draws, pass/end conditions and final scoring adjustments.

Trace a play from pending tiles to submission. Then compare a pass or exchange. Guest practice and public viewing have different capabilities, so inspect `client/lib/guest-practice-store.ts` and `getGameCapabilities` in `client/lib/game-api.ts`.

## Phase 6 — Study hints and Foresight

Read `client/hooks/useBoardHints.tsx`, `client/lib/hint-session.ts`, `client/lib/hint-candidates.ts`, and `client/lib/hint-progress.ts`.

- Hint candidates come from analysis results. The session and progress helpers manage what has been revealed for a position.
- Follow the position-building helpers in `client/lib/game-hint-position.ts` and `client/lib/manual-hint-position.ts` to see which board and rack are analyzed.
- For offensive planning, read `server/lib/foresight-search.ts`, `server/lib/foresight-future.ts` and `server/lib/foresight-probability.ts`. The code evaluates possible follow-up opportunities under uncertain draws.
- For defensive warnings, start at `server/routes/foresight-defensive.ts` and `server/lib/foresight-defensive-search.ts`. Follow the warning helpers only after understanding the input and output.

Explain why a move with the highest immediate score may differ from a move that creates a better next-turn opportunity. Be clear that future draws are uncertain.

## Phase 7 — Understand authentication and storage

Read `client/auth/AuthProvider.tsx`, `client/lib/supabase.ts`, `server/auth/request-auth.ts`, `server/auth/owner.ts`, `server/middleware/auth.ts`, and `server/db/supabase.ts`.

- The browser manages the Supabase session and checks owner approval with the server.
- Protected routes use `requireOwner` to authenticate requests and enforce owner access. UI visibility alone does not protect an API.
- Server credentials must stay server-side. Use `.env.example` to identify configuration names without exposing actual values.
- Read the SQL files in `supabase/migrations/` in date order to understand tables, action RPCs, and later compatibility changes.
- For reference documents, inspect `server/routes/gameplayReferences.ts`, `server/routes/fixtures.ts` and `server/lib/reference-store.ts`.

Explain the difference between signing in, authorizing an operation and storing a game.

## Phase 8 — Connect the UI to the underlying logic

Read `client/components/AppShell.tsx`, `client/global.css`, `client/hooks/useBoardEditor.ts`, `client/hooks/usePointerDragDrop.ts`, and `client/components/MobileBoardActionBar.tsx`.

- The shell owns shared navigation and page spacing. The board editor and interaction hooks handle edits and pointer interactions.
- Components in `client/components/ui/` provide reusable UI primitives. Tailwind classes and global tokens control appearance.
- Read `docs/mobile-board-action-map.md` before changing board actions. It records action nesting, states and return paths.
- Read `client/lib/suggestion-filtering.ts`, `client/lib/suggestion-sorting.ts` and `client/lib/suggestion-groups.ts` for result presentation logic.

Try the board with keyboard, touch-sized viewport and mouse. Identify which state changes and which components render it.

## Phase 9 — Verify behavior and explain trade-offs

Read a test beside the code it covers, such as `server/lib/moves.test.ts`, `client/lib/shared-analysis-cache.spec.ts`, or `server/routes/analyze.test.ts`.

- Run `pnpm typecheck`, `pnpm test`, and `pnpm build` to check types, automated tests and production compilation.
- Review `docs/analyzer-performance-phases.md` for the history of large responses and dictionary warm-up. Caches are local to a process and can be lost on a cold start.
- Inspect `client/lib/analyzer-performance.ts` and timing logic in `server/routes/analyze.ts` to understand how performance is observed.

Prepare one example you can demonstrate yourself. State the problem, what Codex generated, what you personally directed or verified, and what you learned by tracing the code.

## Suggested pace

Spend one session on phases 1–3, one on phase 4, one on phase 5, and one each on phases 6–7 and 8–9. Revisit any phase where you cannot yet explain the flow without reading the answer.
