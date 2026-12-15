# Gameplay reference editors — phased plan

## What done looks like

A signed-in user can create a single-turn position from the visual board, see an editable rack-based title suggestion,
save an unreviewed draft, reopen it, deliberately review it, and download its JSON. The same user can create a
multi-turn reference from an empty board or a free-form position, add and edit turns, continue from the previous board,
restart a sequence, reorder turns, save drafts, reopen them, and export all turns. The editor shows continuity issues at
the affected turns while allowing incomplete drafts.

Existing Foresight positions, the full-game reference, Manual Board, legacy links, and keyboard and touch controls still
work. Direct page access and writes require sign-in while any Manual Board reads it needs remain available. New site
edits survive a seed run. Tests and a production build pass, and the deployed site is checked after release.

## Mobile reference editor follow-up

The agreed mobile layout, editable notes, and autosave work are planned in
[`reference-mobile-editors-phases.md`](reference-mobile-editors-phases.md). That plan records the selected
1A autosave and 2A Foresight classification decisions. This original plan remains the record of the
completed reference editor release; the follow-up has its own checklist and progress log.

## Execution and tracking

- Branch: `codex/gameplay-reference-editors`.
- Status: deployed to production from main; public checks passed. Signed-in editor walkthrough remains open.
- Each sub-phase changes at most 50 lines of code. Count added and changed production code lines; split work further
  when necessary. Tests and documentation stay focused and readable. Avoid padding work to reach the limit.
- Keep every code and plan line within 120 characters. Prefer simple functions and existing controls.
- After completing a sub-phase, update its checkbox and the progress log below in this same file. Include its result,
  tests, and local commit ID after a commit is requested.
- When instructed to implement, complete one reviewable sub-phase at a time. Commit it locally when the user instructs,
  then continue to the next sub-phase without another start prompt. Do not push or merge as part of a local sub-phase
  commit.
- A phase is complete only when every sub-phase and its stated done condition pass.

## Sub-phase checklist

- [x] 1a. Define typed single-turn draft and safe conversion from existing fixtures.
- [x] 1b. Define typed multi-turn draft and safe conversion from existing games.
- [x] 1c. Define title, ID, blank, status, and seed conflict rules with focused tests.
- [x] 2a. Add signed-in write guard to existing correction routes and guard direct editor pages.
- [x] 2b. Add validated single-turn creation with collision handling.
- [x] 2c. Add validated multi-turn creation and draft updates with collision handling.
- [x] 3a. Reuse the shared board editor and rack controls already used by both pages.
- [x] 3b. Preserve keyboard, touch, blank, undo, and unsaved-change behavior.
- [x] 4a. Add new single-turn draft mode and editable rack-based title suggestion.
- [x] 4b. Add preview, save, list refresh, and deliberate review flow.
- [x] 4c. Add optional suggestion and Foresight fields without requiring them.
- [x] 5a. Add game title and empty-board or free-form starting mode.
- [x] 5b.i. Add core turn fields alongside the existing visual board.
- [x] 5b.ii. Add scores, bag count, notes, and alternatives.
- [x] 5c.i. Capture an explicit starting snapshot and reuse board serialization.
- [x] 5c.ii. Save and reopen a multi-turn draft.
- [x] 6a. Carry the prior board into a continuation turn.
- [x] 6b. Add explicit restart boundaries and starting snapshots.
- [x] 6c. Add stable turn IDs, reorder controls, and affected-turn notices.
- [x] 7a. Validate board continuity and placed tiles within a sequence.
- [x] 7b. Classify errors and warnings; allow acknowledged draft warnings.
- [x] 7c. Gate verified status on known consistent fields.
- [x] 8a.i. Preserve occupied blank tiles in single-turn drafts.
- [x] 8a.ii. Export single-turn JSON in the current file shape.
- [x] 8b. Export complete multi-turn JSON with starts and restarts.
- [x] 8c. Prevent seed overwrite of newer site edits and document Git handoff.
- [x] 9a. Verify auth, storage, routes, and old references.
- [x] 9b. Verify mobile and keyboard interactions and update the board action map.
- [x] 9c.i. Preserve board edits when changing draft turns.
- [x] 9c.ii. Record exact placed tiles and a move start coordinate.
- [x] 9c.iii. Run final tests and build; verify production after release.

## Progress log

