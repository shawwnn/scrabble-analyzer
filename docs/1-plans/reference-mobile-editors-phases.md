# Mobile reference editors — phased implementation plan

## What done looks like

A signed-in user can create or edit a single-turn position or a multi-turn game on a phone without horizontal
overflow. The board is first, the rack is directly below it, and a sticky five-slot action bar stays reachable:
Menu, Pick tile, a wide Save, Rack, and New. Both pages use the same mobile controls. Single-turn has no turn
navigation; multi-turn has previous and next turn controls outside the bar. Less frequent actions are in Menu.

Changes to a draft save automatically after a short pause. Save sends changes immediately. The page shows
Unsaved, Saving, Saved, or Retry, and a failed save keeps the edits. The user can leave a normal Reason and a
separate Foresight note. A nonempty Foresight note requires Offensive or Defensive. On a multi-turn game, both
notes and the classification belong to the selected turn. These fields record gameplay; they do not start
analysis or live Foresight. Existing references, exports, keyboard controls, and review flows still work.

## Decisions already made

- **1A:** Autosave drafts after a short pause; show save status and Retry. Keep a large Save button for an
  immediate save.
- **2A:** Offensive/Defensive is required only when the Foresight note is nonempty. An empty Foresight note
  has no required classification. Clear its classification when the note is removed.
- Keep Reason distinct from Foresight note. Preserve existing `played.placementNote` as placement detail;
  do not silently reinterpret it as Reason. Preserve legacy `foresight_note` values when editing.
- Use the existing Supabase `reference_documents` storage (`fixture` and `gameplay` kinds). Local JSON remains
  the development fallback and Git seed input. No second database is needed.
- Continue to require sign-in for these pages and writes. Do not auto-review a single-turn draft or auto-verify
  a multi-turn draft during autosave.
- Keep this work on `codex/reference-mobile-editors`. Complete documentation and review before changing UI.

## Mobile layout and action map

```text
Single-turn or selected multi-turn position
┌───────────────────────────────┐
│ Board                         │
├───────────────────────────────┤
│ Rack                          │
├───────────────────────────────┤
│ Multi-turn only: Prev · Next  │
├───────────────────────────────┤
│ Menu │ Pick │  Save  │ Rack │ New │  sticky
└───────────────────────────────┘
```

The actual bar must fit a narrow phone viewport and the on-screen keyboard. Reuse
`MobileBoardActionBar`, `useBoardEditor`, `ScrabbleBoard`, `RackTileRow`, tile and blank pickers, and existing
drawers where practical. The Menu contains reference/game selection, filters, title and turn metadata,
Reason, Foresight note and play type, JSON actions, keyboard settings, and page-specific actions. Multi-turn
also has Add turn, Restart, Reorder, continuity details, and export. The Rack action opens rack editing;
Pick opens tile selection. New starts a reference on single-turn and a game on multi-turn. Save always
saves the visible draft immediately; the separately named review/verify action stays in Menu with its
existing confirmation or validation. Desktop editing remains accessible.

The board and rack must remain visible together in the page flow. Menus and forms can open as drawers;
closing them returns to the same position and selected turn. Warn before New, navigation, or restart only
when unsaved edits cannot yet be persisted. Update `docs/mobile-board-action-map.md` in the same change as
each action change, including stable IDs, icon, state, nested flow, and return path.

## Data and save rules

- Single-turn: add editable `reason`, keep `foresight_note`, and add a play type with values `offensive` or
  `defensive`. Keep the existing suggested move fields. Existing records without new fields remain valid.
- Multi-turn: add `reason`, `foresight_note`, and play type to each turn. Keep `played.placementNote` for
  where the move was placed. Export and reload all new fields without dropping unknown legacy metadata.
- Create a persistent draft at the first eligible save, including an autosave, then update its stable ID.
  Do not create a draft just by opening New. Handle name/ID collisions without losing the typed position.
- A single-turn draft update must be distinct from the current route that marks a correction reviewed.
  Editing a reviewed reference must have an explicit draft/review transition; autosave must not silently
  change its review status. Keep the deliberate review action separate from Save.
- Serialize saves per document and track the latest edited snapshot. An older response must not mark newer
  changes Saved. Add a server revision or equivalent compare-and-save guard before enabling autosave across
  multiple tabs; show a conflict and preserve local edits when another tab changed the document.
