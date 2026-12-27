# Screenshot recognition — Plan B report

This report preserves earlier experiments. Some repeated inputs are no longer tracked. See [Release readiness](./RELEASE-READINESS.md) for the current dataset and results.

The latest results and remaining limitations are in the [Safari follow-up](./PLAN-B-SAFARI-FOLLOWUP.md). The production fallback now uses JavaScript markers. The sections below record earlier experiments.

The [iPhone Simulator report](./IOS-SIMULATOR-REPORT.md) records the 2026-12-27 Safari run, including two repeated page crashes and the remaining recognition differences. Physical iPhone performance remains unmeasured.

## Rack investigation and readiness — 2026-12-27

The current historical split contains 21 pairs. The native-first hybrid scored **19/21 exact**. All 21 scans had review flags. Pair 24 misread the last rack tile as J instead of I, and flagged it. Pair 32 had the correct letters and rack but falsely marked O15 as a wildcard. The latter also had a letter review flag at O15. These are historical observations.

The development-only leave-one-game-group-out experiment in `scripts/evaluate-rack-templates.mjs` compared a two-template cap, all rack templates and normalized masks. The groups use shared board tiles as a heuristic. The first two variants each read 67/70 rack letters and 7/10 complete racks. They flagged 17 and 12 letters respectively, with zero wrong accepted letters. Normalization read 66/70 and 6/10 racks.

A subsequent historical comparison of the expanded templates fixed pair 24 but regressed pair 29. Overall exact accuracy did not improve, so the production templates were retained. Do not tune against the historical set. Investigate blank detection and rack I/J with new development games.

The release manifest still has zero registered independent games. Pair 31 remains unverified. No connected iPhone or device utility was available in this environment. Automatic submission remains disabled.

## Pair 28 verification — 2026-12-26

The user supplied matching JSON for all 49 board tiles, rack `APILNMN` and no assigned blanks. Pair 28 was moved to the historical holdout. It contains all six tiles from pair 1 against the same opponent, so it counts as the same game.

With 17 historical pairs, native scored 14/17 exact, hybrid 16/17 and OpenCV on every image 17/17. Hybrid still had one rack mismatch and all 17 scans were flagged. These results remain unsuitable for the independent release gate.

## Previous release check — 2026-12-26

Pair 27 was verified and added to the historical holdout after the first report. It shares a game with pairs 15 and 22. The current split has 10 development pairs, 16 historical pairs and one pending pair (25).

| Method | Historical exact | Geometry failures |
| --- | ---: | ---: |
| Native | 13/16 | 2 |
| Hybrid | 15/16 | 0 |
| OpenCV on every image | 16/16 | 0 |

The hybrid used OpenCV twice and had one rack mismatch. All 16 hybrid scans were flagged. These results do not pass the independent release gate. The Mac environment had no detected USB iPhone, Xcode device utility or connected mobile testing tool. Actual iPhone performance and memory remain unmeasured.

The review screen now shows local decode time, worker round-trip time, total scan time and geometry method under **Scan diagnostics**. The worker time includes startup and any fallback download. No device data is sent to a server.

## Independent release check

The release manifest is intentionally empty. Add fresh, verified pairs to the existing numbered file convention and move their IDs into a `release` array in `splits.json`. Remove those IDs from `pending` when verified. In `release-manifest.json`, add one entry per pair with `pairId`, `gameId`, `verified: true`, `untouched: true` and a `provenance` description. Reuse the same game ID for successive positions from one game. The manifest requires at least 10 distinct games.

Freeze the scanner and dataset before running the release check. Record the output of these commands in `scannerSha256` and `datasetSha256` respectively.

```sh
node scripts/screenshot-release-manifest.mjs
node scripts/screenshot-release-manifest.mjs --dataset-fingerprint
node --experimental-strip-types scripts/benchmark-screenshot-scanner.mjs release hybrid
```

The check rejects missing attestations, overlapping splits, fewer than 10 game IDs and changed fingerprints. It cannot establish whether game IDs or provenance are truthful. Verify independence manually. The accuracy gate requires every raw position to match and no unflagged errors. A passing accuracy check still requires the iPhone check below and an explicit release decision. Do not tune against the release set after viewing its results.

## iPhone verification

Use a real iPhone with Safari and the production build on a trusted network or an authorized preview. Open **Scan diagnostics** after each scan. Record the device model, iOS version, geometry method, working dimensions, decode time, worker time and total time. Run a cold scan with an uncached OpenCV fallback and warm scans with varied screenshot sizes, short racks, blanks and crowded boards. Compare total scan time with the 3-second target. Check correction behavior and whether Safari reloads or closes the tab under repeated scans.

