# iPhone Simulator recognition check

## Results on 2026-12-27

The production browser scanner ran in Safari on the iPhone 17 Pro simulator with iOS 26.3. The Mac is Intel. The test passed each saved JPEG as a `File` to `scanScreenshot` and compared the raw board, assigned blanks and ordered rack with the saved references. Pending pairs 25, 31 and 36 were excluded.

| Outcome | Pairs |
| --- | ---: |
| Exact raw position | 26/33 |
| Scan completed | 31/33 |
| Repeated Safari page crash before a result | 2/33 |
| Board exact among completed scans | 28/31 |
| Rack exact among completed scans | 28/31 |
| Completed scans with review flags | 30/31 |
| Wrong positions without flags | 0/1 unflagged scans |

The development set scored 9/10 exact. The historical holdout scored 17/23 when the two crashes count as failures. These screenshots include related games and have already been examined, so they do not establish independent release accuracy.

Pairs 11 and 13 each produced Safari's repeated page crash message on two attempts. Both require the OpenCV fallback in the historical desktop benchmark. The crash occurred before the worker returned a result. This points to the fallback as an area to investigate, but the cause has not been confirmed.

The completed scans had a median total scan time of 132 ms, a 95th percentile of 174 ms and a maximum of 217 ms. These figures cover decoding and the worker round trip on the simulator. They exclude the initial page and fixture download. No successful OpenCV timing or peak memory measurement was obtained. Simulator timings do not establish performance on a physical iPhone.

## Differences

| Pair | Observation |
| --- | --- |
| 17 | Extra A at A15 and N at B15. The existing report also notes these may be missing from the reference. |
| 24 | Rack slot 7 read J instead of I. |
| 32 | O15 incorrectly marked as an assigned blank. |
| 35 | O15 incorrectly marked as an assigned blank and rack slot 7 read Q instead of G. |

All five completed mismatches had review flags on the scan. A flag somewhere in a scan does not prove the incorrect tile itself was flagged. The raw result file records differences and flag counts, and does not establish per-tile flag coverage. See [ios-simulator-results.json](./ios-simulator-results.json).

## Reproduce

From the repository root, run `node scripts/ios-screenshot-check/server.mjs`. Open the printed localhost URL in iPhone Simulator Safari. The page uses the production scanner build and writes observations to the temporary file printed by the server. Stop the server with Ctrl+C.

The default run scans the development and historical holdout IDs. To isolate a pair, append `?ids=11&run=pair11` to the URL. To skip known crashing pairs, supply a comma separated list of IDs. Safari may stop reloading a page after repeated crashes, so run suspected pairs separately. Each server start clears the temporary results file.

Scanner fingerprint for this run was `f7d62fe192a1cfbbd752716cf7851720cb1edd5f5b1771d11b089186d00ab636`.

## Release status

Automatic submission remains disabled. Investigate the fallback crash and the blank and rack errors, then evaluate the frozen scanner on fresh independent games. Physical iPhone performance and memory remain unmeasured.