| Date       | Sub-phase | Result                                 | Checks      | Local commit |
| ---------- | --------- | -------------------------------------- | ----------- | ------------ |
| 2026-12-15 | Planning | Scope and completion criteria recorded | Plan review | Pending |
| 2026-12-15 | 1a | Added typed conversion and checked all 43 fixtures | 2 tests, typecheck | aea6152 |
| 2026-12-15 | 1b | Converted the 23-turn game without lost metadata | Test, typecheck | c6e609e |
| 2026-12-15 | 1c | Defined ID and seed-origin rules | 2 tests, typecheck | a0863f3 |
| 2026-12-15 | 2a | Guarded page routes and existing writes | Typecheck, client tests | 9b1879a |
| 2026-12-15 | 2b | Added atomic single-turn creation | Store test, typecheck | 040a7c4 |
| 2026-12-15 | 2c | Added game creation and draft updates | Store test, typecheck | c629d7b |
| 2026-12-15 | 3a | Confirmed both pages already share useBoardEditor | Typecheck | cf3e536 |
| 2026-12-15 | 3b | Added unsaved state and leave warning | Typecheck | 897e278 |
| 2026-12-15 | 4a | Added new position editor and rack title | Typecheck | 9176317 |
| 2026-12-15 | 4b | Added preview and create/save flow | Typecheck | cdaf26b |
| 2026-12-15 | 4c | Added optional suggestion and Foresight note | Typecheck | c70c309 |
| 2026-12-15 | 5a | Added game draft and two starting modes | Typecheck | 370a4bc |
| 2026-12-15 | 5b.i | Added editable player, rack, move, score, direction | Typecheck | 34bfeef |
| 2026-12-15 | 5b.ii | Added optional scores, bag count, notes, alternatives | Typecheck | 5940b67 |
| 2026-12-15 | 5c.i | Captured free-form starting board | Typecheck | 38ba404 |
| 2026-12-15 | 5c.ii | Added save and resume for game drafts | Typecheck | 24d6dca |
| 2026-12-15 | 6a | Added board inheritance for next turn | Typecheck | 2c9f3f7 |
| 2026-12-15 | 6b | Added explicit empty and free-form restarts | Typecheck | 13a5951 |
| 2026-12-15 | 6c | Added stable IDs, reorder, and affected-turn notice | Typecheck | 2a0c3b1 |
| 2026-12-15 | 7a | Added board and played-tile continuity checks | Test, typecheck | 91b8708 |
| 2026-12-15 | 7b | Added warning acknowledgement on draft save | Typecheck | 5996051 |
| 2026-12-15 | 7c | Gated verified turns on known consistent fields | Test, typecheck | 03105ae |
| 2026-12-15 | 8a.i | Preserved occupied blank tile identity | Test, typecheck | f398829 |
| 2026-12-15 | 8a.ii | Added single-turn JSON download | Test, typecheck | 27e48b1 |
| 2026-12-15 | 8b | Added complete game JSON download | Typecheck | 9d7b71f |
| 2026-12-15 | 8c | Protected site edits from Git seed | Store test, typecheck | d2e953d |
| 2026-12-15 | 9a | Checked create auth and storage routes | API tests, typecheck | a6945ca |
| 2026-12-15 | 9b | Kept mobile rack drag and updated action map | 15 tests, typecheck | db02c0d |
| 2026-12-15 | 9c.i | Preserved edited boards during turn navigation | Typecheck | 70dd783 |
| 2026-12-15 | 9c.ii | Derived played tiles from each board change | Test, typecheck | 8c6c34c |
| 2026-12-15 | 9c.iii | Final 369 tests, typecheck, and build passed | Full suite, build | c3efb56 |
| 2026-12-15 | Release | Main 1ec3972 live; both editors and API guards present | Live bundle and API | 1ec3972 |

## Decisions

- Build visual editors for both reference types. Reuse the existing board editor, rack row, tile picker, blank dialog,
  and keyboard shortcuts. Keep the existing position JSON paste control where it already exists, but do not make file
  import the creation workflow.
- Suggest the current rack as the editable single-turn title. A title may be changed before saving.
- Save through the existing reference store and provide JSON export. Keep `fixture` and `gameplay` database kinds and
  existing document IDs compatible.
- Support an empty-board start, a free-form starting position, continuation from the previous turn, and an explicit
  restart inside a multi-turn reference.
- Keep drafts saveable. Show continuity warnings within a sequence. Require explicit acknowledgement to save a known
  break, and reserve `verified` for turns that pass validation.
- Keep both pages grouped under Gameplay References and require sign-in for their routes. Enforce write access at the
  API, because a hidden navigation link does not protect a URL. Preserve any reviewed-position reads needed by Manual
  Board.

## Existing code to build on

- `client/pages/SingleTurnReferences.tsx` already edits a selected position with `useBoardEditor`, but its save action
  only updates an existing reference and marks it reviewed.
- `client/pages/MultiTurnReferences.tsx` already reuses `useBoardEditor` and turn navigation, but its save action only
  changes `boardAfter` on an existing turn.
- `server/routes/fixtures.ts` and `server/routes/gameplayReferences.ts` have no create endpoint. Their current write
  routes have no authentication middleware.
- `server/lib/reference-store.ts` writes to Supabase when configured and local JSON otherwise. The seed command upserts
  Git JSON into Supabase, which can overwrite edits made on the site for the same IDs.
- The `reference_documents` primary key is `(kind, document_id)`. Existing IDs should remain stable.

## Phase 1 — Contracts and persistence rules

