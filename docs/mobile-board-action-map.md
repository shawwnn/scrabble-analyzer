# Mobile Board Action Map

Status: active UI source of truth  
Last updated: 2026-12-21
Scope: mobile and tablet board interactions for Manual Board and Ongoing Game, plus the related board pages.

## Historical practice

On a past turn or selected completed-game turn, Practice this turn (`practice-history`, text button) opens
an isolated board and rack. It is available when the preceding board can be reconstructed. Missing racks require
entry before Hint and Check become available. The practice board uses the compact Hint bulb and hold
gesture, with separate desktop Hint and Check buttons. Loading and dictionary warnings follow the
existing Hint flow. Reset clears the attempt. Reveal original opens the saved result, and Return to
history exits practice. No practice action submits a turn or changes saved game history.
The entry appears below the replay banner, including on read-only views with a usable snapshot.
Completed games include the selected final turn. The saved result remains unchanged.

## Why this document exists

The application has many board actions, and several actions open secondary sheets, dialogs, or confirmation flows. This document records:

- which actions exist;
- which action is primary on each board page;
- how actions are grouped and nested;
- which icon represents each action;
- which actions open a sheet, dialog, picker, or confirmation;
- where the user returns after completing or cancelling an action;
- what must be updated when an action is added, edited, or removed.

This is a design and implementation map, not a replacement for automated tests. The map should be updated in the same change as the UI code so the action hierarchy and the interface do not drift apart.

## Dictionary warnings on both boards

If the existing board triggers Analyze’s dictionary warning, Hint and Check offer the same decision.
Go back keeps the draft and progress. Show hint anyway or Check anyway retries that action for this
position only. Full results stay closed until Analyze. Other request failures never offer an override.

## Responsive rules

| Page             | Mobile action bar                                                        | Desktop behavior                                     | Rack position                                    |
| ---------------- | ------------------------------------------------------------------------ | ---------------------------------------------------- | ------------------------------------------------ |
| Manual Board     | Shown below `lg` (`< 1024px`); all mobile modals use the Drawer standard | Sidebar controls; results open in a wide right sheet | Below board on mobile/tablet; sidebar on desktop |
| Ongoing Game     | Shown below `xl` (`< 1280px`)                                            | Existing desktop turn-actions panel remains          | Below board in the board flow                    |
| Multi-Turn References | Existing responsive controls                                             | No shared action bar yet                             | Below board                                      |
| Analysis Results | Existing responsive controls                                             | No shared action bar yet                             | Below board                                      |
| Single-Turn References | Existing responsive controls                                             | No shared action bar yet                             | Below board when a fixture is loaded             |

Touch tablets from 768px to 1279px use the Manual Board compact action bar and drawers, including at 1024px and above. The board and rack remain together. Game dialogs use the compact drawer on touch tablets. Existing action IDs, nesting, and confirmation paths remain unchanged.

Tablet Single-Turn and Multi-Turn References reuse the compact action bar and standard drawers. Pick tile, Rack, Save, Undo, New, and the reference menu retain their existing IDs, states, and confirmation paths. Recorded alternatives can be expanded beside or below the board.

At 1280 px and above, both active Game turns use separate Hint (`hint`, Lightbulb) and Check
(`check`, CircleCheck) beside the last move. Both support keyboard activation and require playable
tiles. On the opponent turn use only observed tiles. While analysis runs, actions pause with a spinner.
Feedback replaces the last move and preview for five seconds. Dismiss recap to return focus to Hint.
Historical, completed and read-only games omit both actions. Hold to Check applies only below 1280 px.

The Ongoing Game mobile action bar is a single persistent row. On both turns,
the primary action is the largest rectangular button and visibly says exactly
**Submit** when a play can be recorded, with no icon in that state.
On your live turn the row contains Menu, Hint, Analyze or Results, the primary action, Foresight, and Tile Bag.
Hint (`hint`, Lightbulb) follows the Manual tap, hold, feedback and recap behavior.
It follows Analyze eligibility, spins while loading and is hidden on read-only, historical or completed turns.
On the live opponent turn Hint uses only entered matched tiles, including pending placements.
Hint and Analyze stay disabled until letters are available. Type tiles occupies the primary slot
until then. With letters, Submit replaces it and normal validation applies.
While the user's rack needs tiles, the green
primary action remains `Add N tiles` (`Keyboard`); Tile Bag remains available
for checking the live inventory.
`Analyze` and `Results` use text with the blue treatment. Submit and Draw N
use text. Foresight uses the Telescope immediately before Tile Bag on both compact turns.

`Shuffle` and the user's contextual `Type tiles`/`Tile swap` action live under
the `Rack actions` group inside the hamburger menu. Labels truncate within
their flex slots so the row does not overflow on narrow screens.

In tight rows, the primary action uses text without an icon. Foresight shows a spinner while busy.

Guest scope rules:

- Practice Game IDs keep the existing action groups. Rack selection, play,
  pass, exchange, resign, and delete update only browser Practice state.
- Real public games keep review, history, and analysis surfaces but are
  read-only. Board placement, rack editing, turn submission, pass, exchange,
  resign, pin, and delete controls are disabled or hidden; return paths remain
  the same as the normal game page.

The Board actions menu always provides `Return to board`. Nested drawers,
sheets, and dialogs close back to the board context.

The fixed bar uses visible text labels for primary actions and accessible
labels/titles for icon-only actions.

### Drawer standard

The Manual Board mobile drawer standard is the content-sized white bottom panel
shown in Photo 1. It has rounded top corners, a short centered gray handle, and
the board remains visible behind the dimmed backdrop. The handle can be tapped
or swiped down to return to the board. Every Manual Board mobile drawer,
including Board actions, results, Add/Edit rack, Pick a tile, Keyboard controls,
Load JSON, and Load reviewed fixture, uses this treatment. Desktop results keep
their existing right-side sheet.

## Icon language

Icons are rendered as SVGs through `lucide-react`. The icon should communicate the action without replacing the text label.

| Icon                 | Meaning                               |
| -------------------- | ------------------------------------- |
| `Menu`               | Open grouped board actions            |
| `Sparkles`           | Analyze or request a recommendation   |
| `Telescope`          | Look ahead with Foresight             |
| `Hand`               | Pick or place a tile, or pass a turn  |
| `RotateCcw`          | Undo or clear                         |
| `Shuffle`            | Reorder the current rack              |
| `ArrowLeftRight`     | Exchange tiles                        |
| `PackageOpen`        | Open the tile bag or pick tiles       |
| `FolderOpen`         | Load a fixture or saved position      |
| `Clipboard`          | Paste or load JSON                    |
| `Keyboard`           | Keyboard and hotkey controls          |
| `RefreshCw`          | Pull down to refresh the Manual Board |
| `ZoomIn` / `ZoomOut` | Enter or leave fixed board focus zoom |
| `Palette`            | Letter palette                        |
| `Clock3`             | Saved turns or history                |
| `BookOpen`           | Review a previous or next turn        |
| `Eye`                | Return to the current/latest board    |
| `Trash2`             | Resign or delete                      |
| `ArrowLeft`          | Return from a nested action group     |
| `ChevronRight`       | Enter a nested action group           |

## Manual Board