- Do not autosave invalid Foresight classification or structurally invalid records. Show the specific
  validation problem, keep editing available, and retry when valid. Multi-turn continuity warnings remain
  saveable only under their existing acknowledgement rule. Unload warnings remain while changes are not saved.
- Retain the current site-edit origin rule so a later `pnpm db:seed-references` does not overwrite drafts.

## Implementation limits and tracking

- Each implementation sub-phase changes at most 50 added or changed production code lines. Split a step
  further if needed. Keep every new code and plan line within 120 characters and prefer readable code.
- Update this checklist and the progress log after every completed sub-phase. Commit each sub-phase locally,
  then continue automatically when implementation is authorized. Do not push, merge, or deploy under this plan
  unless separately requested.
- Test the behavior affected by each step. Run typecheck, focused tests, full suite, and build before calling
  the follow-up complete. Verify narrow phone and desktop layout, keyboard and touch input, storage errors,
  existing records, and exports.

## Sub-phase checklist

### Phase 1 — Data contract and compatibility

- [x] 1a. Define shared Reason, Foresight note, and play type fields with legacy-safe readers.
- [x] 1b. Validate the conditional play type and round-trip new fields through single-turn export.
- [x] 1c. Round-trip per-turn fields through multi-turn export and restart/reorder operations.

Done when old JSON still loads and new notes survive create, edit, export, and reload.

### Phase 2 — Safe draft persistence

- [x] 2a. Add single-turn draft update without reviewing; retain the existing explicit review action.
- [x] 2b. Validate notes and classification on both create and draft update APIs.
- [x] 2c.i. Add an atomic revision-aware write to the reference store.
- [x] 2c.ii. Use revision-aware writes in both draft APIs and return conflicts.
- [x] 2d. Cover stale saves, missing records, collision, auth, and local/Supabase behavior with focused tests.
- [x] 2e. Advance revisions on explicit review and verification so drafts cannot overwrite them.

Done when a stale or rejected write cannot erase a newer draft and review status never changes implicitly.

### Phase 3 — Shared mobile editor shell

- [x] 3a. Extract the shared board-then-rack layout and fix narrow-screen sizing on both pages.
- [x] 3b.i. Create a shared five-slot reference action bar with Menu, Pick, Save, Rack, and New.
- [x] 3b.ii.a.i. Connect the shared bar to single-turn without implicit review.
- [x] 3b.ii.a.ii. Fix the shared bar to the compact viewport.
- [x] 3b.ii.b. Connect the shared bar to multi-turn.
- [x] 3c.i. Add a shared quick editor drawer for Pick, Rack, and Details.
- [x] 3c.ii.a. Add a shared Reason/Foresight note form with conditional play type.
- [x] 3c.ii.b. Connect the shared form to both page detail drawers.
- [x] 3c.iii. Keep the shared notes form available in desktop editors.
- [x] 3d. Keep multi-turn Prev/Next outside the bar; remove any single-turn turn-navigation affordance.

Done when both pages share the same mobile controls, have no horizontal overflow, and retain desktop access.

### Phase 4 — Single-turn editing

- [x] 4a.i. Edit and save Reason, Foresight note, and play type on new and draft single-turn records.
- [x] 4a.ii. Preserve those fields through explicit review of an existing reference.
- [x] 4a.iii. Let a reviewed reference be explicitly reopened as a draft.
- [x] 4b. Wire immediate Save to draft persistence, distinct from Save and mark reviewed.
- [x] 4c.i. Make the single-turn details drawer usable for selecting and naming references.
- [x] 4c.ii. Move remaining secondary controls into Menu and finish the action map.

Done when a single-turn draft can be created, reopened, edited, saved, and deliberately reviewed on mobile.

### Phase 5 — Multi-turn editing

- [x] 5a. Add per-turn Reason, Foresight note, and play type to the selected turn editor.
- [x] 5b. Wire Save and navigation so pending edits stay with the correct turn.
- [x] 5c.i. Move Add turn, Restart, Reorder, editing, and export into the mobile Menu.
- [x] 5c.ii. Surface continuity and remaining turn controls in the mobile editor.
- [x] 5c.iii.a. Place core turn fields in the mobile Details drawer.
- [x] 5c.iii.b. Place scores, placement detail, and alternatives in the drawer.
- [x] 5c.iii.c. Hide duplicate mobile forms once their fields are available in the drawer.
- [x] 5d. Update the mobile board action map for multi-turn states and return paths.

