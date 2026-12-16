# Multi-turn reference deletion: implementation plan

## Scope

Add an authenticated, confirmed delete flow for multi-turn gameplay references.
User-created drafts and site-owned overrides may be deleted. Git-backed reference
data remains protected so a UI action cannot remove canonical repository data.

The implementation branch is `codex/delete-multi-turn-references`, based on
`462a5bc` (`test: cover incomplete multi-turn drafts`).

## Execution rules

- Limit each implementation phase or subphase to at most 50 lines of new or modified code.
- Keep source, test, and documentation lines at or below 120 characters.
- Use the simplest readable implementation that fits the existing architecture.
- Avoid unnecessary abstractions, dependencies, boilerplate, and duplicate logic.
- Run relevant tests, formatting checks, and typecheck after every phase or subphase.
- Create a local Git commit with a clear message after every successfully validated phase or subphase.
- Continue automatically to the next phase after validation succeeds.
- Pause only for a critical failure, unresolved architectural decision, or explicit authorization requirement.
- Never push to the remote repository unless explicitly requested.

## What done looks like

- A signed-in owner can delete an eligible multi-turn reference from desktop and mobile.
- Deletion always requires an explicit confirmation.
- Unsaved edits are not silently lost; the confirmation explains the consequence.
- Protected Git-backed references are clearly unavailable for deletion.
- Supabase and local JSON storage enforce the same deletion boundary.
- Successful deletion removes the reference from the list and returns to a valid reference or empty state.
- Failed deletion keeps the current selection and local edits available for retry.
- API, storage, UI, responsive, and action-map checks pass.

## Decisions and safety boundaries

1. `DELETE /api/gameplay-references/:gameId` is owner-authenticated with `requireOwner`.
2. Site-owned records and site overrides are deletable; Git-backed records are protected.
3. The server, not only the UI, enforces deletion eligibility.
4. A local fallback must never remove a checked-in `game-record.md` or a protected source folder.
5. A successful delete returns `204`. Protected records return `409`; missing records return `404`.
6. The delete action is unavailable while a save is in progress or while creating an unsaved draft.

## Current architecture

- `server/routes/gameplayReferences.ts` owns list, read, create, draft update, and turn-correction handlers.
- `server/lib/reference-store.ts` switches between Supabase and local JSON persistence.
- Local gameplay data is stored at `server/gameplay-references/multi-turn/<id>/game-data.json`.
- Supabase rows live in `reference_documents` and carry `origin: "git"` or `origin: "site"`.
- `client/pages/MultiTurnReferences.tsx` owns selection, autosave, navigation, and draft state.
- `ReferenceMobileActions` and `MobileBoardActionBar` provide the mobile menu and destructive styling.
- `docs/mobile-board-action-map.md` is the source of truth for new board/reference actions.

## Phased implementation tracker

Each implementation sub-phase should stay focused, keep production changes small,
and end with its relevant tests. Mark the checkbox only after the evidence is
recorded in the progress log.

### Phase 0 — Confirm scope and deletion boundary

- [x] 0a. Inspect the current API, storage, UI, auth, and action-map paths.
- [x] 0b. Confirm that no multi-turn delete endpoint or UI action currently exists.
- [x] 0c. Confirm that protected Git-backed records remain undeletable.
- [x] 0d. Record the final response contract and local-file protection rule.

Done when the deletion boundary and response behavior are agreed before code changes begin.

### Phase 1 — Add storage deletion primitives

- [x] 1a. Add a typed `deleteReferenceDocument` operation to the reference store.
- [x] 1b. For Supabase, scope deletion by `kind`, `document_id`, and site ownership.
- [x] 1c. For local JSON, reject protected records before unlinking any file.
- [x] 1d. Remove only the gameplay JSON and an empty directory; preserve companion source files.
- [x] 1e. Return explicit deleted, missing, and protected outcomes to the route layer.

Done when storage tests prove that eligible records delete and protected records remain intact
in both backends.

### Phase 2 — Add the authenticated delete API

- [x] 2a. Implement `deleteGameplayReference` with ID validation and storage outcome handling.
- [x] 2b. Register `DELETE /api/gameplay-references/:gameId` behind `requireOwner`.
- [x] 2c. Keep repeated deletion behavior explicit and covered by tests.
- [x] 2d. Return stable user-facing errors for authentication, protected data, missing data, and storage failure.