On mobile and tablet, Manual Board uses a sticky single-row action bar below
the rack. The row contains Menu, Load JSON, Hint, Add Rack or Analyze or Results, Foresight, and Tile Bag.
**Hint** (`hint`, Lightbulb) uses the full underlying rack and the same analysis as Analyze.
It is disabled without a usable rack or when rack and tentative tiles exceed seven.
A same-tab reload retains the unlocked count for the same guest or account when the same position
is restored. Hint does not save the board or rack for you.
Clearing the board resets clue progress. Hint spins while loading. Tap to show the next clue for five seconds
in place of the status and arrows. Swipe to read long text. The current preview or label returns automatically.
An exclusive dictionary badge appears only when all remaining matching results have the same label.
Clues can identify a bonus type, total words formed or which end of a word to extend.
Each tap covers a different detail. Board and scoring clues leave room for word and rack clues.
The last clue may name a played rack tile and its letter bonus. Skip blanks, single-tile plays and short words.
After the final clue, tap again for the full recap. Dismiss or choose Return to board to refocus Hint.
Hold for two seconds to Check even before the first clue. Releasing a hold early cancels silently.
A ring fills around the bulb during the hold on both compact boards. Reduced motion shows a static ring.
Releasing, sliding away, losing focus or completing Check clears the ring. The spinner indicates analysis only.
Check verifies the tentative move before submission. It shows the main word, points and target result,
for example **REJOINS · 94 pts · Top 3 ✓**. Top 3 includes ties at the third score. Below target,
show the exact shortfall. Check never submits, advances a clue, opens results or edits the draft.
**Pick tile** stays inside Menu → Build this position. **Edit rack** stays beside
the current seven-tile rack and is not duplicated in the primary action row.
Tile Bag opens the read-only unseen/seen inventory while keeping the board and
rack visible behind the drawer.

Foresight uses an inline panel on desktop. The compact Manual Board and
Ongoing Game action buttons open results in a drawer. The mode selector keeps
Offensive and Defensive results separate. Offensive starts with up to five
Analyze placements, selected placement first, using only tiles kept after each play.
The quick result never assumes that a predicted draw is already on the rack.
Inside Offensive results, `foresight-draws` is a text button for the first listed
placement, the staged move when present. Check one-tile plays and two-tile
bingos without starting a board-wide scan. While loading it reads “Checking draws…”.
It is hidden for read-only previews or missing placements and disabled after
success or during a request. Retry on failure. Filter by next word or show more
rows inside the disclosure. Collapse to return to quick results. Draw evidence
is informational and never places future tiles. Wider search also pins one-tile
bingos for that placement while its separate list of leaders changes.
Inside Offensive results, the text button `foresight-expand` checks all legal
placements with at most one newly drawn tile. It is unavailable in read-only
views and disabled during a search or after it completes, including an empty result. Expand the wider results
to preview a current move and return to the board. Quick results remain visible
during loading or failure. Retry after errors. Closing preserves matching results.
Manual Board requires Analyze for the current board and rack. Game reuses
matching Analyze results or requests them before checking moves. User-turn
Defense requires a staged placement. A board/rack edit invalidates stale results.
Switching modes in an open panel starts an eligible check independently.
A missing selection blocks the Defensive calculation and shows guidance.
The drawer can still reopen so the player can switch back to Offensive.
Each mode reuses matching results and shows LoaderCircle while busy. The
120 s timeout or a failure affects only that mode. Close to return to the board.
Manual Board has no read-only state.

On phones below 768 px wide, the bar sits at the bottom of the shared page
inset when the board and rack fit onscreen. It stays sticky when the page
scrolls and accounts for the bottom safe area. The rack stays directly below
the board as viewport height changes.

### Tile interaction hierarchy (proposed; on hold)

This hierarchy is documented for future consideration. Implementation remains
deferred while other features are prioritized.

Direct manipulation is the primary tile interaction on mobile, tablet, and
desktop for editable tiles only. Press and hold a current rack tile or a tile
placed by the current editable move, move past the drag threshold, and release
it on an available destination. Tiles inherited from previous moves, saved
board state, analysis input, or a read-only preview never become drag sources.
The floating preview is 10% larger than the source tile only while it is
actively following the finger, mouse, or pen. Valid releases commit; invalid
releases or cancellations return the tile without changing state.

Do not show green/red board or rack target highlighting. Target availability is
validated internally and communicated by commit versus return behavior.

Tap placement is the secondary interaction: tap a rack tile, then tap an empty
board square, or use the existing selected-letter flow. A tap that does not
cross the drag threshold must never be interpreted as a drag. Empty cells and
fixed previous-move tiles never create a drag candidate.

On Manual Board, a gesture that starts on an editable tile owns the entire
gesture. In particular, dragging a new rack tile to the board must suppress
the upper-half pull-to-refresh gesture, even when the pointer crosses that
refresh zone. Pull-to-refresh remains available from non-tile surfaces at the
top of the page. Drawers, sheets, inputs, navigation, and their handles keep
their own gestures.

### Manual Board layout

```text
Manual board title
↓
Board
↓
Seven rack slots (Current rack or Remaining rack)
↓
Edit rack (beside current rack)
↓
Status, placement preview or training feedback
↓
Menu / Load JSON / Hint / Add Rack, Analyze, or Results / Foresight / Tile Bag
```

The compact placement strip stays directly above the sticky buttons. Desktop keeps it above the board.
Selecting a word or an expanded placement closes results and moves
focus to the strip. Previous and Next cycle within the selected word and
dictionary, wrap in both directions, and use the loaded placements. Each step
updates the highlighted tiles, score, count, and remaining rack together.
A single match shows **Only placement**. A failed lookup keeps the current
preview and exposes **Retry** in the strip.

The preview is read-only on the board and rack. **Clear preview** restores the
source position and keeps results. **Results** reopens the cached results
with the same filters and expanded row. Changes to the original position,
including fixture or JSON replacement, invalidate cached analysis. Rack order
alone does not. Desktop uses its existing sidebar and wide results sheet.

### Manual Board actions

At 1024 px and above, Hint (`hint`, Lightbulb) and Check (`check`, CircleCheck) sit by the board status.
They sit below the strip until 1280 px to leave room for placement arrows.
Use click, Enter or Space. Holding Hint has no Check gesture. Both need a usable rack and pause during
analysis with a spinner. Check works before any clue. Feedback replaces the strip for five seconds.
The shared recap returns focus to Hint on dismissal. Changing layout preserves progress.

Manual Check uses the placement currently displayed, including the selected Analyze preview and its
cycled alternatives. Clearing a preview returns Check to the rack draft. A stale Foresight preview
disables training until cleared. The original rack and Analyze request stay unchanged during previews.

Manual Analyze uses the original board and full rack during a tentative play, including when the final
tile is on the board. It keeps the draft intact. Accepted dictionary overrides apply to that position only.

