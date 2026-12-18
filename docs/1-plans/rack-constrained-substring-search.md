# Exact sequence and future words

Status: implemented. The initial board-letter interpretation was replaced by
the bag-tile behavior below. The old `/api/analyze` exact-sequence filter remains
available for callers that used it, but the Results UI uses the future search.

## Rule

The typed sequence is literal, contiguous, and in order. It must be reserved
from exact nonblank letters on the current rack. Remaining rack tiles may be
used in any order or left unused. Rack blanks can supply other letters.
The input hint shows a valid two-letter example from the current rack and
selected dictionaries (for example, `JO` or `ZO`). It updates with analysis
of a new rack and does not enter or search that example automatically. Equal
scoring examples keep the rack's letter order.

The Bag tiles selector means **up to** zero through five additional physical
tiles from the available bag inventory. The search checks the entire selected
dictionary and respects each tile's remaining count. A bag blank can stand for
any letter. The added tiles can appear before, after, or around the sequence.
They do not change the real rack or game state. A seven-tile rack can search
words of up to twelve letters. Longer words are a future enhancement.

Example: rack `BIDEDE`, sequence `BIDE`, Bag tiles `2`.
`ABIDER` is found when `A` and `R` are available in the bag: `A + BIDE + R`.
The extra rack `D` and `E` may remain unused. `ABIDE` is also eligible because
the selector is an upper bound. `BRIDE` is not eligible: it lacks `BIDE`.

## Results and inventory

Future words are dictionary possibilities, shown separately from scored,
playable moves. They have no board placement, preview, or score. Each result
shows the physical bag tiles required. A word needing no bag tiles says
“Rack only.” Search results can be sorted by length or alphabetically and
paged. The current board move list, score filters, target filters, preview,
and game actions retain their existing behavior.

Manual Board and Analysis Results derive available tiles by subtracting the
visible board and rack from the standard tile distribution. Manual Board uses
the current editor rack for validation and search. Ongoing Game uses
its persisted unseen tile inventory, which can include tiles hidden on an
opponent's rack; a result is therefore a possibility, not a guaranteed draw.
When the game confirms the bag is empty, no extra tiles are available.

## Implementation phases

1. Search: reserve the sequence, traverse dictionary words up to twelve letters,
   use remaining rack tiles first, and check deficits against bag counts.
2. Mobile UI: keep sequence, Bag tiles, and Search in one row; hide the long
   explanatory clue; show future words in a distinct result list.
3. Tablet and desktop: use the same component with a wider layout and clue.
4. Regression: preserve playable moves, manual previews, ongoing turns, and
   existing filters; update the board action map and verify build and tests.
