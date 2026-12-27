# Screenshot game grouping

[game-groups.json](./game-groups.json) records the current grouping. Each group counts once when reporting game-level results. Groups are inferred from matching board coordinates and letters, screenshot opponents and successive board states. They are provisional where game IDs were not supplied. A shared opponent alone does not establish the same game.

## Current inventory

- 29 tracked pairs remain. Ten are development examples, 17 are historical evaluation examples and two are pending verification.
- The 27 tested positions represent 21 estimated games. Development examples cover five games and historical evaluation representatives cover 16 more.
- Pairs 31 and 36 remain pending as individual references. Verified later positions 40 and 38 represent their respective groups.
- Eleven repeated historical positions were removed from Git tracking and the active splits. Their local files are ignored and remain on disk. The group file retains their IDs for provenance.
- Development positions from the same game remain available because the existing template generator uses them. They count as one game per group.

The representative is a single retained position used for game-level reporting. The historical representative is generally the later verified position. Development groups use a retained development example. The game-level result describes those representatives only.

## Reproduce

Run `node scripts/count-screenshot-games.mjs --results` to count games and score representatives using the latest simulator results. Run without `--results` for the inventory alone.

The current result is 19/21 exact representative positions. The 27 tested positions score 24/27 exact in both assisted-review simulator runs. See [Release readiness](./RELEASE-READINESS.md) for limitations.

## Adding a pair

Add the image, JSON and wildcard labels using the numbered convention. Record its group in `game-groups.json`. If it is another turn of a known game, update that group and count it once. Keep a useful new development position when needed. For an independent release test, reserve a previously untouched game and record its provenance in the release manifest. The group file retains historical IDs so removed positions cannot be reused as fresh release data.

## Verified pair 37

The user supplied reference JSON with 71 board tiles, rack `UIULRRI`, and no assigned blanks. Saved in the historical holdout.

## Verified pair 38

The user supplied matching JSON for all 62 board tiles and rack `IXARENS`. The screenshot shows an assigned blank at `L3` = `N`, which the reference lists as a letter. It appears to be a later position in the same game as pair 36 against Martin R. Count them as one game. Pair 38 is the tested representative of this group.

## Verified pair 39

The user supplied matching JSON for all 62 board tiles, rack `NEENAUU`, and no assigned blanks. It appears to be a later position in the same game as pair 35 against Fazile. Pair 39 is the verified representative of this group.

## Verified pair 40

The user supplied reference JSON with 44 board tiles, rack `IQDUNRD`, and no assigned blanks. It contains all 35 tiles from pending pair 31 against Judor. Count them as one game and use pair 40 as the verified representative.

## Verified pair 41

The user supplied reference JSON with 45 board tiles, rack `OORSUDR`, and no assigned blanks. No matching earlier position was found in the retained dataset. It is recorded as a separate historical game.

## Verified pair 42

The user supplied matching JSON for all 54 board tiles and rack `VNUBRDH`. The screenshot shows an assigned blank at `E5` = `R`. It appears to be a later position in the same game as pairs 30 and 34 against Donnie2809. Pair 42 is the verified representative of this group.

## Verified pair 43

The user supplied reference JSON with 59 board tiles and rack `YINABEA`. The screenshot shows assigned blanks at `N12` = `N` and `J15` = `Y`, as in pair 29. Pair 43 contains all 55 tiles from pair 29 against Jen213ess. Count them as one game and use pair 43 as the verified representative.

## Verified pair 44

The user supplied reference JSON with 50 board tiles and rack `IEIENRD`. No assigned blanks are visible. Pair 44 contains all 44 tiles from pair 40 against Judor. Count them as one game and use pair 44 as the verified representative.

## Verified pair 45

The user supplied reference JSON with 72 board tiles and rack `NESEAIU`. The screenshot shows assigned blanks at `J4` = `L` and `J8` = `S`. Pair 45 contains all 62 tiles from pair 39 against Fazile. Count them as one game and use pair 45 as the verified representative.
