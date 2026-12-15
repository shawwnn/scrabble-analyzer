# Full Gameplay Reference

This directory stores move-by-move gameplay records extracted from the reference UI sessions used to guide the end product's UI, turn flow, and review experience.

Single-turn positions live in the sibling `single-turn/` directory. These multi-turn records preserve the played sequence and UI state. Reference photos remain in the conversation unless explicitly requested to be copied into the repository.

## Layout

```text
multi-turn/
├── full-game-001/
│   ├── game-record.md
│   └── game-data.json
├── GAME_CAPTURE_INSTRUCTIONS.md
└── README.md
```

## Conventions

- Use one folder per captured game, named `full-game-###`.
- Number moves in chronological turn order, starting at `1`.
- Record the actual played move as the primary entry; do not treat recommendation rows as played moves.
- Record the visible UI state alongside each move: screen title, player/opponent scores, bag count, rack, board placement, move score, rank, and displayed alternatives.
- Put good-play branches or either/or routes under the relevant move as analysis branches, clearly marked as not played.
- Keep uncertainty and questions in a short note under the move instead of guessing.
- The Multi-Turn References page is available at `/analyzer/references/multi-turn`; it navigates the JSON `turns` array and keeps the selected game and turn in the URL. The legacy `/analyzer/gameplay` route redirects there.

## UI-first move-record format

Use a compact record for each screenshot:

```text
GAME REVIEW · Turn 1 · You · JOINS · 40 pts
Score: You 40 — Opponent 0
Bag: 86
Board: JOINS placed vertically through the center
Visible rack: N I D J O S P
Displayed suggestions: Joins 40 (rank 1), Joins 40 (rank 2), Djins 30 (rank 3)
```

Classical expert notation can be added as a secondary layer, but the played move sequence is the primary reference.

## Coordinate reminder

The opening move must cover `H8`, but the center may contain any letter in the opening word. It is not always the middle letter. Record exact `A1–O15` coordinates from the source board; for example, the verified `JOINS` opening runs vertically `H4–H8`, with `S` on the center.
