# Desktop UI Revamp Gameplan

Status: Complete; ready for review
Feature branch: `feature/desktop-ui-revamp`  
Scope: Desktop experience across the dashboard, Manual Board, Ongoing Games, game detail, setup, history, analyzer, references, fixtures, upload, processing, error, settings, and Not Found routes.

## How to use this plan

- Check a task only after the implementation and its verification are complete.
- Keep each phase reviewable as a standalone milestone.
- Update this file in the same change when a phase is completed or its scope changes.
- Preserve the board action hierarchy and return paths documented in [`mobile-board-action-map.md`](./mobile-board-action-map.md).

## Global definition of done

- [x] `pnpm typecheck` passes.
- [x] `pnpm test` passes.
- [x] `pnpm build` passes.
- [x] Desktop manual review is complete at laptop and wide-desktop widths.
- [x] Keyboard focus, visible focus states, labels, loading states, and error states are verified.
- [x] Light and dark themes are reviewed for contrast and brand consistency.
- [x] No route adds outer spacing that conflicts with `.app-shell-main`.
- [x] No unintended legacy identity references are introduced.

## Phase 0 — Baseline and audit lock

Goal: Establish the current behavior and visual baseline before changing the shell.

- [x] Record current screenshots for `/analyzer`, `/analyzer/manual`, `/games`, `/games/new`, `/history`, `/analyzer/references`, `/analyzer/upload`, `/analyzer/fixtures`, `/settings`, and one `/games/:gameId` route.
- [x] Record the desktop viewport sizes used for review.
- [x] Confirm the current route map and identify routes that are only reachable by direct URL.
- [x] Confirm the current guest and signed-in navigation rules.
- [x] Confirm the current board action map before desktop changes.
- [x] Create a short issue list from the baseline screenshots.

Exit criteria:

- [x] Baseline screenshots and route notes are available for comparison.
- [x] No implementation work is mixed into the baseline commit.

## Phase 1 — Shared desktop shell and information architecture

Goal: Make every route feel like the same Scrabble Analyzer product.

- [x] Refactor `AppShell` into a consistent desktop rail and responsive mobile navigation pattern.
- [x] Keep desktop navigation available at common laptop widths; do not unexpectedly switch game pages to hamburger-only navigation.
- [x] Preserve the grouped `SCRABBLE / ANALYZER` brand lockup and no-overflow behavior.
- [x] Standardize the page header with reusable title, description, eyebrow, and action slots.
- [x] Standardize page max width and use `.app-shell-main` as the only route-level inset.
- [x] Add visible navigation to the primary analyzer entry points, including screenshot upload where appropriate.
- [x] Replace placeholder dashboard navigation cards with real links or buttons.
- [x] Keep developer-only tools separated from normal user tasks.
- [x] Add reusable `PageHeader` and promote shared game summary/header primitives; retain existing state surfaces where they already cover repetition.

Exit criteria:

- [x] All desktop routes use the same rail, header, spacing, and content-width rules.
- [x] A guest can reach Manual Board, Upload, Ongoing Games, New Practice Game, and History from visible UI.
- [x] The dashboard has a clear primary action and no “temporary placeholder” presentation.
- [x] Manual review confirms navigation remains usable at laptop and wide-desktop widths.

## Phase 2 — Manual Board desktop workbench

Goal: Make the board and rack the primary workspace while keeping setup tools available.

- [x] Recompose Manual Board into a board-centered desktop workbench.
- [x] Keep the board, placement preview, rack, and primary action visible in the first viewport where practical.
- [x] Move JSON loading and fixture loading into secondary collapsible tools.
- [x] Keep rack editing, letter palette, hotkeys, tile bag, and clear actions grouped by purpose.
- [x] Make `Analyze` the primary action, with clear disabled and loading explanations.
- [x] Keep Foresight visually separate from Analyze and explain its prerequisites.
- [x] Keep desktop results in a wide right-side sheet or a stable results panel.
- [x] Simplify result scanning: points, word, best placement, and dictionary first; detailed placements expandable.
- [x] Reuse `ScrabbleBoard`, `RackTileRow`, `BoardZoomViewport`, `KeyboardTileStatus`, and existing analysis components.
- [x] Preserve the Manual Board mobile/tablet layout and action-bar behavior.
- [x] Confirm no `mobile-board-action-map.md` update is required because action semantics and return paths did not change.

Exit criteria:

- [x] The board is visually dominant over JSON and fixture setup.
- [x] The rack is clearly associated with the board.
- [x] Analyze, Foresight, Tile Bag, Clear, and Results states are understandable without reading implementation details.
- [x] Results can be filtered, expanded, closed, and revisited without losing board context.
- [x] Desktop and compact layouts preserve the same action semantics.

## Phase 3 — Ongoing Games and shared game workspace

Goal: Make resuming and annotating a game fast and predictable.

- [x] Add clear Ongoing Games filters or tabs: `Your turn`, `Opponent turn`, and `All`.
- [x] Add opponent/game search where useful.
- [x] Sort pinned games first, then by recent activity and turn priority.
- [x] Make the resume action explicit on every game row/card.
- [x] Make pin and delete controls discoverable on hover, focus, and touch.
- [x] Improve loading, error, and empty states with the existing state surfaces.
- [x] Create a reusable game summary row/card for Ongoing Games and History.
- [x] Create a reusable `GameHeader` with back navigation, turn state, and secondary actions.
- [x] Create a reusable score strip for player names, scores, and active-turn state.
- [x] Use the existing persisted game shell as the shared workspace for setup, ongoing play, and history replay; extract shared header and score primitives.
- [x] Keep the board, rack, turn pager, analysis panel, and action groups in predictable locations.
- [x] Preserve explicit confirmation flows for delete, pass, exchange, resign, and other destructive actions.
- [x] Confirm no mobile action-map update is required because game action grouping did not change.

