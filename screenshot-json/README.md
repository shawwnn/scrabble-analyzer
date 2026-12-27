# Screenshot-to-JSON examples

The numbered JPEG and JSON pairs are local evaluation fixtures. The active split is in [splits.json](./splits.json), assigned blanks are in [wildcards.json](./wildcards.json), and game grouping is in [game-groups.json](./game-groups.json).

Board keys run from A1 to O15. Values are displayed letters. Rack text preserves left-to-right order, with `?` for an unassigned blank. Assigned board blanks retain their displayed letter and have zero tile points.

## Current results

The retained dataset has 25 pairs, including two pending pairs. The 23 tested positions cover 18 estimated games. The simulator read 20/23 positions exactly and 15/18 game representatives exactly. See [Release readiness](./RELEASE-READINESS.md) for limitations.

Repeated historical positions were untracked from Git and remain locally ignored. Development examples are retained for template reproducibility. See [game grouping](./HOLDOUT.md).

## Commands

```bash
node scripts/count-screenshot-games.mjs --results
node scripts/screenshot-candidate.mjs
node --experimental-strip-types scripts/benchmark-screenshot-scanner.mjs development hybrid
node --experimental-strip-types scripts/benchmark-screenshot-scanner.mjs holdout hybrid
pnpm exec vitest --run screenshot-json
```

The desktop benchmark requires Node 24, Python 3 and Pillow. The production simulator harness runs with `node scripts/ios-screenshot-check/server.mjs`. Open the printed local URL in Simulator Safari.

The [roadmap](./ROADMAP.md) and [Plan B report](./PLAN-B-REPORT.md) preserve earlier experiments. Their historical pair counts refer to the original dataset.