| Action ID                              | Icon and surface                                                                                                        | Availability, nested flow, and return                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `edit-rack`                            | `Keyboard`, primary when rack is empty and Menu → Build this position. **Edit rack** also appears beside a filled rack. | Opens the standard Manual Board drawer. Type or paste letters, use `?` for a blank, and choose **Use rack** to apply. Tap or swipe down on the handle to return to the board.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `quick-place`                          | `Hand`, Menu → Build this position                                                                                      | Opens the standard Manual Board drawer with A–Z, blanks, typing, undo, and clear selection. Undo requires a placement, and Clear requires a selected tile. Pick a tile to return to the board, then tap a square. Tap or swipe down on the handle to dismiss.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `clear-board`                          | `RotateCcw`, Menu → Build this position and desktop sidebar                                                             | Disabled without board tiles or while analyzing. Confirm or cancel. Confirmation clears the board and keeps the source rack.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `analyze`                              | `Sparkles`, action bar and desktop sidebar                                                                              | A nonempty rack is required. Opens compact points-first results on mobile/tablet and a right sheet on desktop. Analysis shows a spinner. A dictionary warning offers **Analyze anyway** or **Go back**. A result with no plays offers **Edit rack** on mobile.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `foresight` | `Telescope` in Menu → Build this position and desktop | Requires results. Reopen while busy. |
| `manual-results`                       | `ArrowLeft`, primary action bar and Menu                                                                                | Reopens saved results; dismiss returns to board.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `previous-placement`, `next-placement` | `ChevronLeft`, `ChevronRight`, placement strip                                                                          | Available when multiple placements are loaded. Same-board return with updated placement, score, and remaining rack.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `clear-placement-preview`              | `X` and **Clear** in the action bar; **Clear preview** on desktop                                                       | Available during a preview, including loading, error, and single-placement states. Returns to the source board and rack while keeping cached results.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `load-json`                            | `Clipboard`, action bar button                                                                                          | Opens the JSON drawer for review before applying a position.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `tile-bag`                             | `PackageOpen`, rightmost action bar button and desktop sidebar                                                          | Opens read-only unseen/seen inventory.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `fixture`                              | `FolderOpen`, Menu → Load position                                                                                      | Opens the standard drawer for choosing a reviewed fixture. A populated board or rack requires confirmation. A failed load keeps the selection and shows retry in the drawer. If no fixtures are available, **Load JSON** opens the standard drawer and **Open Single-Turn References** navigates to Single-Turn References.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `hook-detector` | `Anchor`, Manual Board and Ongoing Game Menu → Board tools (Manual Board) or Build your move (Ongoing Game), plus desktop controls | Requires board tiles; disabled during a Manual preview or a pending game move. Opens a standard mobile drawer or desktop right sheet. Choose CSW 2024 or NWL 2023 to scan. Loading shows “Checking open lines…”, errors offer Retry, and an empty result explains no matches. Select a horizontal or vertical example to return to the board with open squares in cyan and existing hooks in violet. Change reopens the results; Clear hook line removes the highlight. Board edits invalidate results. Dismiss the surface to return to the board. Read-only inspection never places tiles. |
| `keyboard`                             | `Keyboard`, Menu → Board tools                                                                                          | Opens the standard drawer and returns to the board on dismissal.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `refresh-app`                          | `RefreshCw`, pull from the upper half of the Manual Board viewport on mobile/tablet or use the desktop header button    | At the top of the page, pull down from anywhere in the upper half of the viewport, including the header, preview strip, or non-tile board cells. A gesture that starts on an editable rack or board tile belongs to direct manipulation and must not trigger refresh, including rack-to-board placement. A tap on the navigation button still opens navigation, and a tap on a board cell still selects it. Lift your finger when **Release to refresh** appears. An empty position shows a spinner and reloads. With board tiles, a rack, or a JSON draft, **Cancel** keeps your work and **Refresh app** reloads. If a standalone PWA keeps the same document alive after the reload request, the pull gesture re-arms automatically. The gesture is disabled while Board actions, a drawer, sheet, picker, warning, or confirmation is open. Desktop's inline Foresight panel does not disable refresh.                       |
| `board-focus-zoom`                     | `ZoomIn` / `ZoomOut`, board viewport and its accessible **Zoom board** / **Show full board** control                    | Available on editable and read-only shared boards; fixed at `1.7×`, with no loading or disabled state. Double-tap any board point to focus there, or use the accessible control to toggle the current mode. While focused, swipe up/left/down/right to crawl across the board; clamping keeps the board inside its viewport. Empty cells and read-only placed tiles are touch surfaces. It remains active through ordinary board actions and returns to full board when the board page is left or refreshed. A second board double-tap or **Show full board** returns to the same board context; no drawer or nested confirmation is opened.                                                                                                                                                                                                                                                                             |
| Blank tile letter                      | Letter grid, blank-tile dialog                                                                                          | Assign A–Z to the blank. Analyze reopens the dialog if an unassigned blank remains.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

### Exact sequence results filter

`results-exact-sequence` uses the `Search` icon inside the existing Results
filter card on Manual Board and Ongoing Game, on phone, tablet, and desktop.
It is available whenever analyzed results are open, including read-only game
views that already show results. It does not add a board action-bar button.
Choose **Exact sequence**, enter exact rack letters in order, select **0–5 Bag
tiles**, then **Filter**. The three controls share one row on mobile.
Invalid sequences are blocked inline; the button is busy while filtering.
The sequence must be placed together using nonblank rack tiles. Other rack
tiles and existing board letters may appear elsewhere in the word.
The input hint shows a valid two-letter example from the analyzed rack and
selected dictionaries; it changes when the rack is analyzed again.
Filtering uses the analyzed position and displays the same scored move tables,
sort and score controls, placement expansion, and selection as **Letters /
target**. Matching words are paged with **Show more matching moves**. Each tab
keeps its own applied filter, results, and sorting. Switching tabs restores that
tab's results. Exact sequence shows a prompt until a filter is applied. Clearing
the active filter resets only that tab's results. Switching tabs cancels the
display of any pending filter response from the previous tab. Future-word results,
sorting, and loaded pages stay available when switching tabs or opening a
placement. Repeated searches reuse cached results for the same rack, bag,
dictionaries, sequence, tile limit, sort, and page. Changes to those inputs use
a separate search.
The Manual Board Results drawer opens at 80% of the viewport in both modes.
Closing Results returns to the board and preserves input for that source position. A board or
rack edit or turn change invalidates the results. Read-only views retain their
existing disabled board and game actions.

**Filter** searches the remaining inventory for words needing up to the
selected number of additional tiles, respecting physical tile counts. Zero
allows rack-only words. Future word results appear above the playable moves
with the same result table and compact row components as **Letters / target**.
The **Used tiles** column shows the required bag tiles using the existing tile visuals.
The column heading reads **Used** in compact views and **Used tiles** on desktop.
The existing Length and A–Z sort buttons also sort future words in either
direction. Points is disabled in the Exact sequence word view and remains
available in Letters / target. Exact sequence defaults to Length.
Future words support paging and have no preview or board score. The real rack
and bag remain unchanged.
The Ongoing Game inventory can include hidden opponent tiles, so its results
represent possibilities.

For Offensive Foresight, tap a current-word row or a nested predicted-word row
to stage its supporting move. The separate chevron expands or collapses the
group. A predicted draw is never placed: the preview uses only the supporting
move's tiles from the analyzed rack, with the rack synchronized to its leave.
Choosing another result rebuilds the preview from the original analyzed board
and rack, so prior preview tiles are not duplicated. The results drawer closes
and returns to the board; committed tiles stay fixed, and only the unsubmitted
draft is replaced. Closing the drawer without choosing another result leaves
the current preview in place. Manual Board retains a preview snapshot across
source edits, labels it as based on the previous board/rack, and invalidates
old results. **Clear preview** returns to the edited source position; choosing
a result from a new analysis replaces the snapshot. In Ongoing Game, preview
is disabled when the player cannot act or the rack is incomplete; branch rows
remain available for inspection. The preview does not change the committed
score, tile bag, or move history before submission.

