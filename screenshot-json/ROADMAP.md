# Screenshot-to-JSON analyzer roadmap

Current inventory and game-level results are in [Release readiness](./RELEASE-READINESS.md) and [game grouping](./HOLDOUT.md). Earlier counts below are historical.

The current decision and execution checklist are in [Release readiness](./RELEASE-READINESS.md). Plan B is frozen for independent testing. The latest simulator runs scored 24/27 exact positions, with 19/21 exact game representatives. Automatic submission remains disabled.

Status: Plan B's native-first OpenCV geometry fallback is implemented for the review flow. Automatic submission remains disabled. See [Plan B report](PLAN-B-REPORT.md) for measurements and reproduction instructions.

## Latest investigation — 2026-12-27

The hybrid scored 19/21 exact historical positions. Pair 24 had a flagged rack I/J mismatch. Pair 32 had a false wildcard at O15. An expanded rack-template trial did not improve total historical accuracy, so the original templates remain. See [the investigation](PLAN-B-REPORT.md) for development-only cross-validation.

The release manifest remains empty. Verify pending pair 31, collect fresh independent games and measure a real iPhone before enabling automatic submission.

## Current results — 2026-12-26

The current split has 10 development pairs, 17 historical holdout pairs and one pending pair (25). Pairs 26–28 were added during the comparison. Pending pairs are excluded. Related games and previous exposure prevent the historical set from serving as the independent release set.

| Method | Development exact | Historical exact |
| --- | ---: | ---: |
| Plan A native | 9/10 | 14/17 |
| Plan B hybrid | 9/10 | 16/17 |
| OpenCV geometry on every image | 8/10 | 17/17 |

The hybrid recovered both native geometry failures. One rack mismatch remains. All historical hybrid scans were flagged. The Tesseract glyph trial performed poorly on development and was rejected. The screenshot stays on the device and the user reviews the position before sending board and rack JSON to the move engine.

## Next phase

Keep `SCANNER_RELEASE_VALIDATED` false. Gather at least 10 fresh independent games and measure the frozen scanner on them using the release manifest and fingerprint check described in the Plan B report. Verify cold download, latency and memory on an iPhone. The release gate remains 100% exact raw positions with no unflagged errors. Consider consent-based Plan C only if the local approach fails.

## Reproduce

Run `node --experimental-strip-types scripts/benchmark-screenshot-scanner.mjs development hybrid` or use `holdout` and `native`, `hybrid` or `opencv` as arguments. The benchmark requires Node 24, Python 3 and Pillow. The [Plan B report](PLAN-B-REPORT.md) includes the optional OCR experiment. Templates are generated only from development fixtures.

## Goal and boundary

**Input:** a portrait Scrabble GO screenshot with the full 15 × 15 board and the player's rack visible. Version 1 supports this layout across phone sizes, including racks with fewer than seven tiles near the end of a game. Reject cropped images missing the board or rack and layouts from other apps.

**Output:** the user's verified JSON format: a map from `A1`–`O15` coordinates to displayed letters and a rack string in left-to-right order. An assigned board wildcard keeps its displayed letter and has zero tile points; an unassigned rack wildcard is `?`. The reference JSON files contain only letters and rack text, so `wildcards.json` is the separate label source for assigned blanks. The app adapter may express an assigned blank as `{ "letter": "R", "blank": true }` without changing the original reference JSON.

**Product flow:** screenshot → recognition → editable board and rack review → JSON validation → existing move analyzer. Resolve flags and confirm the position before analysis. Automatic submission of unflagged scans is reserved for a release that passes the independent gate. Reject images whose board geometry cannot be located reliably.

Keep the screenshot in app memory only while the scanner or correction screen is open. Clear the image and its preview when the user leaves that flow. Keep the recognized board and rack for analysis and allow the user to save the JSON. Google’s handling of any permitted upload follows its own terms.

**Out of scope for the first release:** physical board photographs, other Scrabble apps, unknown themes, incomplete boards or racks, background video recognition, and model training. These can be evaluated after the first supported screenshot style works.

## Historical research and constraints