For remote inspection, enable Web Inspector under Settings → Apps → Safari → Advanced, connect the iPhone to the Mac and trust it if prompted. Select the page from Safari's Develop menu. Use the available memory instrumentation for peak usage and record the method. The app does not report a reliable peak-memory value. [Apple's iOS inspection guide](https://developer.apple.com/documentation/safari-developer-tools/inspecting-ios).

## Result

Plan B's **native-first OpenCV geometry fallback** is implemented in the browser worker. It recovered the two screenshots for which native geometry failed. Keep the fallback available for review, with automatic submission disabled. The release gate remains open.

The comparison below records the earlier split snapshot on 2026-12-26. It contains 10 development pairs, 15 historical holdout pairs and two pending pairs (25 and 27). Pair 26 was added to the historical holdout during this work. Pair 27 was added as pending after the comparison and was not scored. Pairs from the same game and earlier exposure mean these are not independent release results.

## Exact positions

An exact position includes every occupied coordinate, letter, assigned blank and rack slot in order. The scanner's best guesses are scored even when flagged. A failed localization counts as a failed position. These are raw results before user correction.

| Method | Development exact | Historical exact | Historical board exact | Historical rack exact | Historical failures |
| --- | ---: | ---: | ---: | ---: | --- |
| Plan A native | 9/10 | 12/15 | 13/15 | 12/15 | 2 geometry, 1 rack mismatch |
| Plan B hybrid, native first | 9/10 | 14/15 | 15/15 | 14/15 | 1 rack mismatch |
| OpenCV geometry on every image | 8/10 | 15/15 | 15/15 | 15/15 | 0 on historical set |

The earlier 14-pair historical run was 11/14 for native and 13/14 for hybrid. Pair 26 accounts for the additional exact result. Pair 17's reference appears to omit A15 and B15 visible in the screenshot, which also affects the development score. The reference was not changed.

The hybrid used native geometry on 13 historical pairs and OpenCV on two. No historical hybrid scan was unflagged, so zero unflagged errors provides no evidence that unattended submission is safe. OpenCV on every image performed worse on development and incurs the large download for every scan. Retain native-first routing.

## B1 — geometry

`client/lib/screenshot-scanner/opencv-geometry.ts` builds a red-pixel mask and uses OpenCV connected components to locate premium-square markers. It fits the known 15 × 15 marker pattern and rejects ambiguous fits. The existing rack locator, occupancy detector, template matcher and blank detector remain in use. `scan-hybrid.ts` invokes OpenCV only when native board or rack location fails. `scan-worker.ts` runs recognition off the UI thread.

The fallback still depends on visible red markers and the supported portrait layout. It cannot recover every cropped or redesigned board. It does not independently solve letter or rack classification.

The production client build emitted an OpenCV chunk of approximately 15.5 MB uncompressed and 3.9 MB gzip, loaded only on fallback. The build also emitted browser externalization warnings for Node modules. A local headless Chrome worker check successfully scanned pair 1 through native geometry and pairs 11 and 13 through OpenCV. iPhone behavior remains unmeasured.

On the development machine, the hybrid historical run took up to about 559 ms after image decoding, including cold OpenCV initialization. The native-only historical run took up to about 77 ms. These timings exclude image decoding, browser worker startup, network download and move analysis. They are not an iPhone latency or memory measurement.

## B2 — glyph OCR trial

The optional `scripts/benchmark-screenshot-ocr.mjs` trial used Tesseract.js 6.0.1, English best-int data, single-character mode, an A–Z whitelist and a confidence cutoff of 80. It enlarged the same extracted masks used by the template matcher. Board coordinates and occupancy came from labels for this glyph-only comparison, and blank status was outside the trial.

| Development glyphs | Tesseract correct | Template scanner correct |
| --- | ---: | ---: |
| Board letters | 281/391 | 391/391 |
| Rack letters | 53/70 | 70/70 |

Tesseract accepted three wrong glyphs at the chosen cutoff and produced zero fully correct glyph positions out of 10. The template figures count best guesses at labeled coordinates, including flagged guesses, and are development-set results. They do not include extra occupied squares. The OCR experiment was rejected at the development gate. Tesseract and its language data are not production dependencies.

## Reproduce

Run from the repository root with Node 24, Python 3 and Pillow.

```sh
node --experimental-strip-types scripts/benchmark-screenshot-scanner.mjs development native
node --experimental-strip-types scripts/benchmark-screenshot-scanner.mjs development hybrid
node --experimental-strip-types scripts/benchmark-screenshot-scanner.mjs development opencv
node --experimental-strip-types scripts/benchmark-screenshot-scanner.mjs holdout native
node --experimental-strip-types scripts/benchmark-screenshot-scanner.mjs holdout hybrid
node --experimental-strip-types scripts/benchmark-screenshot-scanner.mjs holdout opencv
```

The OCR experiment can be reproduced using a temporary directory.

```sh
OCR_ROOT=$(mktemp -d)
npm install --prefix "$OCR_ROOT" --no-audit --no-fund tesseract.js@6.0.1 @tesseract.js-data/eng@1.0.0
OCR_MODULE_ROOT="$OCR_ROOT" node --experimental-strip-types scripts/benchmark-screenshot-ocr.mjs development
```

The browser worker and client build passed type checking and a production build. The local Chrome check covers worker execution, including the fallback, and does not cover a real iPhone.

## Release decision

Keep `SCANNER_RELEASE_VALIDATED` false. The review page requires confirmation and resolves flagged tiles before analysis. Collect at least 10 fresh, independently verified games with varied rack lengths, blanks, crowded boards and score bubbles. Freeze the scanner before evaluating the release set. Measure exact positions, unflagged errors, correction rate, cold download time and peak memory on an iPhone. The gate is 100% exact raw positions on that independent set, with no unflagged errors.

Consider Plan C only if the local approach fails its gate. Any Gemini upload requires explicit consent, a board/rack crop and available free quota.

## Library references

- [OpenCV.js package and initialization](https://techstark.github.io/opencv-js/)
- [OpenCV.js package metadata](https://www.npmjs.com/package/@techstark/opencv-js)
- [Tesseract.js local installation](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md)
- [Tesseract.js examples](https://github.com/naptha/tesseract.js/blob/master/docs/examples.md)