## Ongoing Game

The primary mobile action is the largest rectangular **Submit** button when a
play can be recorded, with no icon in that state. When the user's rack needs tiles, **Add N tiles** (`Keyboard`)
takes its place and opens the typed rack sheet. When a valid user play
needs replacement tiles, **Draw N** (`replacement-tiles`, `Keyboard`) opens
replacement entry straight from the board. **Save play & end turn** saves
the play and draw together. With an empty bag, **Submit** saves the play
without replacement entry.

During the opponent's turn, `Submit play` first opens an explicit opponent-play
confirmation. Confirming saves the observed turn and returns control to the user;
it never opens replenishment.

```text
Submit play
└── Menu
    ├── Build your move
    │   ├── Pick a tile ✋
    │   │   └── Tile picker sheet
    │   ├── Undo last tile ↩
    │   └── Clear move ↩
    │
    ├── Turn actions
    │   ├── Pass (`Hand`) ↩
    │   │   └── Pass warning
    │   │       ├── Keep editing
    │   │       └── Continue and end game
    │   └── Resign game 🗑
    │       ├── Keep playing
    │       └── Resign game
    │
    ├── Tiles & bag 📦
    │   ├── Pick from bag
    │   │   ├── Select tiles
    │   │   └── Place on my rack
    │   ├── Mark physical bag empty / Reopen physical bag
    │   │   └── Confirm empty bag
    │   └── Type replacement tiles
    │       ├── Type or paste the drawn letters
    │       ├── Browse bag
    │       └── Save play & end turn
    │
    └── Review & tools ⚙
        ├── Keyboard controls
        ├── Saved turns
        │   └── Tap a turn to review it
        ├── Previous turn
        ├── Next turn
        ├── Return to current turn
        ├── Go to latest turn
        └── Delete game
            ├── Cancel
            └── Confirm delete
```

Contextual mobile actions:

```text
Menu  Hint disabled  Analyze disabled              Add N tiles ⌨   Tile Bag 📦 (user rack needs tiles)
Menu  Hint  Analyze / Results  Draw N    Foresight  Tile Bag (valid play needs replacements)
Menu  Hint  Analyze / Results  Submit    Foresight  Tile Bag (user turn)
Menu  Hint  Analyze / Results  Type tiles or Submit  Foresight  Tile Bag (opponent)

Menu → Rack actions:
  Shuffle 🔀
  Type tiles ⌨ / Tile swap ↔
```

- `Menu` (`Menu` icon) is an icon-only leading action that opens the grouped
  Board actions. Under 768px it
  uses the shared bottom drawer with a drag handle. From 768px to 1279px it
  opens the sheet with its green close button. The desktop turn-actions panel
  is available from 1280px. The menu stays available in read-only views, and
  each grouped action uses its own availability rules. Select an enabled
  action to continue to its existing flow, or use `Return to board` to close
  the menu.
- `Analyze` (`analyze-turn`, `Sparkles`) is the compact blue icon action beside
  Hint. Its accessible label remains **Analyze** and it opens `Analyze this
  turn`, starting analysis on the same tap. Under 768px it uses the same shared
  bottom drawer and compact header spacing as `Tile Bag`. From 768px to 1279px
  it opens the analysis sheet. It is disabled while a turn action is saving,
  while replenishment is pending, when the rack is empty, or while the user
  still needs to add available tiles. It is hidden on historical or completed
  turns. Dismiss the drawer or sheet to return to the board.
- `Foresight` (`foresight`, `Telescope`) sits immediately before Tile Bag on both compact turns.
  Its results drawer contains the Offensive /
  Defensive mode selector. Offensive reuses the current deep-analysis path.
  Defensive requires a completed Analyze result; on the user's turn it also
  requires a selected analyzed placement, while an opponent turn requires a
  valid observed play. The action is disabled with an explanation until its
  prerequisites are met. Dismiss the drawer to return to the board without discarding the saved result.
  While the search runs, the action icon spins and remains tappable to reopen
  the active result. Repeating it after completion reuses the saved result
  until the board, rack, bag, or Analyze inputs change.
- On phones below 768px, fresh results default to points descending within
  each dictionary. Tap a word row or its **Preview** label to stage its best
  placement. Rows show the word, points, and board position. The numbered
  chevron opens other placements and indicates when the list is expanded.
  Each placement has its own **Preview**. Selecting either kind of row
  closes the drawer and returns to the editable board. The existing results
  table is used at wider widths.
- After results exist, the same single-row action is labeled `Results` with
  `ArrowLeft` and reopens the preserved results table. A changed rack
  invalidates the previous query immediately and changes the action back to
  `Analyze`.
- **Previous placement** (`previous-placement`, `ChevronLeft`) and **Next
  placement** (`next-placement`, `ChevronRight`) use the last-play strip above
  the sticky action row during compact live turns.
  Hint preserves the current strip height (28 px in preview, 44 px otherwise). The instruction stays below the buttons.
  Historical turns retain their existing status above the scores. On desktop the arrows sit beside the
  last-play strip. Selecting a word with multiple placements returns from
  Analyze to the board and shows its score and placement count. The strip shows
  loading or unavailable status until the list is ready. The controls cycle
  only placements of that word and are disabled while a turn action is
  blocked. Clearing or editing the preview, advancing the turn, or entering
  replay restores the last-play strip. Use **Back to results** to switch words.
- **Type tiles** (`observed-opponent-tiles`) is a text primary action before entry and remains
  under Menu → Rack actions (`Keyboard`) for corrections. Disabled while the turn is blocked.
  It checks unseen tiles as letters are typed,
  and returns to the board when the sheet closes. **Tile Bag** remains the
  far-right fifth action.
  The sheet identifies **Opponent’s turn** and **Opponent’s played tiles**.
  **Tile Bag** remains beside it so the live unseen count can be checked before
  or after entering the observed tiles.
  **Continue to placement** replaces the temporary rack with matched tiles and
  clears the board draft. **Submit** rechecks the inventory for the tiles
  actually played.
- On the user's turn, **Add N tiles** (`pick-user-rack`, `Keyboard`) takes
  the primary slot while the rack has room and the bag has tiles. The count
  is limited by the smaller of the empty rack slots and available bag tiles.
  The action bar explains that the rack must be finished before play. The rack
  is read-only and neither Analyze nor manual placement can stage a move
  until then. **Type tiles** under **Rack actions** opens the same sheet.
  The sheet identifies **Your turn** and **Your rack**. **Use these tiles**
  saves the matched tiles and returns to the board. Partial saves update the
  count. An empty bag allows play with a short rack. Both typed entry actions
  are unavailable while saving, during replenishment or replay, and once the
  game ends.
- **Draw N** opens the replacement sheet directly for a valid user play
  below 1280px. The number is capped by the tiles left in the bag. The board
  and staged play stay editable after **Back to board** or dismissal. The
  count and **Save play & end turn** stay visible in the sheet. **Browse bag**
  switches to the tile grid with the same final save. While saving, the
  inputs and actions are disabled. A failed save keeps the selections
  available for correction or retry. **Type replacement tiles** is the
  menu action for an already pending replenishment.
- `Shuffle` (`shuffle-rack`) randomizes the working rack order without changing
  the tiles or the analysis query. It is available on the desktop Turn actions
  panel and under the mobile/tablet `Rack actions` menu when at least two rack
  tiles are available; it returns immediately to the board.
