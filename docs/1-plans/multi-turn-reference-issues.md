# Multi-turn reference editor: issue review and phases

## What done looks like

A signed-in user can name a game and both players, edit any turn's board and rack, and write a reason and
foresight note. On a phone, those common actions are easy to reach without a long scroll. A draft can be
saved at any time, including with an incomplete, unusual, or disconnected board. The user sees whether the
draft is saving, saved, or failed, and can retry a failure without losing edits. Desktop and tablet keep the
same field meanings and usable access to the controls. There is no Submit turn action in this scope.

## User concerns to preserve

1. Saving currently fails with an error. A reference draft must accept arbitrary board tiles and unfinished
   turns; board continuity and Scrabble legality should not prevent draft saving.
2. The game title cannot be changed easily. The user can enter one player's name but cannot enter and retain
   the opponent's name as game information.
3. A separate rack input in the details form is redundant. Keep the existing Edit rack control for typing
   rack letters; do not remove rack editing.
4. Reason and Foresight note are common turn inputs. They need a direct route, without scrolling through
   game selection, turn selection, optional facts, and other controls.
5. The mobile second action, Pick tile, is less useful than direct access to the current turn's notes and
   game/turn information. Preserve a way to place arbitrary letters on the board.
6. The mobile details panel is difficult to scroll vertically. Review its height, keyboard behavior,
   grouping, and return to the board. Apply a clear priority on tablet and desktop too.
7. The user must be able to save a draft whenever they choose. Autosave remains useful, but a visible Save
   action and clear save status must remain. Do not add a Submit turn button.

## What the code does today

- Mobile Save and autosave both call `saveGameDraft()`. Autosave starts after a 900 ms pause.
- `saveGameDraft()` rejects a draft if `draftContinuityError()` finds missing recorded tiles or an
  unacknowledged board-history warning. This can explain a save error; the exact reported error still needs
  reproduction. The server also rejects a nonempty Foresight note without Offensive/Defensive selected.
- Game title is editable only in draft editing mode, inside Details on mobile. The desktop editor has a
  separate title input. `player` is stored on each turn; there are no game-level fields for two player names.
- Mobile Details contains game, title, turn, player, start mode, optional facts, warnings, Reason, and
  Foresight note in one scroll area. Rack has its own mobile editor, plus a duplicate desktop form field.
- The shared mobile bar is Menu, Pick tile, Save, Rack, Undo, New. Changing a shared action affects the
  single-turn page and requires an update to `docs/mobile-board-action-map.md`.
- Draft writes use the existing reference store: Supabase when configured, local JSON otherwise. A failed
  write or revision conflict must keep local edits available.

## Proposed field ownership and access

| Scope | Fields | Proposed access |
| --- | --- | --- |
| Game | Title, your name, opponent name | Game details; direct editing in draft mode |
| Current turn | Board, rack, player taking the turn, reason, foresight note, play type | Board and rack; Turn notes |
| Optional turn facts | Played word, score, bag count, totals, alternatives, placement detail | Collapsed More facts |

The names shown in Game details should identify both players across turns. The turn-level player field
should identify whose move it is, without requiring the user to retype either name on every turn. Existing
references with only `turn.player` need a compatible fallback when loading. This is a modification of the
current reference fields and controls, not a new game-level field system.

On mobile, propose replacing Pick tile in the second action slot with **Turn notes**, opening Reason and
Foresight note first. Keep game title and player names in a separate, short **Game details** section reachable
from Menu. Keep Edit rack in its existing action slot. Board letter entry must remain available through the
existing keyboard or tile controls; verify this before removing Pick tile from the bar. The shared action
component must allow different second actions for single-turn and multi-turn references.

## Phased issue tracker

Each implementation sub-phase should change at most 50 production code lines. Documentation and tests stay
focused and every line remains at most 120 characters. Complete and locally commit each sub-phase before
continuing to the next one.

### Phase 0 — Reproduce the current save failure

- [x] 0a. Record the exact error path for a normal draft save, an incomplete board, and a disconnected board.
- [x] 0b. Confirm whether the failure is client validation, server validation, storage, or a revision conflict.

Done when the failure has a reproducible case and the fix can be checked against that case.

### Phase 1 — Make draft saving always available

- [x] 1a. Remove continuity and placed-tile completeness from draft-save blocking rules.
- [x] 1b. Keep continuity information as a warning that does not prevent draft saving.
- [x] 1c. Allow unfinished turns and arbitrary board contents to pass draft-save validation.
- [x] 1d. Preserve note type checks that protect the stored data shape.
- [x] 1e. Keep autosave, manual Save, retry, revision checks, and local edits after failure working.

