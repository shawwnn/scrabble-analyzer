# Floating workspace

## Behavior

The floating workspace opens a second interactive Scrabble Analyzer page on phones and tablets. It is off by default and enabled in Settings. Desktop hides both the setting and the bubble.

Tap the bubble to choose an accessible page. The workspace has its own navigation and retains each visited page’s state when switching pages. Collapse it to keep the page alive, or close it to discard it after confirmation. The background page remains mounted. On phones the panel uses most of the screen. On tablets it can be moved and resized. Drag the bubble to either screen edge to save its position on this device.

## Design

The application uses its existing primary color for the bubble and a compact header for workspace controls. The page picker uses the existing navigation vocabulary and icons. Animation is limited to opening and revealing the bubble and respects reduced motion.

Each visited page runs in a retained same-origin frame with a memory router. This isolates page-local state, screenshot stores, dialogs and keyboard handling. Existing authentication and authorization continue to apply. Navigation within a page follows the existing page flows and unsaved-change behavior. Closing the workspace discards all retained pages after confirmation.

## Verification

Check the setting and bubble on touch phones and tablets, desktop and narrow desktop windows, edge dragging, panel sizing, page navigation, collapse and reopen, close confirmation, and keyboard and reduced-motion behavior.

Browser verification used isolated Chrome sessions with touch emulation for a phone and tablet, plus a desktop and a narrow desktop window. Checks covered enabling the setting, page switching, separate rack drafts, collapse and reopen, close confirmation, saved position, dragging and resizing.

## Phase 1 — Workspace header

The header shows the active page title and provides Pages, Collapse and Close in one place. Back appears when navigating within a page. Pages opens a focused page picker over the current page without unmounting its draft. Escape returns to the page before collapsing the workspace.

## Phase 2 — Context-aware bubble

The collapsed bubble shows the active page’s icon. A count appears when more than one page is retained. The accessible description includes the page title and retained count. The page picker and bubble share the same icon definitions.