- Ongoing Game uses the same stable `foresight` action ID as Manual Board.
  Its action icon spins while the selected mode is queued or processing and
  remains tappable to reopen the saved result. Switching modes runs each check
  independently. The compact action opens a scrollable results drawer,
  with the mode selector inside. Dismiss to keep the board unchanged or select
  a play to stage it and return to the rack. A staged result enables Defense
  even without a placement carousel. Editing staged tiles invalidates it.
  Opponent checks stay inline.
  Results are reused for matching requests. A turn
  or board/rack change invalidates stale results. The opponent path uses only
  visible observed tiles and the live tile-bag state; hidden opponent rack
  letters are never inferred. Expand an Offensive result group and choose its
  preview action to stage that move from currently available rack tiles; the
  committed board remains intact and the result panel collapses.
- `Tile Bag` (`tile-bag`, `TileBagIcon`) shows the complete known inventory:
  full-color unseen `game.bag` tiles plus muted board and current-user-rack
  copies. The live turn-aware count is centered inside the front tile of the
  two-tile SVG; it is not a separate badge. Under 768px it opens a bottom
  drawer with a scrollable list and the device safe-area inset. At 768px and
  above it opens a right-side sheet. The action is available in the desktop
  Turn actions panel, on every active user-turn row, and at the far right of
  the opponent row. The inventory is read-only.
- `physical-bag-state` (`PackageOpen`, Menu → Tiles & bag and the Tile Bag
  viewer) records whether the user has confirmed that the real physical bag is
  empty. Marking empty opens an explicit confirmation. When confirmed, hidden
  opponent tiles remain visible as unseen inventory but cannot be drawn by the
  user; the user may reopen the bag if the observation was incorrect. The
  action is disabled while saving, during replay, and after the game ends.
- `physical-bag-count` (`PackageOpen`, Menu → Tiles & bag) opens the
  Set physical bag count dialog. A legacy-game notice also opens this dialog.
  It is disabled while saving and on read-only or historical boards. Enter a
  whole number within the unseen inventory and rack reserves. Save count
  reconciles the state and returns to the board. Cancel keeps the current
  state and returns to the board. Reopening an empty tracked bag opens this
  dialog. The Tile Bag count shows physical tiles for tracked games, while
  its inventory continues to show unseen tiles.
- `Tile swap` (`tile-swap`) opens the exchange dialog from the mobile/tablet
  `Rack actions` menu during the user's turn; disabled while a move is pending
  or the rack is empty. The desktop Turn actions panel remains unchanged.
- `Submit play` on the opponent's turn opens `Submit opponent play?` with
  `Keep editing` and `Submit play`. The dialog shows the words played on the
  board and every selected tile that remains unused. Unused observed tiles are
  labeled as staying in the tile bag. The summary matches physical tile IDs so
  duplicate letters and blanks are counted separately. The confirmed action
  records the observed play and advances to the user's turn without
  replacement-tile selection.
- These actions return to the board when their sheet or dialog closes.
- The Ongoing Game mobile/tablet bar remains a single row using the 1:2:2:1
  flex ratio with four actions and 1:2:2 while the user's rack needs tiles.
  Desktop keeps **Pick from bag** beside the rack and blocks Analyze and
  Submit until the required tiles are added.

### Ongoing Game actions in the board flow

These actions are part of the board/rack interaction rather than the grouped menu:

- Tap or drag a rack tile onto the board.
- Move pending tiles.
- Return a pending tile to the rack.
- Mark the observed opponent rack as empty.
- Choose a blank tile's letter.
- View or replenish the rack.
- Review saved turns with the turn pager.
  Entering history returns draft tiles to the current rack.
- In phone-sized ongoing-game views, **Previous turn**, **Next turn**, and
  **Return to current turn** are available inside the hamburger menu under
  **Review & tools**. The full 44 px pager remains directly below the board on
  tablets and desktop, and throughout completed Game History. The controls
  move through saved board snapshots; keyboard ArrowLeft/ArrowRight follows
  the same rules. On the live ongoing turn, Previous and Next are disabled
  while a word placement selected from cached analysis is staged. Historical
  ongoing turns and completed Game History remain read-only but fully
  navigable.
- Shuffle is adjacent to Exchange in desktop Turn actions and appears under
  **Rack actions** on mobile and tablet.
### Ongoing Game dialogs and return paths

| Flow                          | Nested actions                                                                                                                                                                                                         | Return path                                                                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tile picker sheet             | Type, choose A–Z/?, undo, clear                                                                                                                                                                                        | Close sheet → board                                                                                                                                |
| Board actions drawer or sheet | Choose a group, open an enabled action, or use `Return to board`                                                                                                                                                       | Group back arrow → all Board actions; dismiss or `Return to board` → board                                                                         |
| Analysis drawer or sheet      | Analyze, `Reanalyze`, select move, load placements, filters, `Back to results`                                                                                                                                         | Dismiss → board; `Back to results` reopens saved results without rerunning analysis                                                                |
| Exchange dialog               | Select rack tiles, exchange                                                                                                                                                                                            | Confirm or close → board                                                                                                                           |
| Opponent play confirmation    | Keep editing or submit the observed play                                                                                                                                                                               | Submit → saved turn and user's turn; keep editing → board                                                                                          |
| Type tiles sheet              | Type or paste letters, review the rack preview, use the tiles or save the move. The sheet shows the active turn and whether it edits **Your rack** or **Opponent’s played tiles**. **Browse bag** opens the tile grid. | **Use these tiles**, **Continue to placement**, **Save play & end turn**, or dismiss → board. Dismissing keeps the draft for the same turn.        |
| Bag picker                    | Select inventory tiles, place/use selected tiles; opponent mode can mark the observed rack empty in the desktop flow                                                                                                   | Confirm or close → board                                                                                                                           |
| Tile bag viewer               | Scroll read-only inventory. On mobile, drag the handle to resize.                                                                                                                                                      | Dismiss the drawer or close the right-side sheet → board                                                                                           |
| Replenishment sheet           | Enter or browse for the full replacement count, then save the play and draw together.                                                                                                                                  | Save advances the turn. In the direct flow, **Back to board** or dismissal returns to the editable move.                                           |
| Dictionary warning            | Continue after checking an unrecognized word, or go back.                                                                                                                                                              | Continue saves with the entered replacements or proceeds to replenishment if they are still needed. Go back restores the open picker or the board. |
| Pass warning                  | Keep editing or continue/end game                                                                                                                                                                                      | Choice → board/game state                                                                                                                          |
| Resign confirmation           | Keep playing or resign                                                                                                                                                                                                 | Choice → board/game state                                                                                                                          |
| Saved turns dialog            | Tap a saved turn                                                                                                                                                                                                       | Selected turn → board review                                                                                                                       |
| Delete confirmation           | Cancel or confirm delete                                                                                                                                                                                               | Cancel → game; confirm → games/history list                                                                                                        |
| Blank tile dialog             | Choose the blank tile's letter                                                                                                                                                                                         | Selection closes dialog → board                                                                                                                    |

### How to test on a phone

Use a phone in portrait mode and a separate test game with you going first,
an empty board and rack, and a full bag. To run all three checks in one turn,
follow **#1 → #3 → #2**. The draw check ends the turn.

#### 1. Finish a partial rack

- [ ] Tap **Add 7 tiles**, enter `PAI`, and tap **Use these tiles**. The three letters
      should appear on your rack.