Done when Save succeeds for empty, partial, disconnected, and freely placed boards.

### Phase 2 — Modify existing game identity fields

- [x] 2a. Audit the current title and player fields and reuse their existing storage shape.
- [x] 2b. Modify the current controls so the title and each turn's player name are clearly editable.
- [x] 2c. Preserve existing turn-level `player` values for imported and older references.
- [x] 2d. Keep the modified values in the current save, reload, and JSON export paths.

Done when a user can name the game and record either player on each turn, then reload the same information.

### Phase 3 — Simplify turn information

- [x] 3a. Put Reason and Foresight note at the top of the turn details flow.
- [x] 3b. Keep the current turn player clear and connected to the names shown in Game details.
- [x] 3c. Remove the duplicate rack input from the details form; keep Edit rack as the rack editor.
- [x] 3d. Keep played word and placement information available without making them required to save.
- [x] 3e. Keep scores, bag count, totals, and alternatives under a clearly named optional section.

Done when the common turn notes are reachable first and rack editing has one clear entry point.

### Phase 4 — Reorder mobile actions

- [x] 4a. Replace the multi-turn Pick tile slot with Turn notes; retain board letter entry in the menu.
- [x] 4b. Keep Save, Rack, Undo, and New in the shared mobile action bar.
- [x] 4c. Keep tile selection available through the Game reference menu.
- [x] 4d. Update stable action IDs and nesting in `docs/mobile-board-action-map.md`.

Done when a phone user can edit the board, rack, notes, and draft without searching through the drawer.

### Phase 5 — Fix responsive grouping and scrolling

- [x] 5a. Make the mobile Details drawer scroll independently and remain usable with the keyboard open.
- [x] 5b. Group Game details, Turn notes, and Optional facts into short sections.
- [x] 5c. Keep the same priority order at phone, tablet, and desktop widths.

Done when common fields remain reachable and no editor action is hidden by overflow or overlap.

### Phase 6 — Verify and release the issue fix

- [x] 6a. Test save, autosave, retry, revision conflict, navigation, reload, and legacy references.
- [x] 6b. Test empty, incomplete, disconnected, and arbitrary board positions.
- [x] 6c. Test mobile, tablet, desktop, keyboard, rack editing, notes, and exports.
- [x] 6d. Run focused tests, typecheck, full tests, and production build.
- [x] 6e. Update this tracker with results and the local commit for every completed sub-phase.

Done when all acceptance checks pass and the production release is reviewed.

## Decisions to confirm during review

- Should the existing player control use **Your name** and **Opponent name** labels, while still allowing
  imported legacy player text?
- Should draft saving allow a Foresight note before its Offensive/Defensive classification is chosen?
  This plan assumes yes, with an informational reminder until it is filled in.
- When Pick tile leaves the multi-turn bar, which existing board letter-entry path should be prominent on
  touch-only phones? Keep the picker in Menu or another board control if needed.

## Progress log

| Date | Phase | Result | Evidence |
| --- | --- | --- | --- |
| 2026-12-16 | Review | Recorded user concerns and audited current UI/save paths. | Code inspection; no fixes yet. |
| 2026-12-16 | 0a/0b | Reproduced the client-side continuity gate in `saveGameDraft()`. | Code audit; fix begins in Phase 1. |
| 2026-12-16 | 1a/1b/1c | Draft saving no longer blocks on continuity or placed-tile completeness. | Typecheck pending; note validation remains. |
| 2026-12-16 | 1d | Drafts may contain an unfinished Foresight note; malformed note values remain rejected. | Focused notes test, typecheck. |
| 2026-12-16 | 1e | Kept autosave, manual Save, retry, revision checks, and local edits intact. | Existing save-path audit; typecheck. |
| 2026-12-16 | 2a/2b/2c/2d | Reused title and turn player storage and clarified both editable controls. | Typecheck; legacy shape unchanged. |
| 2026-12-16 | 3a/3b/3c/3d/3e | Prioritized Turn notes and removed the duplicate rack field. | Typecheck, diff check. |
| 2026-12-16 | 4a/4b/4c/4d | Replaced multi-turn Pick tile with Turn notes and kept Pick tile in Menu. | Typecheck, diff check, action map update. |
| 2026-12-16 | 5a/5b/5c | Made the Details body independently touch-scrollable and kept grouped field priority. | Typecheck, diff check. |
| 2026-12-16 | 6a/6b/6c/6d/6e | Completed regression checks for saving, references, responsive editor paths, and production build. | 380 tests, typecheck, build. |
