# Endgame simulation fixtures

Each game was generated from a shuffled standard 100-tile set using a seeded random generator and legal NWL2023 moves. Moves favor high scores with seeded variation. Before the snapshot, the generator limits move size near seven tiles so the bag reaches exactly seven. These are simulated games and the PNGs are browser captures of a custom rendering of the saved positions.

| Game | Seed | Snapshot turn | Next player | Active rack |
| --- | --- | --- | --- | --- |
| [1](game-1.json) | 4102 | 25 | User | NNIMEYE |
| [2](game-2.json) | 4103 | 22 | Opponent | RGOSRDO |
| [3](game-3.json) | 4104 | 27 | User | UUICNGE |

Each snapshot has seven physical bag tiles, seven tiles on each rack, and 14 unseen tiles from the user's perspective. The JSON includes zero-based board coordinates, human coordinates, tile IDs, both racks, bag order, initial deal, and the turn history. Each turn records placements, draws, bag counts before and after, and resulting rack and unseen counts. The history continues through bag exhaustion and several subsequent turns.

Screenshots are available in [game 1](game-1.png), [game 2](game-2.png), and [game 3](game-3.png). The corresponding HTML files contain the screenshot rendering. Both racks are known to the simulator for verification.

From the repository root, run `node --import tsx scripts/verify-endgame-fixtures.ts` to replay and verify the saved data. Run `node --import tsx scripts/simulate-endgame-fixtures.ts` to regenerate the JSON and HTML. PNG capture requires a browser and is a separate step.
