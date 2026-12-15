# Phase 02 — Shared Replay Foundation

## Status

Implemented foundation on this branch. User-game integration remains in Phases
05 and 07.

## Goal

Extract the turn navigation behavior currently embedded in
`client/pages/MultiTurnReferences.tsx` so Reference Games, Ongoing Games, and Game
History share one replay experience.

## Dependencies

- Phase 01 contract.

## Existing code to reuse

- `MultiTurnReferences.tsx` URL query selection and arrow-key listener.
- Existing Previous/Next pager markup and disabled states.
- `useSearchParams` for reloadable, deep-linkable turn selection.
- `ScrabbleBoard` for rendering board snapshots.
- `shared/coordinates.ts` for coordinate conversion.

## New shared pieces

Create focused pieces rather than a large game hook:

```text
client/hooks/useTurnNavigation.ts
client/components/game/TurnPager.tsx
client/components/game/ReplayStateBanner.tsx
shared/game.ts
```

`useTurnNavigation` should expose:

- selected position;
- current/latest position;
- previous and next availability;
- `goPrevious`, `goNext`, and `goToCurrent`;
- keyboard handling with form-control exclusions.

`TurnPager` should render Previous, position text, and Next. It should not know
whether data came from Supabase or a local reference file.

## Current-state semantics

Support two modes:

```text
reference:      first turn → last turn
ongoing:        first turn → last turn → current state
completed:      first turn → last turn
```

For an ongoing game, the current state is not a saved turn yet. Selecting a
historical turn switches the page to read-only mode.

## UX contract

- Historical ongoing state shows **Return to current turn**.
- Completed replay shows **Go to latest turn** when not at the end.
- Historical action controls remain visible but disabled for layout stability.
- A status banner explains why controls are disabled.
- At the current ongoing state, the banner shows whose turn it is.
- Arrow keys are an enhancement; touch buttons are always available.

## Mobile requirements

- Pager has 44px minimum touch targets.
- Banner and return action fit within the board-width content column.
- Pager does not require a desktop sidebar.
- No horizontal page scrolling at 320px–390px widths.

## Acceptance criteria

- Reference navigation behavior remains unchanged after extraction.
- The same hook can navigate an in-memory test turn list.
- Historical mode is derived from state, not from page-specific CSS.
- Current and latest semantics are covered by unit tests.
- The component accepts labels so public Reference and private Game History
  can use the same code.

## Non-goals

- No Supabase calls.
- No game action submission.
- No route rename yet.
- No change to board editing behavior.