- [ ] Check that the main button says **Add 4 tiles**, **Analyze** is disabled,
      and the action bar tells you to finish your rack before playing.
- [ ] Tap **Add 4 tiles**, enter `NTED`, and tap **Use these tiles**. The rack should
      show seven tiles and **Analyze** should become available.
- [ ] If you have a separate endgame with an empty bag and a short rack,
      confirm you can still analyze, preview a legal move, and submit it.

#### 2. Open replacement entry directly

- [ ] With `PAINTED` in your rack, use **Analyze** to preview **DEPAINT**
      on the empty board if you need to stage the move. Tap **Draw 7**. The
      replacement picker should open immediately. The score and turn should stay
      pending.
- [ ] Tap **Back to board**. The draft should still be on the board and
      editable, and it should still be **Your Turn**.
- [ ] Tap **Draw 7** again. Type `OUGSBLC`, or use **Browse bag** and tap
      those seven letters. Check that the rack preview shows the selected tiles
      and **Save play & end turn** becomes available.
- [ ] Tap **Save play & end turn**. Confirm **DEPAINT** and its score were
      recorded, the seven new tiles are on your rack, and it is now the
      opponent's turn.

#### 3. Read and preview moves on a phone

- [ ] On the fresh turn with `PAINTED` ready, tap **Analyze**. Confirm
      **Points ↓** is selected and scores run from highest to lowest within each
      dictionary.
- [ ] Check that the word, score, board position, and **Preview** fit on the
      screen without sideways scrolling.
- [ ] Tap **Preview** for **DEPAINT**. The results should close and the word
      should appear on the board as an editable draft.
- [ ] Tap **Back to results**, open the numbered chevron for **DEPAINT**, and
      preview a placement with a different location or direction. Confirm the
      board matches the position you chose and the placement arrows still let
      you try other positions.

## Other Board Pages

Both reference pages use `MobileBoardActionBar` through `ReferenceMobileActions`.
The shared `reference-undo` action uses `RotateCcw` on the sticky bar. It is disabled until a board or rack edit
exists, reverses one edit, stays on the same reference and turn, and is available during and after Save.
History is kept separately for each position or turn during the page visit, including across Save and turn
navigation; it ends on page exit or reload. Single-turn places Undo sixth, after New. Multi-turn places it
fifth, between Rack and New. The existing picker Undo uses the same history.

### Multi-Turn References

- Mobile bar uses the shared reference layout: Menu (menu icon), Turn notes (FileText icon), Save (Save icon),
  Rack (Grid2X2 icon), Undo (RotateCcw icon), New (Plus icon). Save is disabled without a draft or while saving.
  Turn notes and Rack open the shared drawers; closing them returns to the same turn. New starts an empty game.
- Menu: Details (FileText icon) edits per-turn Reason, Foresight note, and play type; Add turn (ListPlus icon),
  Restart empty (RotateCcw icon), Download JSON
  (Download icon), and Save turn correction (ShieldCheck icon). Draft-only actions are disabled outside edit
  mode. TurnPager remains outside the five-slot bar.
- Menu also offers Restart free-form (RotateCcw icon), Move earlier/later (Arrow icons), and Edit reference
  (Pencil icon). Edit reference is available for a loaded reference, including needs-review records, and
  enables the game name, player name, optional facts, notes, and Save controls. Selection returns to the chosen
  game and turn.
- Menu offers Delete reference (`game-reference-delete`, Trash2 icon) for saved site-owned references. It is
  disabled while creating, saving, or viewing a protected Git-backed reference. Selecting it opens an explicit
  destructive confirmation; cancel returns to the same turn, while confirming deletes the reference and returns
  to the next available game or the empty reference state.
- On compact screens, game selection, turn forms, continuity warnings, and correction buttons appear through
  Details or Menu. The duplicated desktop forms are hidden, and Save reports Unsaved/Saving/Saved/Retry.
- Details keeps player and Reason/Foresight notes visible; Rack remains on the sticky bar.
  Played word, move score, coordinates,
  direction, bag count, totals, placement notes, and alternatives sit in collapsed Optional recorded facts.
  Board history warnings are informational and do not block draft saving.
- Retry loading (RotateCcw icon) appears in Menu when list or game loading fails. The page also shows an
  explicit Retry button; a successful retry returns to the selected game.
- Use board as starting position (Pencil icon) is enabled only on a free-form sequence start; Load previous
  turn board (ArrowLeft icon) requires an earlier turn. Details includes the selected turn, player, continuity
  issues, warning acknowledgement, and hotkey controls. Closing Details returns to that turn.

- Create Game Reference is a text button with no icon in the page header. It opens an empty or free-form draft.
- Add next turn and both Restart actions are text buttons beside Save. They return to the selected draft turn.
- Move earlier/later are text buttons beside Save. They keep the user in the sequence and show continuity warnings.
- Download game-data.json is a text button beside Save. Saving returns to the selected turn.
- Draft controls are hidden while reading a reference. Edit reference enables them; Save is disabled while saving.
- Select game.
- Select turn.
- Pick tile remains available through the Game reference menu.
- Keyboard controls.
- Load previous turn board.
- Save turn correction.
- Review previous/next turn.
- Choose blank tile letter.

### Analysis Results

- Edit position.
- Select or reorder rack tiles.
- Enter a new rack.
- Reanalyze.
- Clear board.
- Select a suggested move.
- Load move placements.
- Filter suggestions.
- Clear analysis.
- Analyze anyway after dictionary warning.
- View board or use `Back to results` to return from placement details to the
  results table. A new Analyze run replaces the existing results and returns to
  the results table.

### Single-Turn References

- Mobile bar: Menu (menu icon) opens Reference actions and returns to the same board; Pick tile (Type icon)
  opens the letter drawer; Save (Save icon) writes an unreviewed draft and shows saving/error state; Rack
  (Grid2X2 icon) opens rack entry; New (Plus icon) starts an empty draft. Save is disabled for reviewed
  records and while saving.
- Menu: Details and notes (FileText icon) opens editable Reason and Foresight fields with a conditional
  Offensive/Defensive choice; Download JSON (Download icon) exports
  without leaving; Save and mark reviewed (ShieldCheck icon) keeps the explicit review flow and is disabled
  without a selected existing reference. Closing a drawer returns to the same position.
- Reopen as draft (Pencil icon) is enabled only for reviewed positions. It explicitly changes review status
  back to draft and returns to the same board; the ordinary Save remains disabled until this transition.
- Details also contains reference selection, review filter, hotkey controls, and JSON paste. The board toolbar
  is hidden on compact screens because these controls have moved into the mobile drawers. The desktop side
  panel is hidden on compact screens; Details also contains suggested word/score and recorded suggestion.
- The bar stays fixed at the bottom of compact viewports; page padding keeps rack and forms scrollable above it.
- Single-turn has no previous or next controls. On multi-turn, TurnPager stays outside the bar, directly after
  the board area on compact screens.

- Create Reference is a text button in the side panel. It opens a board, rack, name, and optional notes.
- Save draft is a text button in the side panel. It is disabled while saving and returns to the new reference.
- Download JSON is a text button in the side panel. It exports the visible position without leaving the page.
- Keyboard selection, tile picker, and rack drag stay available in draft mode.
- Select fixture.
- Filter reviewed/unreviewed fixtures.
- Pick tiles.
- Keyboard controls.
- Paste JSON.
- Edit board.
- Edit or reorder rack.
- Letter palette.
- Save and mark reviewed.
- Choose blank tile letter.

