# Desktop UI Revamp Gameplan

Status: Phase 0 complete; Phase 1 in progress  
Feature branch: `feature/desktop-ui-revamp`  
Scope: Desktop experience across the dashboard, Manual Board, Ongoing Games, game detail, setup, history, analyzer, references, fixtures, upload, processing, error, settings, and Not Found routes.

## How to use this plan

- Check a task only after the implementation and its verification are complete.
- Keep each phase reviewable as a standalone milestone.
- Update this file in the same change when a phase is completed or its scope changes.
- Preserve the board action hierarchy and return paths documented in [`mobile-board-action-map.md`](./mobile-board-action-map.md).

## Global definition of done

- [ ] `pnpm typecheck` passes.
- [ ] `pnpm test` passes.
- [ ] `pnpm build` passes.
- [ ] Desktop manual review is complete at laptop and wide-desktop widths.
- [ ] Keyboard focus, visible focus states, labels, loading states, and error states are verified.
- [ ] Light and dark themes are reviewed for contrast and brand consistency.
- [ ] No route adds outer spacing that conflicts with `.app-shell-main`.
- [ ] No unintended legacy identity references are introduced.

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

- [ ] Refactor `AppShell` into a consistent desktop rail and responsive mobile navigation pattern.
- [ ] Keep desktop navigation available at common laptop widths; do not unexpectedly switch game pages to hamburger-only navigation.
- [ ] Preserve the grouped `SCRABBLE / ANALYZER` brand lockup and no-overflow behavior.
- [ ] Standardize the page header with reusable title, description, eyebrow, and action slots.
- [ ] Standardize page max width and use `.app-shell-main` as the only route-level inset.
- [ ] Add visible navigation to the primary analyzer entry points, including screenshot upload where appropriate.
- [ ] Replace placeholder dashboard navigation cards with real links or buttons.
- [ ] Keep developer-only tools separated from normal user tasks.
- [ ] Add reusable `PageHeader`, `PageSection`, `SurfaceCard`, `StatusBanner`, `LoadingState`, `ErrorState`, and `EmptyState` components where repetition exists.

Exit criteria:

- [ ] All desktop routes use the same rail, header, spacing, and content-width rules.
- [ ] A guest can reach Manual Board, Upload, Ongoing Games, New Practice Game, and History from visible UI.
- [ ] The dashboard has a clear primary action and no “temporary placeholder” presentation.
- [ ] Manual review confirms navigation remains usable at laptop and wide-desktop widths.

## Phase 2 — Manual Board desktop workbench

Goal: Make the board and rack the primary workspace while keeping setup tools available.

- [ ] Recompose Manual Board into a board-centered desktop workbench.
- [ ] Keep the board, placement preview, rack, and primary action visible in the first viewport where practical.
- [ ] Move JSON loading and fixture loading into secondary collapsible tools.
- [ ] Keep rack editing, letter palette, hotkeys, tile bag, and clear actions grouped by purpose.
- [ ] Make `Analyze` the primary action, with clear disabled and loading explanations.
- [ ] Keep Foresight visually separate from Analyze and explain its prerequisites.
- [ ] Keep desktop results in a wide right-side sheet or a stable results panel.
- [ ] Simplify result scanning: points, word, best placement, and dictionary first; detailed placements expandable.
- [ ] Reuse `ScrabbleBoard`, `RackTileRow`, `BoardZoomViewport`, `KeyboardTileStatus`, and existing analysis components.
- [ ] Preserve the Manual Board mobile/tablet layout and action-bar behavior.
- [ ] Update `mobile-board-action-map.md` if any action, icon, nesting, state, or return path changes.

Exit criteria:

- [ ] The board is visually dominant over JSON and fixture setup.
- [ ] The rack is clearly associated with the board.
- [ ] Analyze, Foresight, Tile Bag, Clear, and Results states are understandable without reading implementation details.
- [ ] Results can be filtered, expanded, closed, and revisited without losing board context.
- [ ] Desktop and compact layouts preserve the same action semantics.

## Phase 3 — Ongoing Games and shared game workspace

Goal: Make resuming and annotating a game fast and predictable.

- [ ] Add clear Ongoing Games filters or tabs: `Your turn`, `Opponent turn`, and `All`.
- [ ] Add opponent/game search where useful.
- [ ] Sort pinned games first, then by recent activity and turn priority.
- [ ] Make the resume action explicit on every game row/card.
- [ ] Make pin and delete controls discoverable on hover, focus, and touch.
- [ ] Improve loading, error, and empty states with the shared components.
- [ ] Create a reusable game summary row/card for Ongoing Games and History.
- [ ] Create a reusable `GameHeader` with back navigation, turn state, and secondary actions.
- [ ] Create a reusable score strip for player names, scores, and active-turn state.
- [ ] Create a shared `GameWorkspace` for setup, ongoing play, and history replay.
- [ ] Keep the board, rack, turn pager, analysis panel, and action groups in predictable locations.
- [ ] Preserve explicit confirmation flows for delete, pass, exchange, resign, and other destructive actions.
- [ ] Update the mobile action map for any changed game action grouping.

