# Release readiness

## Current decision

Plan B remains the candidate. Automatic submission is disabled. The scanner has been tested on the retained dataset, and the independent release gate remains unapproved.

## Normal game counting

The [group manifest](./game-groups.json) records 21 estimated games with tested positions. Group assignments use board overlap and visible game context. Confirm game identities when provenance is available.

Eleven repeated historical pairs were removed from Git tracking and the active splits. Ten development pairs cover five games. The 17 historical positions cover 16 additional games. Pairs 31 and 36 remain pending as individual references. Pair 38 represents the group containing 36, and pair 40 represents the group containing 31. Pair 39 is a later position in the group containing 35.

Run `node scripts/count-screenshot-games.mjs --results` for the current counts. See [Screenshot game grouping](./HOLDOUT.md) for the retained and archived records.

## Recognition results

The [assisted review simulator report](./ios-simulator-results-assisted.json) records two sequential Safari runs on iPhone 17 Pro Simulator, iOS 26.3. Both runs produced identical differences and rack suggestions. Pairs 37–40 were exact in both runs.

| Measure | Result |
| --- | ---: |
| Scans completed | 27/27 |
| Exact board including blanks | 27/27 |
| Exact full positions | 24/27 |
| Exact representative positions, one per game | 19/21 |
| Unflagged differences | 0 |
| Median / 95th percentile / maximum, run 1 | 187 / 243 / 280 ms |
| Median / 95th percentile / maximum, run 2 | 197 / 305 / 492 ms |

Pairs 29, 34 and 35 have flagged rack errors. Timing includes decoding and the worker round trip. Physical iPhone memory and performance remain unmeasured.

## Rack corrections

Pair 29 reads E as B. Pairs 34 and 35 read G as Q. All three errors were flagged at the affected rack slot. Keep the review screen and correct those letters before analysis.

The review screen now offers three ranked letters for each uncertain rack tile. Both runs included E among the choices for pair 29 and G for pairs 34 and 35. Selecting the correct letter updates that slot and resolves its flag. The user still confirms the full position before analysis. The raw scanner still scored 24/27 exact.

Development-only experiments rejected printed-score matching and wider letter crops. Printed-score recognition scored 59/70, and the best wider crop scored 68/70 letters. The original crop scored 69/70 in game-grouped validation. Run `scripts/evaluate-rack-scores.mjs` or `scripts/evaluate-rack-crops.mjs` with Node's TypeScript stripping to repeat the trials.

The development racks contain two E, three B, two G and one Q observations. Additional verified examples from new games may help improve raw recognition. Keep this candidate frozen for independent testing.

These games have been examined during development. The game count is useful for historical evaluation and does not establish independent release accuracy. The original 33-position run is preserved in [the earlier report](./ios-simulator-results-reference-verified.json). Some of its input files are now available only locally or in Git history.

## Reference and candidate

Pair 17 was corrected to include A15=A and B15=N, visible in the screenshot. The [original JSON](./reference-audits/17-before.json) is preserved. This visual correction has not been independently re-verified by the user.

Run `node scripts/screenshot-candidate.mjs` to check the scanner, retained dataset and simulator evidence fingerprints. The [candidate snapshot](./scanner-candidate.json) records the frozen candidate. A change to the scanner or retained data invalidates the snapshot.

## Release decision

The release manifest has no registered untouched games. The [independence audit](./INDEPENDENCE-AUDIT.md) identifies pairs 37 and 38 as possible frozen-evaluation candidates, subject to provenance confirmation. The other historical games remain useful for regression testing. A release claim requires games that have not been used to tune the scanner. Register those using the [release procedure](./PLAN-B-REPORT.md#independent-release-check), then run `node --experimental-strip-types scripts/benchmark-screenshot-scanner.mjs release hybrid`.

Test the actual app on a physical iPhone when one is connected. Record cold and warm timing, failures, peak memory and review behavior for full and short racks, assigned blanks and score bubbles. Keep manual confirmation until the evidence supports release.
