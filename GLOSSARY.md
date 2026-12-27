# Scrabble Analyzer

The language of Scrabble positions and their recognition from screenshots.

## Language

**Raw scan**:
The board, rack and assigned wildcards recognized from a screenshot before any user corrections.
_Avoid_: Verified scan

**Reviewed scan**:
A **Raw scan** whose board, rack and assigned wildcards the user has confirmed, with any corrections applied.
_Avoid_: Raw scan

**Assigned wildcard**:
A played tile that displays a chosen letter and has zero tile value.
_Avoid_: Regular letter tile

**Single-Turn Reference**:
A saved board and rack position for one turn. Its reference review status is separate from confirmation of a screenshot scan.
