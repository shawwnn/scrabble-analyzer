# Screenshot dataset and independence audit

## Where to look

| Source | Location | How it can help |
| --- | --- | --- |
| Numbered screenshot pairs | [Game groups](./game-groups.json), [splits](./splits.json), [wildcards](./wildcards.json), [example image](./23-board-rack-screenshot.jpg), [example JSON](./23-board-rack-json.json) | Main regression set for the supported Scrabble GO layout. Count successive positions from one game once. |
| Endgame example | [Original photo](../docs/images/endgame-calculator/photo-1.jpg), [example notes](../docs/1-plans/endgame-calculator.md) | The photo is byte-for-byte identical to pair 23. Use the notes for score and bag context. It adds no new screenshot. |
| Simulated endgames | [Fixture index](../docs/edge/endgame-fixtures/README.md), [game 1 JSON](../docs/edge/endgame-fixtures/game-1.json), [game 1 image](../docs/edge/endgame-fixtures/game-1.png), [game 2](../docs/edge/endgame-fixtures/game-2.json), [game 3](../docs/edge/endgame-fixtures/game-3.json) | Three seeded games with known racks, bag order and turns. Useful for adapter, blank and replay tests. The PNGs use a custom rendering and do not count as real Scrabble GO screenshots. |
| Single-turn references | [Directory](../server/gameplay-references/single-turn/), [example](../server/gameplay-references/single-turn/foresight-um-i8-board.json), [index](../server/gameplay-references/README.md) | 46 JSON positions, 41 with nonempty boards, in the inspected checkout. Useful for coordinate, rack and validation tests. No matching screenshots were found there. |
| Full game | [Game JSON](../server/gameplay-references/multi-turn/full-game-001/game-data.json), [record](../server/gameplay-references/multi-turn/full-game-001/game-record.md) | One 23-turn record for continuity tests. No paired screenshots were found. |
| Older vision fixtures | [Historical directory at commit 060db7f](https://github.com/shawwnn/scrabble-analyzer/tree/060db7fbcb37ef0643c53382fd101a775713c8c0/tests/fixtures/vision), [expected labels](https://github.com/shawwnn/scrabble-analyzer/blob/060db7fbcb37ef0643c53382fd101a775713c8c0/tests/fixtures/vision/expected.json), [old OCR plan](https://github.com/shawwnn/scrabble-analyzer/blob/060db7fbcb37ef0643c53382fd101a775713c8c0/docs/vision-ocr-implementation-plan.md) | Three user-provided cropped images with labels on an older feature branch. The old OCR work used them for tuning. They could test a future cropped-image mode. |
| App screenshots | [Portfolio](../portfolio-screenshots/PORTFOLIO-PHOTOS/), [mobile audit](../docs/images/manual-board-mobile-audit/), [inspection](../docs/3-inspections/foresight-vercel/) | App UI and inspection images. Useful for visual UI review, with a different layout from Scrabble GO. |

The search covered repository image files, reference JSON and image paths in
local Git history. The three historical vision images were read from Git into
a temporary directory. The current native and hybrid scanners rejected all
three because they could not locate a reliable full board in the cropped
layout. The old labels also contain a blank-tile assumption needing confirmation.
No historical files were restored to the active dataset.

## Which work to do first

1. Use the numbered pairs for scanner regression checks. Pair 39 belongs to the
   same estimated game as 35, so it adds a position rather than a game. Its
   saved JSON is in [pair 39](./39-board-rack-json.json) with the
   [screenshot](./39-board-rack-screenshot.jpg). Pairs 39 and 40 are included in the refreshed assisted simulator report. Pair 40 represents the group containing pending pair 31.
2. Use the single-turn JSON and simulated endgames to test conversion,
   coordinates, blanks and continuity. Keep those tests separate from real
   screenshot accuracy measurements.
3. Consider cropped-image support only if that layout matters to users.
   The historical images can serve as regression examples after their labels
   are checked.
4. Reserve verified, distinct real games for release evaluation. Freeze the
   scanner before measuring them and record their provenance in the
   [release manifest](./release-manifest.json).

## Independence and limits

The [earlier simulator results](./ios-simulator-results-after.json) and
[Safari follow-up](./PLAN-B-SAFARI-FOLLOWUP.md) document exposure to historical
positions. Several failures influenced scanner changes. The historical games
are useful for regression testing, with no documented independent attestation.

Pairs 37 and 38 arrived after scanner commit `d1be654` in repository history.
Local simulator runs on the frozen candidate found both exact. Pair 38 shares
all 56 board tiles with pending pair 36. Confirm whether either game was used
for tuning outside the repository before treating it as independent. Their
results have been viewed, so they cannot be presented as still-blind tests.
Pair 39 is related to historical pair 35 and does not add an independent game. Pair 40 is related to pending pair 31 and also adds no distinct game.

The release manifest has no attested games. A frozen-candidate evaluation could
consider 37 and 38 after provenance confirmation, with eight additional distinct
games if both qualify. A strictly blind release evaluation needs ten games
whose results have not been viewed. Release approval remains pending.