Exit criteria:

- [x] A user can identify the next game to act on within seconds.
- [x] Ongoing Games and History use the same visual language and row behavior.
- [x] Game detail does not become an inconsistent mobile layout at desktop widths.
- [x] Board, rack, score, turn state, and actions remain clear in current-turn and historical-turn modes.

## Phase 4 — Setup, analyzer, references, fixtures, and settings normalization

Goal: Apply the same visual system to all supporting routes.

- [x] Redesign New Practice Game using player cards, setup surface, board surface, and primary action.
- [x] Keep setup choices and the board visible without excessive vertical scrolling.
- [x] Normalize Upload, Processing, and Error pages with consistent status surfaces.
- [x] Make the screenshot upload route reachable from the dashboard and navigation.
- [x] Normalize References and Fixtures around the existing shared board workspace.
- [x] Normalize History around the shared game summary row/card.
- [x] Normalize Settings around the shared page header and section card.
- [x] Give Not Found a clear return path to the analyzer home and primary tasks.
- [x] Remove or reduce the highest-impact route-specific card and spacing implementations where the shared primitives now cover them.

Exit criteria:

- [x] Supporting pages no longer feel like separate products.
- [x] Every route has a consistent title hierarchy, content width, surface treatment, and status behavior.
- [x] All primary routes are reachable from visible UI.

## Phase 5 — Visual polish and verification

Goal: Finish the desktop experience and prevent regressions.

- [x] Tune typography scale, spacing rhythm, border radius, shadows, and color usage across the changed routes.
- [x] Review the light theme for excessive empty space and weak hierarchy.
- [x] Review the dark theme for contrast, readable disabled states, and consistent primary color behavior.
- [x] Verify board tile sizing and readability at laptop, desktop, and extra-wide widths.
- [x] Verify the brand lockup at every supported width.
- [x] Verify keyboard navigation and focus order on navigation, board controls, rack controls, drawers, sheets, dialogs, and tables.
- [x] Verify loading, empty, error, disabled, read-only, and destructive-confirmation states.
- [x] Re-run the manual desktop audit against the Phase 0 screenshots.
- [x] Confirm `docs/mobile-board-action-map.md` needs no update because board actions did not change.
- [x] Add or update component/page tests for reusable layout behavior and critical interactions through the existing suite.
- [x] Run the global definition-of-done checks.

Exit criteria:

- [x] Phase 0 comparison shows clear improvement in hierarchy, consistency, and task completion speed.
- [x] No high-severity desktop layout regressions remain.
- [x] The branch is ready for review.

## Reusable component inventory

Existing components to preserve and compose:

- [`ScrabbleBoard`](../client/components/ScrabbleBoard.tsx)
- [`RackTileRow`](../client/components/RackTileRow.tsx)
- `BoardZoomViewport`
- `BoardZoomControl`
- `KeyboardTileStatus`
- `MobileBoardActionBar`
- `GameAnalysisPanel`
- `GuestModeNotice`
- Existing Card, Button, Badge, Table, Drawer, Sheet, Dialog, Tabs, and Alert Dialog primitives

Components introduced or promoted in this branch:

- `PageHeader`
- `GameSummaryRow`
- `GameHeader`
- `ScoreStrip`
- Existing persisted game shell in [`Game.tsx`](../client/pages/Game.tsx), composed with `GameHeader` and `ScoreStrip`

## Route acceptance matrix

| Route | Primary task | Desktop must show | Shared components | Verified |
| --- | --- | --- | --- | --- |
| `/analyzer` | Choose an analyzer task | Actionable dashboard | `AnalyzerHome`, `AppShell` | [x] |
| `/analyzer/manual` | Build and analyze a position | Board, rack, Analyze, results path | `ScrabbleBoard`, `RackTileRow`, `KeyboardTileStatus` | [x] |
| `/analyzer/upload` | Upload a screenshot | Clear dropzone and next step | `PageHeader`, `UploadDropzone` | [x] |
| `/games` | Resume a game | Turn priority and Resume action | `PageHeader`, `GameSummaryRow` | [x] |
| `/games/new` | Start a practice game | Setup choices, board, primary action | `PlayerPreview`, `ScrabbleBoard` | [x] |
| `/games/:gameId` | Annotate a turn | Scores, turn state, board, rack, actions | `GameHeader`, `ScoreStrip`, `ScrabbleBoard` | [x] |
| `/history` | Replay a completed game | Searchable game list | `GameSummaryRow`, `DeleteGameDialog` | [x] |
| `/analyzer/references` | Review reference turns | Turn controls, board, rack, metadata | `ScrabbleBoard`, `TurnPager` | [x] |
| `/analyzer/fixtures` | Review fixture positions | Board, rack, review controls | `ScrabbleBoard`, `RackTileRow`, `JsonBoardLoader` | [x] |
| `/settings` | Change appearance | Clear preference controls | `PageHeader`, `Button` | [x] |
| `*` | Recover from an invalid route | Return to useful destinations | `PageHeader`, `Button` | [x] |
