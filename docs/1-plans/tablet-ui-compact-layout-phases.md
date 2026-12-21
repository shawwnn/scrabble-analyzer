# Tablet UI Layout Plan

Status: In progress  
Branch: `codex/tablet-ui-compact-layout`  
Goal: Reduce page scrolling on tablets across the app while keeping the board, rack, and main actions easy to reach.

## Scope

- Tablet portrait and landscape only. Phone and desktop behavior stays unchanged.
- Prefer fitting the main task in the viewport. Allow scrolling for long content, large text, and short screens.
- Reuse existing components, responsive styles, and action flows. Keep changes small and responsibilities clear.
- Follow DRY, KISS, and SOLID principles. Extract shared behavior only where pages need it.
- No implementation decisions are approved by this draft. Review decision points when each phase group is ready.

## Phase 1 — Tablet UI Audit

### 1.1 — Review Current Screens

- [x] Scan guest screens at 768 × 1024 and 1024 × 768.
- [x] Review Dashboard, Manual Board, Upload, Ongoing Games, New Game, History, Settings, and Interview Prep access.
- [ ] Scan signed-in references, populated games, results, processing, and error states with suitable test data.
- [ ] Cover game history detail, route redirects, and Not Found alongside the main routes.

### 1.2 — Record Findings

- Manual Board at 1024px shows a permanent sidebar and a narrow board beside a tall controls panel.
- At 768px, Manual Board shows the board and rack first, with additional page height for controls.
- New Game measured approximately 1420px and 1412px tall at the two tested sizes.
- Dashboard, empty game lists, History, and Settings fit the tested viewports in guest mode.
- Upload is slightly taller than the landscape viewport. Signed-in screens remain unverified.

## Phase 2 — Shared Tablet Layout

### 2.1 — Define Tablet Behavior

- [x] Add touch-tablet detection for widths from 768px to 1279px.
- [ ] Verify both orientations, including large touch tablets.
- [x] Reuse `AppShell` and existing navigation.
- [x] Keep the brand lockup grouped and support Escape to close tablet navigation.

### 2.2 — Adjust Shared Layout

- [x] Use the navigation drawer on touch tablets and retain the shared page inset.
- [ ] Reserve usable space for headers and safe-area insets.
- [x] Allow navigation links to scroll in short viewports.

Decision points for Phases 2–3

- Tablet detection at overlapping desktop widths and large tablet sizes.
- Whether to change the shared 36px spacing guardrail for tablets.
- Navigation rail versus menu at each available width.

Group 1 implementation uses a coarse pointer and the tablet width range. Large tablets outside that range and devices reporting a fine pointer retain the existing layout. Revisit this boundary and the spacing guardrail during review.

## Phase 3 — Board Workspaces

### 3.1 — Manual Board

- [x] Keep the board first and the rack directly below it on touch tablets.
- [x] Cap board width using available viewport height while preserving zoom.
- [x] Reuse the compact action bar and drawers for secondary tools.

### 3.2 — Game and Setup

- [x] Keep game scores above the board and reuse compact turn actions.
- [x] Place New Game setup in an expandable surface with a landscape split.
- [ ] Preserve live, historical, read-only, and confirmation states.

### 3.3 — Board Action Map

- [x] Update `docs/mobile-board-action-map.md` with tablet action surfaces.
- [x] Preserve stable action IDs, icons, disabled and loading states, and return paths.

Simulated tablet previews covered Manual Board and New Game. The board reserves 320px for surrounding controls. Physical touch and populated Game screens still need review.

## Phase 4 — Analysis and References

### 4.1 — Results

- [x] Split the board and results in landscape when at least 1000px is available.
- [x] Use Board and Results controls in portrait and narrower landscape layouts.
- [x] Keep filters, suggestions, and foresight in the results surface.

### 4.2 — References

- [x] Reuse the compact board action bar for both reference editors.
- [x] Keep the rack below the board and use existing drawers for notes and editing.
- [x] Preserve save, undo, review, and destructive confirmation flows.
- [ ] Verify signed-in reference and populated results screens on a touch tablet.

Decision points for Phases 3–4

- Minimum usable board size and when zoom becomes necessary.
- Side panel versus tabs or sheets for results and reference details.

## Phase 5 — Supporting Pages

### 5.1 — Lists and Dashboard

- [x] Keep Dashboard cards in a row when labels fit.
- [x] Compact game and history rows while retaining search and detail access.
- [x] Give long lists a bounded, keyboard-accessible scrolling area.

### 5.2 — Upload and Status

- [x] Reduce upload spacing on tablets.
- [x] Compact processing progress, errors, and retry surfaces.
- [x] Review shared loading, empty, and Not Found surfaces.

### 5.3 — Settings and Interview Prep

- [x] Keep theme options compact and readable.
- [x] Place supporting material beside the question in wider landscape layouts.
- [x] Collapse hints and repository references on tablets.

Guest previews at 768 × 1024 and 1024 × 768 fit without horizontal overflow. Populated lists and signed-in Interview Prep still need review.

Decision points for Phase 5

- Which supporting details merit a sheet or expandable section after review.

## Phase 6 — Verification

### 6.1 — Tablet Review

- [ ] Check portrait and landscape on each route, including populated and signed-in states.
- [ ] Verify board and rack visibility, touch targets, focus, zoom, and safe areas.
- [ ] Check light and dark themes, enlarged text, and short viewport fallback.
- [ ] Compare three cases on each board route: portrait, landscape, and enlarged text.

### 6.2 — Regression Review

- [ ] Verify phone and desktop layouts remain unchanged.
- [ ] Run `pnpm typecheck`, `pnpm test`, and `pnpm build` after implementation.
- [ ] Record remaining scrolling and any accepted trade-offs in this plan.

## Review Notes

Review decision points before implementing the relevant phase group. Keep the draft updated as decisions are made. Existing board behavior and shared spacing rules remain in force until a change is agreed.