Exit criteria:

- [ ] A user can identify the next game to act on within seconds.
- [ ] Ongoing Games and History use the same visual language and row behavior.
- [ ] Game detail does not become an inconsistent mobile layout at desktop widths.
- [ ] Board, rack, score, turn state, and actions remain clear in current-turn and historical-turn modes.

## Phase 4 — Setup, analyzer, references, fixtures, and settings normalization

Goal: Apply the same visual system to all supporting routes.

- [ ] Redesign New Practice Game using the shared page header, player cards, setup surface, board surface, and primary action.
- [ ] Keep setup choices and the board visible without excessive vertical scrolling.
- [ ] Normalize Upload, Processing, and Error pages with shared empty/loading/error surfaces.
- [ ] Make the screenshot upload route reachable from the dashboard and navigation.
- [ ] Normalize References and Fixtures around the shared board workspace.
- [ ] Normalize History around the shared game summary row/card.
- [ ] Normalize Settings around the shared page header and section card.
- [ ] Give Not Found a clear return path to the analyzer home and primary tasks.
- [ ] Remove redundant route-specific card and spacing implementations where shared components cover them.

Exit criteria:

- [ ] Supporting pages no longer feel like separate products.
- [ ] Every route has a consistent title hierarchy, content width, surface treatment, and status behavior.
- [ ] All primary routes are reachable from visible UI.

## Phase 5 — Visual polish and verification

Goal: Finish the desktop experience and prevent regressions.

- [ ] Tune typography scale, spacing rhythm, border radius, shadows, and color usage across routes.
- [ ] Review the light theme for excessive empty space and weak hierarchy.
- [ ] Review the dark theme for contrast, readable disabled states, and consistent primary color behavior.
- [ ] Verify board tile sizing and readability at laptop, desktop, and extra-wide widths.
- [ ] Verify the brand lockup at every supported width.
- [ ] Verify keyboard navigation and focus order on navigation, board controls, rack controls, drawers, sheets, dialogs, and tables.
- [ ] Verify loading, empty, error, disabled, read-only, and destructive-confirmation states.
- [ ] Re-run the manual desktop audit against the Phase 0 screenshots.
- [ ] Update `docs/mobile-board-action-map.md` for all changed board actions.
- [ ] Add or update component/page tests for reusable layout behavior and critical interactions.
- [ ] Run the global definition-of-done checks.

Exit criteria:

- [ ] Phase 0 comparison shows clear improvement in hierarchy, consistency, and task completion speed.
- [ ] No high-severity desktop layout regressions remain.
- [ ] The branch is ready for review.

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

Components to introduce or promote:

- `PageHeader`
- `PageSection`
- `SurfaceCard`
- `StatusBanner`
- `LoadingState`
- `ErrorState`
- `EmptyState`
- `GameSummaryRow`
- `GameHeader`
- `ScoreStrip`
- `GameWorkspace`
- `BoardWorkspace`
- `BoardActionGroup`
- `ResultsPanel`
- `ResultsTable`

## Route acceptance matrix

| Route | Primary task | Desktop must show | Shared components | Verified |
| --- | --- | --- | --- | --- |
| `/analyzer` | Choose an analyzer task | Actionable dashboard | `PageHeader`, `SurfaceCard`, `StatusBanner` | [ ] |
| `/analyzer/manual` | Build and analyze a position | Board, rack, Analyze, results path | `BoardWorkspace`, `ScrabbleBoard`, `RackTileRow` | [ ] |
| `/analyzer/upload` | Upload a screenshot | Clear dropzone and next step | `PageHeader`, `EmptyState`, `StatusBanner` | [ ] |
| `/games` | Resume a game | Turn priority and Resume action | `GameSummaryRow`, filters, `EmptyState` | [ ] |
| `/games/new` | Start a practice game | Setup choices, board, primary action | `GameWorkspace`, `ScrabbleBoard` | [ ] |
| `/games/:gameId` | Annotate a turn | Scores, turn state, board, rack, actions | `GameWorkspace`, `ScoreStrip` | [ ] |
| `/history` | Replay a completed game | Searchable game list | `GameSummaryRow`, `EmptyState` | [ ] |
| `/analyzer/references` | Review reference turns | Turn controls, board, rack, metadata | `BoardWorkspace`, `TurnPager` | [ ] |
| `/analyzer/fixtures` | Review fixture positions | Board, rack, review controls | `BoardWorkspace`, `StatusBanner` | [ ] |
| `/settings` | Change appearance | Clear preference controls | `PageHeader`, `PageSection` | [ ] |
| `*` | Recover from an invalid route | Return to useful destinations | `PageHeader`, `EmptyState` | [ ] |
