# Plan B Safari follow-up

This report preserves the run against the original pair 17 reference. See [Release readiness](./RELEASE-READINESS.md) for the corrected reference and latest simulator results.

## Results on 2026-12-27

The production scanner ran in Safari on the iPhone 17 Pro simulator, iOS 26.3. The [raw results](./ios-simulator-results-after.json) include per-location flags and differences. The earlier run is preserved in [IOS-SIMULATOR-REPORT.md](./IOS-SIMULATOR-REPORT.md).

| Measure | Earlier run | Follow-up |
| --- | ---: | ---: |
| Scans completed | 31/33 | 33/33 |
| Exact board, blanks and rack | 26/33 | 29/33 |
| Exact board among completed scans | 28/31 | 32/33 |
| Exact rack among completed scans | 28/31 | 30/33 |
| Median scan time | 132 ms | 344 ms |
| 95th percentile | 174 ms | 546 ms |
| Maximum | 217 ms | 595 ms |

Both former crash cases, 11 and 13, completed with exact positions using the marker fallback. The production worker now uses bounded JavaScript connected components and the shared marker fit instead of loading OpenCV. OpenCV remains available for the separate reference benchmark.

The blank detector now samples pale blue letter ink away from cell corners and excludes the darker blue score bubble. This corrected the false O15 blanks in pairs 32 and 35. Rack templates now include all development rack samples and a few board examples for sparsely represented letters. The expanded set corrected pair 24, while pair 29 now reads B instead of E at rack slot 7. Pairs 34 and 35 still read Q instead of G at slot 7. All three incorrect rack slots were individually flagged.

Pair 17 produces A15=A and B15=N, which are absent from the saved JSON. The screenshot visibly shows AN on the bottom row. The saved reference has been left unchanged pending confirmation of the label correction. Both differences are unflagged. The raw exact score above uses the saved reference.

Two scans had no review flags. A scan containing flags can still have an unflagged difference, as pair 17 demonstrates. Review the entire position before analysis. Automatic submission remains disabled.

## Scope and next steps

The scanner was changed after inspecting historical failures. These 33 screenshots are exposed and include related games. They cannot establish independent release accuracy. The timing covers decoding and the worker round trip, excludes fixture downloads and does not measure peak memory. Physical iPhone performance remains unmeasured.

Confirm the pair 17 reference, investigate remaining rack ambiguity with new development games, then freeze the scanner. Register at least 10 fresh independent verified games for the release gate. Keep the release gate disabled until those checks pass.

## Reproduce

Run `node scripts/ios-screenshot-check/server.mjs` and open its local URL in Simulator Safari. The default run uses the development and historical splits. The server writes JSONL to the printed temporary path. Stop it with Ctrl+C. The desktop comparison is available through `node --experimental-strip-types scripts/benchmark-screenshot-scanner.mjs development hybrid` and the same command with `holdout`.