All board surfaces above use the same `board-focus-zoom` behavior through the
shared `ScrabbleBoard` viewport. Zoom is a view action, so it remains available
for read-only boards and does not change tile placement, rack editing, or
analysis state. Panning is enabled only in focused mode; full-board mode keeps
normal page scrolling and the Manual Board pull-to-refresh gesture.

## Implementation references

- Shared mobile action bar: `client/components/MobileBoardActionBar.tsx`
- Manual Board action groups: `client/pages/AnalyzerManual.tsx`
- Shared Drawer standard: `client/components/ui/drawer.tsx`
- Ongoing Game action groups: `client/pages/Game.tsx`
- Shared tile picker: `client/components/MobileTilePicker.tsx`
- Manual Board route: `/analyzer/manual`
- Ongoing Game route: `/games/:gameId`

## Change-management protocol

Whenever an action ability is added, edited, moved, renamed, or deleted:

1. Update the relevant action tree in this file.
2. Update the icon table if the icon changes or a new icon is introduced.
3. Record the action's nesting level and its parent group.
4. Record the surface: fixed bar, menu, nested sheet, dialog, board, rack, or desktop-only control.
5. Record the disabled/loading/read-only states.
6. Record the return path after success, cancel, or confirmation.
7. Update the relevant implementation reference if the source file changes.
8. Add a dated entry to the changelog below.
9. Run typecheck and the relevant tests/build before merging.

### Action design rules

- Keep one primary action visible outside the menu.
- Put secondary and future actions into an existing group before creating a new top-level group.
- Use a stable action ID; do not silently reuse an ID for a different behavior.
- Keep icon plus text; icons are supporting symbols, not the only label.
- Any destructive action must have an explicit confirmation flow.
- Any action that opens a sheet or dialog must define how the user returns to the board.
- Keep the board first and the rack directly below it on mobile/tablet board pages.
- Preserve desktop layouts unless the change explicitly includes desktop behavior.

## Reusable mobile game flow audit