Done when notes and turn edits survive navigation, reorder, restart, save, export, and reload.

### Phase 6 — Autosave and status

- [x] 6a.i. Add a shared debounced draft autosave hook with serialized requests.
- [x] 6a.ii. Let immediate Save and scheduled Save share the serialized request path.
- [x] 6b.i. Connect single-turn draft changes and the Save button to the shared scheduler.
- [x] 6b.ii. Protect new draft creation and edits made during an in-flight save.
- [x] 6b.iii. Route desktop Save through the same serialized autosave path.
- [x] 6c.i. Track game and turn metadata edits independently of board/rack edits.
- [x] 6c.ii. Connect game draft autosave, creation, Save, and Retry.
- [x] 6c.iii. Use revision to identify a persisted game and resume autosave after warning acknowledgement.
- [x] 6d.i. Show validation and conflict responses while retaining local edits.
- [x] 6d.ii. Handle offline/error, navigation, and unload recovery.

Done when either page saves after a short pause, Save acts immediately, and failures remain recoverable.

### Phase 7 — Integration and release readiness

- [x] 7a.i. Fix a selector that hid the board during the phone preview.
- [x] 7a.i.a. Move the single-turn side panel fields into mobile Details.
- [x] 7a.ii. Check phone widths, drawers, board zoom, blank, and shared input paths.
- [x] 7b.i. Check local stale-write protection and existing reference files.
- [x] 7b.ii. Check auth, seed protection, JSON exports, and mocked Supabase write behavior.
- [x] 7b.iii.a. Separate game list and detail load failures and ignore stale responses.
- [x] 7b.iii.b. Add a visible retry path for failed game loads.
- [x] 7c. Run typecheck, focused and full tests, build; record results and final local commit.

Done when the new mobile workflow and existing reference behavior both pass their checks.

## Progress log

| Date | Sub-phase | Result | Checks | Local commit |
| --- | --- | --- | --- | --- |
| 2026-12-15 | Planning | Recorded 1A/2A decisions and phased follow-up | Code and plan audit | Planning commit |