Done when route tests cover authorization, success, protected data, missing data, repeats, and failures.

### Phase 3 — Add the desktop and mobile delete flow

- [x] 3a. Add delete target, loading, and error state to `MultiTurnReferences`.
- [x] 3b. Add a desktop delete control near game selection with an accessible label.
- [x] 3c. Add mobile action ID `game-reference-delete` under the Game reference menu.
- [x] 3d. Use a reference-specific confirmation dialog with destructive styling and loading state.
- [x] 3e. Explain that unsaved edits will be discarded before confirmation.
- [x] 3f. Disable deletion for protected, unsaved, or currently saving references.
- [x] 3g. After success, remove the item and navigate to the next valid reference or empty state.
- [x] 3h. Keep the current reference and edits intact when deletion fails.

Done when the action is keyboard accessible, responsive, confirmed, and state-safe on success or failure.

### Phase 4 — Update action documentation and focused coverage

- [x] 4a. Document the delete action, `Trash2` icon, surface, disabled states, and return path.
- [x] 4b. Document the confirmation flow in `docs/mobile-board-action-map.md`.
- [x] 4c. Cover deletion eligibility and outcomes in focused API and storage tests.
- [x] 4d. Cover companion-file protection and empty draft-folder cleanup in storage tests.

Done when implementation and action-map documentation describe the same nesting and state behavior.

### Phase 5 — Verify and release

- [x] 5a. Run focused reference route and storage tests.
- [x] 5b. Run the full test suite and typecheck.
- [x] 5c. Run formatting and diff checks.
- [x] 5d. Run the production build.
- [x] 5e. Exercise the protected, draft, dirty, saving, error, and empty-list code paths.
- [x] 5f. Record test counts, build results, and the implementation commit below.

Done when all acceptance checks pass and the progress log contains reproducible evidence.

## Acceptance checks

- [x] Unauthenticated delete is rejected.
- [x] Eligible site-owned draft deletes from Supabase.
- [x] Eligible local draft deletes without removing unrelated files.
- [x] Git-backed `full-game-001` remains protected.
- [x] Delete requires explicit confirmation.
- [x] Dirty edits are clearly acknowledged before deletion.
- [x] A failed delete does not clear the editor or local draft.
- [x] A successful delete cannot leave a stale selected game in the URL.
- [x] Mobile action nesting and return paths match the action map.
- [x] Tests, typecheck, formatting, and build pass.

## Progress log

| Date | Phase | Result | Evidence |
| --- | --- | --- | --- |
| 2026-12-16 | 0a/0b | Audited API, storage, UI, auth, and action paths. | No delete implementation exists. |
| 2026-12-16 | 0c/0d | Protected Git-backed records and documented the contract. | Scope and safety boundaries. |
| 2026-12-16 | 1a-1e | Added protected backend deletion outcomes. | 3 tests, typecheck; `a76e1e9`. |
| 2026-12-16 | 2a-2d | Added authenticated delete routing and outcome tests. | 9 route tests, typecheck; `e66ef8c`. |
| 2026-12-16 | 3a-3h | Added desktop/mobile delete controls. | 12 tests, typecheck; `27cd855`. |
| 2026-12-16 | 4a-4d | Documented the destructive action and focused coverage. | Action map, 17 tests. |
| 2026-12-16 | 5a-5f | Completed final verification. | 74 files, 383 tests, typecheck, build. |

## Implementation commits

| Commit | Phase | Summary | Verification |
| --- | --- | --- | --- |
| `a76e1e9` | 1a/1b/1c/1d/1e | Added protected reference deletion storage. | Focused tests, typecheck. |
| `e66ef8c` | 2a/2b/2c/2d | Added authenticated multi-turn deletion API. | Route tests, typecheck. |
| `87516f2` | 3a | Exposed server deletion eligibility. | Route tests, typecheck. |
| `c2765fc` | 3a/3d/3e/3f/3g/3h | Added delete state and request handling. | Typecheck. |
| `27cd855` | 3a/3b/3c/3d/3e/3f/3g/3h | Added confirmed deletion UI. | Focused tests, typecheck. |
| `afd301d` | 4a/4b | Mapped the destructive mobile action and return flow. | Diff check. |
| `edcc1e1` | 4c/4d | Covered Supabase deletion ownership and outcomes. | 5 storage tests, typecheck. |
