# Independent screenshot holdouts

Pairs 6, 7 and 10 follow the same root-level filename convention as the development pairs. `splits.json` reserves them for evaluation. Do not select templates, tune color thresholds, or tune letter confidence cutoffs with them. `wildcards.json` records assigned board blanks separately from the user's direct board/rack JSON.

| Pair | Source | Board tiles | Rack | Assigned blanks | First fixed-detector result |
| --- | --- | ---: | --- | --- | --- |
| 6 | User-provided 588 × 1280 JPEG and direct JSON, 2026-12-17 | 6 | `SOASWYI` | None visible | Geometry found; 6/6 occupied cells and 6/6 board letters correct; 0 uncertain |
| 7 | User-provided 588 × 1280 JPEG and direct JSON, 2026-12-17 | 52 | `CATNLOY` | `I8` displays `N` | First run: geometry failed because `H15` covers the bottom-center red marker. After the corner-marker refinement: 52/52 occupancy correct; 46/52 letters accepted correctly, 6 unknown, 0 wrong accepted. |
| 10 | User-provided JPEG and verified direct JSON | 38 | `GIRFECO` | `I8` displays `D`, `G10` displays `M` | Geometry found seven rack slots; occupancy matched all 225 cells. The 26-template trial read 36/38 letters correctly, 2 unknown and 0 wrong accepted. |

Pair 6's rack contains `W` and `Y`, but its board does not. Pair 7 has `J` and `W` on the board and `Y` on the rack. None of these holdout tiles may be used to select or tune board templates. Rack and assigned-blank recognition have not run on either holdout. Keep both pairs frozen when evaluating future recognizer changes; report the original first-run result separately from any later result.

For pair 7, the six uncertain board letters are `D4 Q`, `C5 P`, `J6 J`, `H7 W`, `E11 O`, and `I13 O`. Four had their correct letter as the nearest template but did not clear the fixed confidence margin; `J` and `W` had no development-board template. The initial geometry failure is retained as evidence of the original A2 limitation, even though a focused refinement fixed it.

Development pair 8 later supplied a `J` template at `H5`. With the same confidence thresholds, pair 7 then read 47/52 correctly, five unknown, and zero wrong accepted. Pair 9 subsequently supplied `W` at `E12` and `Y` at `L4` from development data. The 26-template trial still reads pair 6 at 6/6 and pair 7 at 47/52, with five unknown on pair 7 and zero wrong accepted. Neither pair 8 nor pair 9 counts toward the ten planned holdouts. Rack and blank recognition remain unmeasured.

## Verified pair 10

The user's direct answer matched the transcription after normalizing lowercase `d` and `m` to uppercase letters and recording their coordinates as assigned blanks. Pair 10 remains excluded from template selection and threshold tuning. The unknowns in the unchanged trial were `I3 O` and `E15 G`. Rack and blank recognition remain unmeasured.

## Pairs 20 and 21

These screenshots show successive positions against Jen213ess. Keep both in the holdout set and count them as one game when measuring independence.

## Pair 22

The screenshot transcription matched the user's verified JSON on all 60 board tiles, all seven rack positions (`LD?ANUN`), and the assigned blank at `H3` displaying `N`. Pair 22 shares all 35 tiles from pair 15 and shows a later position against Jazmine. Count them as one game when measuring independence. The manual transcription comparison does not measure the automated recognizer.

## Pair 23

The transcription matched the user's verified JSON on all 84 board tiles, seven rack positions (`ERINAWO`), and both assigned blanks (`D10` = `R`, `D14` = `S`). Pair 23 shares all 40 tiles from pair 17 and belongs to the same game as pairs 2–4 and 17. It is a development pair and is grouped with those screenshots for game holdout evaluation.

## Pending pair 25

The screenshot was transcribed for review. The draft has 66 board tiles, rack `EBIURAW`, and assigned blanks `I8` = `D` and `G10` = `M`. It shares all 38 tiles with holdout pair 10. Keep it out of evaluation until the user verifies the JSON, then move it from `pending` to `holdout` and count both as one game.

## Verified pair 26

The user supplied the reference JSON. The initial transcription omitted `K14–N14` (`BIER`); these tiles were added. The verified position has 92 board tiles, rack `NBSIPOO`, and assigned blanks `I8` = `D` and `G10` = `M`. Pair 26 contains all tiles from pair 25 and appears to show a later position in the same game. Count them as one game when measuring independence.

## Verified pair 27

The user supplied the reference JSON. It matches the transcription on all 74 board tiles, rack `ZYMPODB`, and assigned blanks `H3` = `N` and `H10` = `S`.

Pair 27 contains all 60 tiles from pair 22 and all 35 from pair 15. These screenshots appear to show successive positions in the same game against Jazmine. Count them as one game when measuring independence.

## Verified pair 28

The screenshot transcription contains 49 board tiles, rack `APILNMN` and no visible assigned blanks. The user supplied matching JSON for all 49 board tiles, the rack and the empty wildcard map. Pair 28 contains all six tiles from pair 1 and shows the same opponent. Count them as one game.

## Verified pair 29

The draft contains the screenshot transcription and rack `IYNADAE`. Assigned blanks appear at `N12` = `N` and `J15` = `Y`. The user supplied matching JSON for all 55 tiles, the rack and both assigned blanks. The opponent matches earlier pairs 20 and 21; verify game independence before counting it.

## Verified pair 30

The user supplied matching JSON for all five board tiles, rack `REAELSO`, and no assigned blanks.

## Pending pair 31

The screenshot transcription has 35 board tiles, rack `IUDAHNA`, and no visible assigned blanks. Keep it pending until the user verifies the JSON.

## Verified pair 32

The user supplied matching JSON for all 66 board tiles, rack `EBOIUEF`, and the assigned blank `G11` = `E`.

## Verified pair 33

The user supplied the reference JSON. The initial transcription included an extra `N` at `H5`, which was removed. The verified position has 77 board tiles, rack `LWITVSO`, and an assigned blank at `L7` = `U`.

## Verified pair 34

The user supplied matching JSON for all 15 board tiles, rack `AZE?ING` (an unassigned blank in slot 4), and no assigned board blanks. It appears to show a later position in the game from pair 30 against Donnie2809. Count them as one game.

## Verified pair 35

The user supplied matching JSON for all 54 board tiles, rack `UNELING`, and no assigned blanks.

## Pending pair 36

The screenshot transcription has 56 board tiles, rack `XARZENH`, and an assigned blank at `L3` = `N`. Keep it pending until the user verifies the JSON.