Use this checklist when adding or changing a turn action, board control,
picker, or results view. [How to test on a phone](#how-to-test-on-a-phone)
provides a concrete regression test for Ongoing Game.

### What the audit changed

The original seven-tile opening took **23 taps**, including 14 tile picks.
The current documented default path uses **six button taps and two text entries**.
It runs through **Add 7 tiles → Use these tiles → Analyze → Preview → Draw 7 →
Save play & end turn**. Record typing time and optional
comparisons separately from the tap count.

| Finding                                                                                     | Design principle                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A partial rack could reach a draft it could not submit. The reason was hidden on the phone. | Make the valid next step visible and specific. **Add 4 tiles** shows what to do, and **Analyze** waits until the rack is ready. A short rack remains playable when the bag is empty.                                                    |
| **Submit** returned the player to the board to find a second replacement button.            | Name the button for what it opens. **Draw 7** opens entry directly. **Save play & end turn** records the play and draw together after review.                                                                                           |
| The move table needed sideways scrolling, and the player had to select a score sort.        | Put the information needed for a decision in one phone-width row. Start with highest points in Ongoing Game, show the board position, and give **Preview** a visible label. Keep other placements reachable from the row and the board. |

Keep the board above the rack, one-tap analysis, editable previews, and
**Back to results** with the chosen sort and selections intact. Use typing
for fast tile entry and keep **Browse bag** available for visual selection.

### Checklist for the next change

- [ ] **Trace a real turn.** Write down the starting state and the point when
      the turn is saved. Count required taps, entries, scrolls, and waits
      separately. Mark optional comparisons and record a baseline for the same
      fixture.
- [ ] **Make the next tap obvious.** Show one labeled primary action based on
      the current state. Put the reason and a recovery action next to anything
      blocking progress. Test empty, partial, and ready racks.
- [ ] **Remove avoidable handoffs.** Open the required picker or result from
      the board in one tap. Check where every menu, sheet, and warning returns
      the player after success or dismissal.
- [ ] **Fit the decision to the screen.** Check the word, score, position, and
      preview action at the narrowest supported phone width. Make alternate
      choices easy to reach, with touch targets around 44 px where practical.
- [ ] **Keep the board editable until the save.** Preview the exact selected
      placement. Check that going back lets you edit the draft, and reopening
      results restores the sort and selection. Placement arrows should update
      the board using the placements already loaded.
- [ ] **Make the save clear and recoverable.** Show the final save with the
      rack preview. Show a saving state and disable repeat saves. Preserve the
      play and still-valid entries after a failed save. Check a retry, a dictionary
      warning, and a bag that changes before saving. After success, verify that the
      board, score, rack, and next player agree.
- [ ] **Check requests separately from taps.** For a normal drafted play,
      verify that opening the draw picker sends zero turn-save requests and that
      the final save sends one. Keep validation on the server and load placement
      details when needed.
- [ ] **Verify and document the change.** Replay the same turn at 320 px and
      390 px and on a physical phone with the keyboard open. Check the empty-bag
      and opponent-turn paths, and spot-check the desktop layout. Record the
      device, tap count, any remaining friction, and the matching action-map
      entry.

## Changelog

### 2026-12-12 — Focused board panning

- Added four-direction swipe panning while `board-focus-zoom` is focused.
- Documented edge clamping, swipe-click suppression, and read-only tile touch
  surfaces.

### 2026-12-12 — Shared board focus zoom

- Added `board-focus-zoom` to the board action map.
- Documented the fixed `1.7×` scale, double-tap entry/exit, accessible toggle,
  read-only availability, and return behavior.

### 2026-12-10 — Tile Bag on Manual Board and every active game row

- Manual mobile actions are `Menu / Load JSON / Add or Edit rack / Tile Bag`.
- Pick tile and View results remain inside the hamburger menu.
- Ongoing opponent rows show both Type tiles and Tile Bag; the inventory stays
  read-only and marks unseen tiles separately from board and rack tiles.

### 2026-12-11 — Manual Board pull-to-refresh

- Removed mobile **Refresh app** from **Menu → Board tools**.
- Added a top-of-page pull gesture to the Manual Board mobile/tablet surface.
- The gesture shows **Pull to refresh**, **Release to refresh**, and
  **Refreshing…** states, and keeps the existing confirmation when board, rack,
  or JSON draft work would be discarded.
- Desktop keeps the existing header refresh control.

### 2026-12-06 — Initial action map

- Documented the mobile Manual Board and Ongoing Game action hierarchies.
- Documented nested tile, analysis, bag, exchange, warning, confirmation, and review flows.
- Documented the Lucide SVG icon vocabulary.
- Documented responsive breakpoints and board/rack placement.
- Added the maintenance protocol for future action changes.

### 2026-12-10 — Guest Practice and public real-game scopes

- Documented local Practice turn actions and their browser-only persistence.
- Documented read-only public real-game board and rack controls for guests.

### 2026-12-06 — Compact game action and bag-picker mobile flow

- Moved `Analyze` and `Tile swap` into the fixed secondary row for Ongoing Game.
- Kept the opponent observed-tiles square action in the primary row only during
  the opponent's turn.
- Documented the mobile bag picker as an 80%-height bottom sheet with the
  existing close control and a direct return to the board.

### 2026-12-06 — Direct Manual Board JSON action

- Added the `load-json` mobile quick action beside `Analyze board`.
- Removed JSON loading from the Manual Board hamburger menu.

### 2026-12-06 — Rebalanced ongoing-game mobile actions

- Moved `Pick Tiles` into the labeled amber secondary row.
- Kept `Tile swap` as the primary-row quick action during the user's turn and
  removed it from the hamburger menu.
- Added an explicit `Back to results` control for analyzer placement details.

### 2026-12-06 — Mobile analysis return action

- Changed the fixed mobile second-row analyzer action to `Back to results`
  after results are available, preserving the existing result set until a new
  analysis is run.

### 2026-12-06 — Ongoing-game reanalysis and observed-rack replacement

- Replaced the ongoing-game `Clear analysis` control with `Reanalyze`.
- Made a new opponent tile selection replace the previous temporary observed
  rack instead of appending to it.

### 2026-12-06 — Ongoing-game rack shuffle

- Added `Shuffle` beside Exchange on desktop and in the mobile/tablet second
  action row.
- Reserved a third-level mobile action row for future actions after the first
  four secondary actions.

### 2026-12-06 — Ongoing-game tile bag viewer

- Added `Tile Bag` to the desktop Turn actions panel.
- Added `Tile Bag` as a direct mobile/tablet secondary-row action.
- Reused the existing `BagTilePicker` in read-only mode against the persisted
  `game.bag` inventory instead of the prototype's inferred unseen-tile count.
- Documented that the viewer is server-backed on load/action refresh, but does
  not subscribe to external Supabase realtime updates.

### 2026-12-07 — Seen tile opacity rules

- Documented that the tile bag preserves every known physical copy.
- Full-color copies are unseen; board and current-user-rack copies are muted.
- Documented that the direct Tile Bag action is user-turn-only, while the
  opponent-turn `Pick Tiles` action remains separate.

### 2026-12-07 — Ongoing-game phone drawers

- Matched the `Analyze this turn` header, handle, and backdrop to the shared
  `Tile Bag` drawer. `Back to results` reopens the same drawer and its cached
  results.
- Switched the phone `Menu` to the shared Board actions drawer. On tablet the
  menu still uses its sheet and green close button.

### 2026-12-08 — Opponent play tile usage summary

- Added a final opponent-turn review showing the formed words and the number of
  tiles placed on the board.
- Added a physical-tile summary for selected tiles that remain unused and stay
  in the tile bag, including duplicate letters and blank tiles.

### 2026-12-08 — Compact Manual Board drawers

- Switched **Pick a tile** and **Paste board & rack JSON** to the shared Drawer
  with the muted, centered handle used by the rack editor. The drawer fits its
  content and scrolls on short screens. Tap or swipe the handle to return to
  the board.

### 2026-12-08 — Manual Board Drawer standard

- Defined the Photo 1 content-sized drawer with a centered gray handle as the
  standard for every Manual Board mobile drawer, including the hamburger menu.
- Moved rack editing, keyboard controls, reviewed fixtures, and mobile results
  from bottom sheets to the shared Drawer standard. Desktop results remain in
  the existing right-side sheet.

## Screenshot review

The screenshot review page keeps the board first and the rack directly below it.
These controls are local to screenshot review and do not change the Manual Board
or Ongoing Game action bars.

| Action ID | Icon and surface | States and return path |
| --- | --- | --- |
| `scan-square` | No icon, shared board square | Selects a square. Phones and touch tablets open the tile drawer, while desktop shows the editor below the board. Orange outlines mark flagged squares and letters exceeding the standard distribution. Selecting another square retains a valid edit. The board supports shared zoom. |
| `scan-preview` | Scan line icon, disclosure above the board on compact screens | Opens and closes the original screenshot in place. Desktop also shows the screenshot beside the board. |
| `scan-next-tile` | Chevron icon beside the board, text button in the tile drawer | Cycles through scanner warnings and tiles exceeding the distribution. Opens the square editor or focuses the rack. Hidden when there are no tiles to check. |
| `scan-letter-choice` | No icon, letter buttons in the tile drawer | Changes the selected letter in the review. Returns to the board through the drawer close control or Back to board. |
| `scan-close-editor` | No icon, primary drawer button | Returns to the board and retains a valid edit. Closing the drawer also returns to the board. |
| `scan-save-all` | No icon, primary button | Fixed above the bottom edge on compact screens until saved. Saves the active edit and confirms the whole board, rack and wildcards. Requires a valid position within the standard 100-tile distribution. Remains in review and enables the output actions. Further edits require saving again. |
| `scan-clear-square` | No icon, inline or drawer button | Clears the selected square in the review and closes the drawer if open. Remains in review until all corrections are saved. |
| `scan-discard-square` | No icon, inline button | Discards the active unsaved edit without changing the board. Remains in review. |
| `scan-rack-suggestion` | No icon, inline buttons under the rack | For an uncertain rack letter, shows up to three ranked choices. Selecting one updates that slot. Save all corrections confirms the position. |
| `scan-analyze` | No icon, secondary button | Disabled until flags are resolved and the position is confirmed. Opens Results after analysis. Errors remain in review. |
| `scan-transfer-manual` | No icon, inline primary button | Full width on phones, content width in the tablet and desktop review panel. Disabled until checks pass and the user confirms the screenshot. Shows an opening indicator and loads the board, rack and wildcards in Manual Board. Manual Board waits for the user to press Analyze. |
| `scan-save-reference` | No icon, secondary button | Requires a confirmed position and owner sign-in. Saves the named board, rack and wildcards as an unreviewed Single-Turn Reference. Shows progress, errors or a link to the exact saved reference. Remains in screenshot review until the link is opened. |
| `scan-reselect` | No icon, secondary button | Returns to upload and releases the screenshot. Disabled during move analysis. |
| `scan-diagnostics` | Disclosure below review controls | Shows local scan timings and geometry method. Opens and closes in place. |

Review controls are disabled while analysis, transfer or reference saving is pending.
The reference list displays a saved title when present and falls back to its ID.

### Desktop manual board workspace

The desktop workspace places the board and rack together on the left and
setup and analysis controls on the right when space permits. At narrower
desktop widths the controls follow the board. Compact action bars, drawers,
confirmation flows and return paths remain unchanged.

| Action ID | Icon and surface | States and return path |
| --- | --- | --- |
| `edit-rack` | Keyboard, rack editor and sidebar input | Opens the existing rack editor where applicable. Applying the rack returns to the board; preview racks are read-only. |
| `quick-place` | Hand, board controls | Opens the existing tile picker. Choosing a tile returns to the board; undo requires a placement. |
| `analyze` | Sparkles, desktop controls | Requires a rack. Shows loading while analyzing and opens the results sheet. Dismissing results returns to the board. |
| `tile-bag` | Tile bag, desktop controls | Opens read-only inventory. Closing returns to the board. |
| `manual-results` | Arrow left, below board | Available after analysis. Reopens results; closing returns to the board. |

### Desktop multi-turn reference controls

The title and reference actions share a row on desktop. Game and turn
selectors remain above the board. Delete moves into the reference actions
menu and retains its confirmation dialog. Compact navigation is unchanged.

| Action ID | Icon and surface | States and return path |
| --- | --- | --- |
| `game-reference-delete` | Trash, reference actions menu | Disabled while creating or saving and for protected references. Opens the destructive confirmation. Cancel returns to the same turn. Confirm returns to the next available reference or the empty state. |
