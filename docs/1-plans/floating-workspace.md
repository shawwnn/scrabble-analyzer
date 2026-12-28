# Floating workspace

## Behavior

The floating workspace opens a second interactive Scrabble Analyzer page on phones and tablets. It is off by default and enabled in Settings. Desktop hides both the setting and the bubble.

Tap the bubble to choose an accessible page. The workspace has its own navigation and page state. Collapse it to keep the page alive, or close it to discard it after confirmation. The background page remains mounted. On phones the panel uses most of the screen. On tablets it can be moved and resized. Drag the bubble to either screen edge to save its position on this device.

## Design

The application uses its existing primary color for the bubble and a compact header for workspace controls. The page picker uses the existing navigation vocabulary and icons. Animation is limited to opening and revealing the bubble and respects reduced motion.

The workspace runs the same application in a same-origin frame with a memory router. This isolates page-local state, screenshot stores, dialogs and keyboard handling. Existing authentication and authorization continue to apply. Pages navigate normally inside the workspace, including their existing unsaved-change behavior.

## Verification

Check the setting and bubble on touch phones and tablets, desktop and narrow desktop windows, edge dragging, panel sizing, page navigation, collapse and reopen, close confirmation, and keyboard and reduced-motion behavior.