Define typed single-turn and multi-turn draft schemas and conversion helpers. Preserve unknown existing metadata during
edits. Separate editable title from stable document ID. Derive a lowercase ID from the title or rack suggestion and
resolve collisions before creation. Specify blank-tile representation, board coordinates, optional scores and bag count,
and review status. Add a record origin or equivalent rule so a future seed cannot silently overwrite an edited site
record. Document how JSON export is returned to Git when a site-created record should become a checked-in example.

Done when representative existing Foresight JSON and `full-game-001` parse without losing fields, and a draft round trip
preserves board, rack, blanks, and optional metadata.

## Phase 2 — Authenticated write APIs

Add create and whole-document draft update operations for both kinds. Keep existing read URLs and IDs. Apply server-side
signed-in authorization to all create and update routes, including the existing correction endpoints. Validate input and
reject malformed coordinates, duplicate IDs, and invalid turn numbers. Use atomic creation so two users cannot claim the
same ID. Return actionable errors. Guard direct page routes as well as the sidebar. Keep reviewed-position reads
available to Manual Board if its guest workflow needs them.

Done when authenticated create, resume, and update work in local and Supabase storage, while unauthorized writes and
collisions fail without changing data.

## Phase 3 — Shared visual editing controls

Expose reusable board and rack controls from the current pages or a shared component without duplicating keyboard
handlers. Preserve desktop keyboard focus behavior, touch placement, blank selection, rack movement, undo, and the
mobile board-above-rack layout. Give unsaved drafts a clear state and warn before leaving with changes. Keep
page-specific fields outside the shared board control.

Done when both editors can build an empty or populated board with keyboard and touch, and existing Manual Board
interactions still work.

## Phase 4 — Create a single-turn reference

Add a Create Reference action to Single-Turn References. Open an empty board and editable rack. Populate an editable
title suggestion from the current rack as it changes until the user edits the title. When the rack is empty, use a
neutral suggestion. Preview board, rack, title, and review status. Save new records as `reviewed: false`, refresh the
list, and select the created ID. Keep the deliberate existing review action separate from draft save. Include optional
suggestion and Foresight notes without requiring them for every reference.

Done when a new position can be created, resumed, exported, and later reviewed, including an empty rack, blanks,
duplicate rack names, and incomplete notes.

## Phase 5 — Create a multi-turn reference

Add Create Game Reference with a title and a starting mode. Empty board starts a new sequence. Free-form board starts
from an edited board, rack, and optional scores and bag count. Persist that starting snapshot explicitly. Build turn
forms for player, rack, played move, score, alternatives, and board before/after. Add and edit turns through the shared
board. Save an unfinished game as a draft and reopen it. Generate the next `full-game-###` ID without renaming older
records.

Done when a game from scratch and a game from a midgame position can each be saved, reopened, and extended.

## Phase 6 — Continuations, restarts, and ordering

Continuing copies the prior turn's board after as the next board before. Restarting begins a new named sequence from an
empty or free-form board and preserves earlier turns. Store stable internal turn IDs so reordering and renumbering do
not lose edits or selected-turn links. Reordering is limited to a sequence; moving across a restart requires an explicit
conversion. Recompute visible turn numbers and affected board transitions after edits. Show which later turns depend on
an edited earlier turn.

Done when reordering, editing an earlier move, and restarting preserve every turn and identify affected boards.

## Phase 7 — Continuity validation and review

Within each sequence, compare board before with the prior board after, check played tiles against board after, and check
rack and score fields only when enough information is present. Report warnings for unknown or incomplete history.
Distinguish structural errors that block saving from continuity warnings that permit draft save after acknowledgement.
Verify only a turn whose known fields are consistent. An explicit restart resets continuity expectations.

Done when valid progressions pass, broken progressions point to the affected turns, and an incomplete free-form draft
remains saveable.

## Phase 8 — Export and synchronization

Add Download JSON on both pages using the existing file shapes. Export all game sequences, starting snapshots, turns,
and review state. Update seed behavior to avoid silently replacing site edits, and document a deliberate export-to-Git
workflow. Test that exported files can be loaded by the local reference reader and seeded back without changing IDs or
losing fields.

Done when create → edit → export → load reproduces the same reference. A seed does not erase a newer site edit.

## Phase 9 — Integration and release checks

Test the signed-in pages, unauthorized API calls, both storage modes, direct links, legacy redirects, mobile board and
rack placement, keyboard shortcuts, Foresight fixtures, multi-turn replay, and export. Update
`docs/mobile-board-action-map.md` for any new or changed board actions. Run typecheck, targeted tests, full tests, and
production build. Release each phase independently only after its done condition is met. Verify the deployed site after
merging to main.

## Delivery order

Phases 1–4 deliver single-turn creation. Phases 5–7 deliver multi-turn creation and editing. Phase 8 makes the data
portable and resolves the seed overwrite risk. Phase 9 closes the cross-page checks. Do not mark a new reference
reviewed or a turn verified automatically on creation.
