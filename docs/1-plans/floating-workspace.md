# Floating workspace

## Behavior

The floating workspace opens a second interactive Scrabble Analyzer page on supported touch phones and tablets. It is off by default and enabled in Settings. Desktop, iPhone, iPad and iPod touch hide both the setting and the bubble. The Android companion uses its native overlay instead.

Tap the bubble to choose an accessible page. The workspace has its own navigation and retains each visited page’s state when switching pages. Collapse it to keep the page alive, or close it to discard it after confirmation. The background page remains mounted. On phones the panel uses most of the screen. On tablets it can be moved and resized. Drag the bubble to either screen edge to save its position on this device.

## Design

The application uses its existing primary color for the bubble and a compact header for workspace controls. The page picker uses the existing navigation vocabulary and icons. Animation is limited to opening and revealing the bubble and respects reduced motion.

Each visited page runs in a retained same-origin frame with a memory router. This isolates page-local state, screenshot stores, dialogs and keyboard handling. Existing authentication and authorization continue to apply. Navigation within a page follows the existing page flows and unsaved-change behavior. Closing the workspace discards all retained pages after confirmation.

## Tech stack

- React 18 and TypeScript implement the bubble, panel and page picker.
- React Router 6 uses a memory router in each retained same-origin iframe. The main browser route stays in place.
- Tailwind CSS, workspace CSS and Lucide React provide the responsive layout, icons and reduced-motion styling.
- Browser Pointer Events handle dragging and resizing. `postMessage` carries workspace navigation and header updates between frames.
- Local storage remembers the setting and dock position. Resize and mutation observers recheck the visible board, rack and action bar.
- Vitest covers preferences and docking calculations. Vite builds the client. The workspace uses the existing Express API without adding endpoints.

The main components are `FloatingWorkspace.tsx` and `WorkspaceShell.tsx`. Docking logic lives in `client/lib/workspace-docking.ts` and page definitions in `client/lib/workspace-pages.ts`.

## Verification

Check the setting and bubble on supported touch phones and tablets, desktop and narrow desktop windows, edge dragging, panel sizing, page navigation, collapse and reopen, close confirmation, and keyboard and reduced-motion behavior. Verify that iOS and iPadOS hide the setting and bubble even with a saved enabled preference, including iPad desktop browsing mode.

Browser verification used isolated Chrome sessions with touch emulation for a phone and tablet, plus a desktop and a narrow desktop window. Checks covered enabling the setting, page switching, separate rack drafts, collapse and reopen, close confirmation, saved position, dragging and resizing.

## Phase 1 — Workspace header

The header shows the active page title and provides Pages, Collapse and Close in one place. Back appears when navigating within a page. Pages opens a focused page picker over the current page without unmounting its draft. Escape returns to the page before collapsing the workspace.

## Phase 2 — Context-aware bubble

The collapsed bubble shows the active page’s icon. A count appears when more than one page is retained. The accessible description includes the page title and retained count. The page picker and bubble share the same icon definitions.

## Phase 3 — Edge docking

While dragging, the bubble follows the pointer and a dashed outline previews its docking position. Release snaps it to the closest available edge position, avoiding the visible board, rack and action bar where space permits. Scrolling and resizing recheck those surfaces. The saved preference remains the user's chosen docking position. Reduced motion disables the snap transition.