| 2026-12-15 | 1a | Added shared note reader and validation contract | Typecheck | Local commit |
| 2026-12-15 | 1b | Typed single-turn notes and checked conditional label | Focused test, typecheck | Local commit |
| 2026-12-15 | 1c | Shared per-turn note names survive object spreads and export | Typecheck | Local commit |
| 2026-12-15 | 2a | Added separate unreviewed single-turn draft route | Typecheck | Local commit |
| 2026-12-15 | 2b | Validated notes on create and draft writes | Typecheck, focused test | Local commit |
| 2026-12-15 | 2c.i | Added revision-guarded store write | Typecheck | Local commit |
| 2026-12-15 | 2c.ii | Guarded both draft APIs and returned revisions | Typecheck | Local commit |
| 2026-12-15 | 2d | Covered auth, collisions, stale saves, and note validation | API tests, typecheck | Local commit |
| 2026-12-15 | 3a | Shared board stack sizing and mobile board/rack order | Typecheck | Local commit |
| 2026-12-15 | 3b.i | Added reusable five-slot action wrapper | Typecheck | Local commit |
| 2026-12-15 | 3c.i | Added shared mobile Pick/Rack/Details drawer | Typecheck | Local commit |
| 2026-12-15 | 3b.ii.a.i | Connected single-turn bar and unreviewed Save | Typecheck | Local commit |
| 2026-12-15 | 3b.ii.a.ii | Fixed the shared bar above the phone safe area | Typecheck | Local commit |
| 2026-12-15 | 3b.ii.b | Connected multi-turn bar and quick editor | Typecheck | Local commit |
| 2026-12-15 | 3c.ii.a | Added shared reference notes form | Typecheck | Local commit |
| 2026-12-15 | 4a.i | Connected single-turn notes to draft state, save, and export | Typecheck | Local commit |
| 2026-12-15 | 5a | Connected per-turn notes to the shared mobile drawer | Typecheck | Local commit |
| 2026-12-15 | 4a.ii | Kept notes through explicit single-turn review | Typecheck | Local commit |
| 2026-12-15 | 4b | Checked note label before immediate draft Save | Typecheck | Local commit |
| 2026-12-15 | 3d | Kept multi-turn pager outside the bar and board first | Typecheck | Local commit |
| 2026-12-15 | 4c.i | Added reference selection and naming to mobile details | Typecheck | Local commit |
| 2026-12-15 | 5c.i | Completed game draft action group and selection | Typecheck | Local commit |
| 2026-12-15 | 5c.ii | Added turn selection, continuity, and start board controls | Typecheck | Local commit |
| 2026-12-15 | 4c.ii | Moved single-turn filter, keyboard, and JSON paste into Details | Typecheck | Local commit |
| 2026-12-15 | 3c.ii.b/5d | Shared notes, hotkeys, and turn return path | Typecheck | Local commit |
| 2026-12-15 | 6a.i | Added shared debounced autosave scheduler | Typecheck | Local commit |
| 2026-12-15 | 6a.ii | Shared serialized flush for immediate and scheduled saves | Typecheck | Local commit |
| 2026-12-15 | 6b.i | Connected single-turn autosave and immediate Save | Typecheck | Local commit |
| 2026-12-15 | 6b.ii | Kept local edits when automatic creation completes | Typecheck | Local commit |
| 2026-12-15 | 6c.i | Tracked game title and turn metadata edits | Typecheck | Local commit |
| 2026-12-15 | 6c.ii | Connected game draft autosave and preserved newer edits | Typecheck | Local commit |
| 2026-12-15 | 5b | Kept editing active and current turn stable during autosave | Typecheck | Local commit |
| 2026-12-15 | 6d.i | Surfaced note errors and stale-save conflicts | Typecheck | Local commit |
| 2026-12-15 | 6d.ii | Kept edits on network failure and guarded navigation | Typecheck | Local commit |
| 2026-12-15 | 3c.iii | Reused notes form in desktop editors | Typecheck | Local commit |
| 2026-12-15 | 4a.iii | Added explicit reviewed-to-draft transition | API test, typecheck | Local commit |
| 2026-12-15 | 2e | Guarded explicit review and verification with revisions | API test, typecheck | Local commit |
| 2026-12-15 | 7b.i | Covered local stale-write protection | Focused test | Local commit |
| 2026-12-15 | 7a.i | Corrected board tool selector after phone preview | Browser inspection | Local commit |
| 2026-12-15 | 7a.i.a | Removed mobile side panel after exposing its fields | Browser inspection | Local commit |
| 2026-12-15 | 5c.iii.a | Added move metadata to mobile game Details | Typecheck | Local commit |
| 2026-12-15 | 6b.iii | Prevented duplicate desktop and automatic POST saves | Typecheck | Local commit |
| 2026-12-15 | 6c.iii | Fixed repeated game saves and warning acknowledgement | API tests, typecheck | Local commit |
| 2026-12-15 | 5c.iii.b | Added remaining turn fields to mobile Details | Typecheck | Local commit |
| 2026-12-15 | 5c.iii.c | Removed duplicate mobile forms and correction controls | Typecheck | Local commit |
| 2026-12-16 | 7b.iii.a | Separated list/detail errors and ignored stale reads | Typecheck | Local commit |
| 2026-12-16 | 7b.iii.b | Added loading Retry in page and action drawer | Typecheck | Local commit |
| 2026-12-16 | 7a.ii/7b.ii | Phone, retry, auth, seed/export, Supabase CAS | Browser, tests | Local commit |
| 2026-12-16 | 7c | Full regression and production build passed | 379 tests, typecheck, build | Local commit |

The phone preview covered 320px and 390px widths, drawers, blank selection and placement, and zoom access.
Physical touch drag and the OS keyboard remain device-only checks; the editor reuses the existing board input paths.
Supabase writes were checked with a mock of the conditional query, not a live production write.

The full suite passed 379 tests across 74 files. Typecheck and client/server builds passed. The build reported
an existing large-chunk advisory and outdated browser data; neither blocked the build. The branch remains local.