- The dataset has ten user-verified pairs. Seven development pairs contain 233 occupied board labels, 49 rack labels, and ten assigned-wildcard observations. Three additional pairs are frozen holdouts. Pairs 2–4 are successive states of one game, so the effective variety is smaller than the number of screenshots. This is enough to expose basic failures, not to establish a 99.5% recognition rate.
- The screenshots share a regular board and rack layout. This makes deterministic 15 × 15 cell mapping and local visual classification plausible, but board localization, occlusion, and letter recognition still need measurement.
- Before Plan A, the app uploaded base64 screenshots to Gemini through `POST /api/analyze-image`, validates the response shape, immediately analyzes moves, and opens results. Its OCR tests use prepared JSON rather than live screenshots. Structural JSON validation cannot detect a plausible wrong letter or missing blank flag. See `server/routes/analyze.ts`, `server/routes/ocr-validation.test.ts`, and `client/hooks/useAnalyzerProcessing.ts`.
- The app currently accepts files up to 10 MB before base64 upload (`client/lib/analyzer-upload.ts` and `client/lib/image-analyze-api.ts`). Vercel's standard function request body limit is 4.5 MB; the newer 20 MiB beta requires eligible paid configuration. The research images are small, but the current upload allowance can exceed the production request limit. Browser-side recognition would send board JSON instead of the image. [Vercel function limits](https://vercel.com/docs/functions/limitations), [large request beta](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib).
- The earlier “500 MB RAM” premise appears to mix different limits. Vercel lists 2 GB of Hobby function memory, a standard 250 MB Node.js function bundle limit, and a 500 MB Python bundle limit. A 5 GB large-function beta exists but is unnecessary for this browser-first plan. The actual project settings and deployed bundle size still need checking before a deployment decision. [Vercel function limits](https://vercel.com/docs/functions/limitations), [large-function beta](https://vercel.com/changelog/vercel-functions-can-now-be-up-to-5-gb-in-package-size).

## Decision ladder

| Plan | Stack | What it tries | Added cost and weight | When to move on |
| --- | --- | --- | --- | --- |
| **A — native browser recognition** | TypeScript, Canvas pixel data, small local letter templates, existing Zod/JSON code | Locate board and rack; map 225 cells; detect occupied tiles; classify letters and assigned blanks | No vision API fee; minimal new dependencies | A measured geometry, occupancy, glyph, blank, or iPhone performance gate fails after one targeted refinement |
| **B — selective browser CV/OCR** | Keep A's coordinates and evaluator; add OpenCV.js only for geometry failures or Tesseract.js only for glyph failures | Replace the failing stage rather than the entire pipeline | No vision API fee; larger download and device memory, to be measured | The selected library still produces unflagged wrong tiles or unacceptable iPhone load/time |
| **C — optional free Gemini recognition** | Existing server Gemini integration, strict JSON validation, and a review step for flagged scans | Try Gemini on images where A and B fail, with permission before upload | Free quota is limited; uploads have privacy, latency, and payload considerations | Free quota is unavailable or accuracy, latency, or privacy conditions fail; use assisted capture |

Plan C is optional and uses only available free quota. Ask permission before each upload. Send only the board and rack, excluding player names, profile pictures and ads. If free quota is unavailable, let the user correct the board and rack manually. The current Gemini route is an implementation starting point, not evidence of live screenshot accuracy.

Canvas pixel reads are widely supported in browsers. OpenCV.js supports browser image processing, while Tesseract.js runs OCR in a browser worker; neither is evidence of accuracy on these particular tiles. [Canvas pixel API](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/getImageData), [OpenCV.js usage](https://docs.opencv.org/4.x/d0/d84/tutorial_js_usage.html), [Tesseract.js](https://github.com/naptha/tesseract.js/blob/master/README.md).

## Systems and handoffs

| System | Responsibility | Shared or plan-specific |
| --- | --- | --- |
| Fixture evaluator | Read the numbered image/JSON pairs and wildcard labels; report errors by square and rack slot | Shared by A, B, and C |
| Image recognizer | Return candidate board letters, rack letters, blank flags, and uncertainty without calling the move engine | A, B, or C |
| Review screen | Show the image beside an editable board and rack when any tile is flagged; require confirmation of corrections | Shared by A, B, and C |
| JSON adapter | Preserve the user's coordinate-map output and convert assigned blanks to the existing `BoardTileInput[]` shape | Shared by A, B, and C |
| Move engine | Analyze a valid scan automatically when no tiles are flagged, or analyze the confirmed corrections through `/api/analyze` | Existing system |

The recognizer result should contain a candidate for each occupied cell, its source method, and an explicit `unknown` state for ambiguous cells. A similarity score is a ranking signal, not a calibrated probability. Neither a dictionary word nor a high move score may change what the image reader saw.

## Shared foundation — build once

Implementation status: S1–S3 are complete as a fixture loader, evaluator, and isolated visual lab. The split manifest lists 10 development pairs, 14 holdout pairs, and one pending pair. The evaluator detects occupancy, letter, blank, and rack errors. The lab serves independently from the production app and has an automatically located grid with a manual debugging override. S4 still requires a frozen, independent release set with documented provenance.

| Phase | Implementation slice | Deliverable and check |
| --- | --- | --- |
| **S1. Fixture loader** | Read the numbered screenshots, direct JSON files, and `wildcards.json` without copying them into the production SPA or function bundle. Validate coordinates, rack order, duplicates, and assigned blank locations. | Development and holdout pairs validate. Pending pairs stay outside evaluation until verified. |
| **S2. Evaluator** | Compare 225 board cells per image, rack slots, and blank flags. Report missing, extra, wrong-letter, wrong-blank, and wrong-rack errors separately. Verify it catches deliberately altered labels. | A deterministic report for each pair and an aggregate report. |
| **S3. Visual lab** | Show the source screenshot, grid overlay, cell crops, candidate JSON, and coordinate-level errors in an isolated development page or tool. Keep this out of the shipping analyzer route. | A failed square can be inspected without reading logs or guessing at coordinates. |
| **S4. Holdout set** | Select at least ten verified screenshot/direct-JSON pairs from independent games and supported screen sizes. Existing pairs qualify if their games have not influenced tuning or development. Collect more if needed. Include blanks, crowded boards, score bubbles, and shorter racks. | Freeze the set before measurement and record its source games. Use the remaining verified pairs for development or regression. Keep pending pairs out until verified. |

**Shared gate:** finish S1–S3 before implementing a recognizer. The development pairs are available for tuning. S4 is required before selecting a production method or claiming accuracy.

## Plan A — native TypeScript and Canvas

This plan uses the browser's image decoder and Canvas pixel data. The proposed reusable code belongs in a small recognition module, separate from `AnalyzerUpload` and the move engine. Each phase produces a visible artifact and can be evaluated before the next phase.

| Phase | Implement | Pass or pivot check |
| --- | --- | --- |
| **A1. Image normalization** | Decode JPEG/PNG/WebP, honor orientation, normalize a working resolution, and reject an image without a full visible board and rack. | All development inputs decode and preserve letter detail. Failures identify the unsupported image condition. |
| **A2. Board and rack location** | Detect the board rectangle from its repeated 15 × 15 structure, derive cell boundaries, locate the visible rack tiles, and draw the overlay. Support shorter racks at the end of a game. Do not hard-code the 588 × 1280 screenshot coordinates. | All development overlays place centers inside the correct squares and rack tiles, with no row/column shift. One focused refinement is allowed; repeated geometry failure triggers B1. |
| **A3. Occupancy** | Classify each square as empty, tile, or obscured. Handle yellow and white tile surfaces and premium squares. Small score bubbles can leave letters visible, so read those tiles normally when possible. Flag a tile only if its content cannot be read reliably. | Zero unflagged false or missed occupied cells across the labeled development boards; at most two explicitly uncertain cells per image. Otherwise refine once, then consider B1. |
| **A4. Board letters** | Crop occupied tiles, normalize the glyph, and compare against local A–Z templates. Record best match and margin from the next candidate. Build templates only from development images or known UI assets. | Every unflagged letter agrees with the development labels; at least 95% of occupied cells are read without correction on the development set. Persistent glyph errors trigger B2. |
| **A5. Wildcards and rack** | Identify zero-point assigned blanks independently of their displayed letters. Read the visible rack tiles left to right, preserving repeats and `?` and omitting empty slots. | All labeled development wildcards and rack letters match, or the specific cell is flagged for review. Repeated errors trigger B2 or a focused blank detector experiment. |
| **A6. Device and holdout gate** | Run the pipeline on an actual iPhone and the frozen independent set. Measure cold/warm time, responsive UI behavior, exact raw-scan rate, and correction rate. Add a Web Worker only if main-thread blocking is observed. | Every raw scan on the frozen holdout must match the complete board, rack order and wildcard flags with no unknowns. Measure the under-three-second target on the target phone. If these fail, switch the failing stage to Plan B after the focused refinement. |

The 95% auto-read threshold in A4 is a development coverage gate. The release gate is 100% exact raw scans on the frozen holdout. This result would not guarantee accuracy on every future screenshot. A valid scan with no flagged tiles proceeds automatically. Flagged scans require correction and confirmation.

**Original A1–A2 measurement (2026-12-17):** the native browser detector uses six visible red triple-word squares in the top and bottom board rows to derive the 15 × 15 grid, then finds seven tan rack tiles beneath it. It found a board rectangle around `(20.3, 457.3, 546.4, 547.5)` and seven rack slots in each of the five 588 × 1280 JPEGs. The visual lab confirmed alignment on the board and rack; its batch check reported 16–28 ms of geometry work per image after image decoding. A translated synthetic board and scaled copies at 0.75× and 1.5× also passed. These five originals share one layout, so A1–A2 are **proven only for this development set**. No iPhone timing was measured in that original run.

**Original A3 measurement (2026-12-17):** for each geometry-derived cell, the native detector measures tan or near-white tile-colored pixels inside the central 76% of the square. It returns occupied at a fraction of at least 0.55, empty at most 0.30, and uncertain between those values. On the five development JPEGs it matched all 1,125 occupied/empty labels: 125 occupied, 1,000 empty, zero uncertain or unflagged errors. The weakest occupied fraction was 0.655; the strongest empty fraction was 0.228. These thresholds were selected after inspecting this same development set, so the result is an in-sample fit, **not independent validation**. The overlay marks any occupancy error or uncertainty in orange. A6 still requires a separate holdout and iPhone measurement.

**Original A4 trial (2026-12-17):** the browser lab crops a 20 × 20 letter region from each occupied cell, compares binary glyphs with up to two pixels of alignment shift, and reports the best distance and the margin over the next letter. A distance of at most 0.085 and margin of at least 0.02 accepted 120/125 development tiles (96%) with zero accepted errors; five were explicitly unknown. The 23 representative templates come from these same development images, so this **passes only the in-sample A4 check**. Leaving one screenshot out also read 120/125, but pairs 2–4 repeat much of one game. Holding out the entire game represented by pairs 2–4 read 106/125 (84.8%), with zero accepted errors and 19 unknown. Sixteen of those 19 are instances of `X`, `P`, `K`, `B`, `Z`, `L`, or `M` that had no training example in the other games. The original five development boards contain 23 distinct letters; at that point `J`, `W`, and `Y` had no development-board template. No template atlas is promoted to production and no JSON is emitted from this trial. At that stage the next step was to collect separate labeled development screenshots with those missing board letters, then repeat the game-level gate before A5 or B2.

**Fixed holdout checks (2026-12-17):** pair 6 passed the frozen A1–A4 settings: zero occupancy errors across 225 cells and six of six board letters accepted correctly. Its rack `SOASWYI` has `W` and `Y` as **rack observations**, not board-glyph examples. Crowded pair 7 exposed an A2 failure on its **first run**: `H15` covers the bottom-center red marker, so no grid was returned. The allowed focused refinement now locates the grid from four corner red markers, with a center marker optional. After that change, pair 7 had zero occupancy errors across 225 cells and 52 detected tiles. The unchanged letter matcher accepted 46/52 board letters correctly (88.5%), marked six unknown (`D4 Q`, `C5 P`, `J6 J`, `H7 W`, `E11 O`, `I13 O`), and accepted zero wrong letters. At the first run, `J` and `W` had no development-board template; the other four failed the existing confidence margin. The blue `I8 N` is an assigned blank label, **not yet recognized as a blank**. The `holdout` IDs in `splits.json` remain excluded from training, and the initial geometry failure remains part of the result history. At that stage S4 still needed eight independent pairs and development examples of board `W` and `Y` were missing.

**Development pair 8:** the lab located all 40 occupied cells with zero occupancy errors. `H5` supplies a `J` template, and the assigned blank `L11 S` is recorded in `wildcards.json`. With the new template and unchanged confidence thresholds, holdout 7 reads 47/52 correctly, with five unknown and zero wrong accepted. At that stage the trial read 156/165 development tiles with 24 templates, and board templates for `W` and `Y` remained missing. Pair 8 did not count toward the ten planned holdouts.

**Development pair 9:** pair 9 supplies the missing `W` at `E12` and `Y` at `L4`. Its assigned blanks are `E7 M` and `J7 E`. A focused A2 refinement permits one outer red marker to remain visible when the bottom-center and right markers are covered. All nine screenshots then yielded geometry and zero occupancy differences. The unchanged A4 thresholds with 26 templates read 217/233 development tiles correctly, 16 unknown, and zero wrong accepted. Leave-one-screenshot-out read 228/233 and leave-one-game-out read 225/233, with zero wrong accepted. Frozen holdouts read 6/6 and 47/52 respectively. No full JSON, rack, blank, or iPhone performance result exists yet. Pair 9 is development data, so these results cannot establish independent performance.

**Verified holdout pair 10:** the user confirmed all 38 board letters and rack `GIRFECO`. Lowercase `d` and `m` in the supplied answer identify the assigned blanks at `I8` and `G10`. The reference file stores uppercase letters with separate wildcard coordinates. Geometry and occupancy matched all cells; the unchanged 26-template trial read 36/38 letters correctly, with two unknown and zero wrong accepted. Pair 10 remains excluded from tuning.

## Plan B — selective browser CV or OCR

Plan B retains the fixture evaluator, JSON adapter, and any passing Plan A stages. Install or lazy-load only the library aimed at a measured failure. OpenCV.js and Tesseract.js are alternatives for different stages, not a pair to install automatically.

| Phase | Implement | Pass or pivot check |
| --- | --- | --- |
| **B1. Geometry remedy, if A2/A3 failed** | Try OpenCV.js edge, line, or template methods on the board region. Keep A's cell and rack interface. | Fewer localization/occupancy errors than A on the same images, with no new off-by-one cases. If there is no clear gain, remove the dependency. |
| **B2. Glyph remedy, if A4/A5 failed** | Try Tesseract.js on cropped, normalized individual board/rack tiles; restrict recognition to the supported tile alphabet. Keep blank detection separate. | Fewer wrong or uncertain glyphs than A, including repeated letters and rack order. Whole-screenshot OCR is not the default experiment. |
| **B3. Combine only winning stages** | Put a successful B1 or B2 stage behind the same recognizer interface; leave the rest of A intact. Load the library only for screenshot recognition. | The combined output improves exact board/rack results rather than merely moving errors between stages. |
| **B4. Mobile and holdout gate** | Measure first-load bytes, cold/warm recognition time, iPhone memory behavior, and the independent holdout. | No unflagged wrong tile, usable phone interaction, and a measured improvement over A. If not, remove the losing stage and proceed to C if API cost is acceptable. |

## Plan C — controlled Gemini path

Plan C is the last automated candidate. Use the Gemini free tier only with permission before each upload. Crop to the board and rack and exclude names, profile pictures and ads. Google may use free-tier submissions to improve its products. Do not enable paid usage. If the free tier is unavailable or exhausted, use assisted capture below. [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing), [Gemini terms](https://ai.google.dev/gemini-api/terms)

| Phase | Implement | Pass or pivot check |
| --- | --- | --- |
| **C1. Live baseline** | With permission, run real screenshots through the existing `recognizeBoard` path using free quota. Compare output with the direct JSON and wildcard labels, and record latency and quota usage. Mocked OCR tests do not count. | A per-image error and usage report, including blank handling and omissions. |
| **C2. Recognition-only contract** | Split recognition from move generation. Validate coordinates, duplicates, rack, assigned blanks, and unreadable cells; return a candidate position with explicit flags. Size uploads below the deployed payload limit. | Invalid or incomplete data is surfaced for correction. Valid scans without flagged tiles proceed to analysis. |
| **C3. Review and limited pilot** | Use the common review screen for flagged scans, then test on the independent holdout and a small set of opted-in user scans within free quota. | Better exact-scan/correction results than A/B, acceptable latency, and no unflagged wrong tile sent to analysis. Otherwise use assisted capture. |

## Final capture and app integration

The safe fallback uses whichever stages proved reliable to prefill a position, marks the rest unknown, and lets the user correct it in the existing board editor. If no recognizer helps, the existing manual JSON/board entry still produces valid input. This fallback reduces typing where possible without claiming full automation.

| Phase | Implement | Check |
| --- | --- | --- |
| **I1. Review draft** | Introduce one typed candidate result used by A/B/C. Convert its coordinate map and blank flags into the existing `BoardTileInput[]` after validation or confirmed correction. | The validated or corrected board and rack are what the move engine receives. |
| **I2. Review UI** | Add an image-plus-board review route for flagged scans; reuse board/rack editing controls and show every unknown cell. Clear the screenshot and preview on exit. Follow the shared AppShell spacing and mobile board/rack order. Update `docs/mobile-board-action-map.md` if board actions are added or changed. | User can fix letters, blanks, and rack slots on iPhone and desktop, then explicitly confirm. |
| **I3. Analysis handoff** | Call existing `POST /api/analyze` automatically for a valid scan with no flagged tiles, or after confirmation of corrections. Keep screenshot recognition and move ranking separate. | Flagged or invalid scans cannot reach results before correction. |
| **I4. Release check** | Re-run the frozen holdout, verify mobile interaction and processing time, and document supported screenshot styles and correction rate. | Only the measured method is enabled in the production upload flow. |

## Spend-control rule

Implement one phase at a time. Keep a short failure log with image number, square, expected value, observed value, and cause. Make one focused refinement for a repeated failure, rerun the same evaluator, and pivot when the phase gate still fails. Do not install OpenCV, Tesseract, or train a model on speculation. Start with **S1: fixture loader**, then S2/S3, then A1/A2. Each phase ends with its own check before the next begins.
