# Screenshot review audit

## Scope and status

This records the screenshot flow audit, approved decisions and implementation status. The review interface and JSON handling have been updated. Scanner recognition logic is unchanged by this work.

## Findings before the review changes

- Upload accepts JPEG, PNG and WebP up to 10 MB. The browser scans locally in a worker and opens the review page. Automatic release validation is off (`SCANNER_RELEASE_VALIDATED` is false).
- The review shows the detected board, rack, uncertain squares and rack suggestions. Analysis and JSON download require all flags to be resolved and the review checkbox to be checked.
- **Save JSON** downloads a file. There is no Copy JSON action, which explains why copying from this screen is difficult.
- Selecting another square discards an unsaved letter or wildcard edit. The current confirmation check only sees the selected square's draft.
- The review uses its own plain grid. Manual Board and Game Mode use `ScrabbleBoard`, including premium squares, tile points, coordinates and board zoom. This explains the visual difference.
- The downloaded JSON includes a `wildcards` map. The JSON importer reads per-tile `blank` flags but does not read that map. A downloaded assigned wildcard can lose its zero-point status on import. Preserve this information in a future round-trip fix.

Relevant files are `client/pages/AnalyzerReview.tsx`, `client/hooks/useAnalyzerProcessing.ts`, `client/lib/screenshot-scanner/browser.ts`, `client/lib/analyzer-json.ts` and `client/components/ScrabbleBoard.tsx`.

## Accuracy and release evidence

The supplied IEIENRD screenshot was previously checked against the rack reference after the geometry fix. A local replay of 30 historical rack strings matched all 30. This is a historical check and does not establish independent accuracy for new screenshots or the whole board.

The recorded candidate evidence has stale scanner or dataset fingerprints. The candidate check failed on those fingerprints. Refresh the evidence before claiming release validation. Existing simulator records do not establish physical-phone performance. Keep the existing review step until release criteria are met.

## Review interface

The review now uses the shared board and zoom, with markers for squares needing review and the selected coordinate in the editor. The board stays first and the rack directly below it on mobile and tablet. The original screenshot is expandable on phones and beside the board on wider screens.

Reuse the existing theme and board tokens. Current board colors include board `#dfe3f1`, tile `#fff8e8`, triple word `#b52d52`, double word `#e7a947`, triple letter `#2588c8` and double letter `#63b4e8`. Use the existing light/dark theme for controls and text. Check warning and selection contrast in both themes and do not rely on color alone.

Board actions are recorded in `docs/mobile-board-action-map.md`.

## Approved decisions

The user answered yes to all four questions.

1. **Transfer to Manual Board** — The user replaced Copy JSON with a transfer action. It requires completed checks and confirmation, then loads the reviewed board, rack and wildcards in Manual Board. No clipboard interaction is needed.
2. **Board appearance** — Reuse the Manual Board and Game Mode board, colors and zoom, with review markers added.
3. **Square edits** — Save a valid edit when another square is selected. Clearing a square remains explicit. Invalid drafts stay visible until corrected or discarded.
4. **Original screenshot** — Collapse it on phones and show it beside the board on wider screens when space allows.

## Check counts and confirmation

5. **Meaning of passed** — Approved. Count detected occupied board coordinates and rack slots that pass checks without unresolved warnings. Require explicit review confirmation before enabling transfer. A passing count cannot prove the scanner found every tile or read every letter correctly. Individual taps on every tile are not required.

An active edit or correction invalidates the review confirmation. Finish the edit and confirm again before transferring. Manual Board waits for an explicit Analyze action. The opening indicator appears during the route transition and Manual Board confirms the loaded position. JSON import preserves assigned wildcards from the exported map and rejects conflicting entries.

## Follow-up verification

- Test copy and download against the same position, including assigned wildcards and unfinished edits.
- Test JSON import/export round trips and conflicting or invalid wildcard data.
- Verify square switching, clearing, rack corrections and confirmation state.
- Check narrow phones, tablets and desktop in light and dark modes, including zoom, keyboard access and review markers.
- Re-run candidate evidence checks against the intended scanner and dataset before making release claims.

## Verification completed

Client tests passed, along with type checking and the production build. A local browser check using a synthetic review position verified warning resolution, counts, confirmation, copying, edit invalidation and square switching. The narrow-phone layout was also inspected. This does not establish scanner accuracy or physical-device performance.

The isolated release check repeated the client tests, typecheck and build. The browser did not grant permission to upload the supplied screenshot, so its full upload-to-copy flow remains unverified in that check.

## Save to Single-Turn References

The user approved replacing the JSON download with a direct reference save. The
review page now sends the confirmed board, rack and assigned wildcards through
the owner-protected fixture creation endpoint. The reference name defaults to
the rack and can be edited. New references remain unreviewed until reviewed in
Single-Turn References.

Production uses Supabase `reference_documents` when configured. Local
development without Supabase writes a JSON file under
`server/gameplay-references/single-turn/`. The screenshot image is not saved.
After the server confirms creation, the page shows the saved name and a link to
the exact reference. Failed requests can be retried with the same ID to avoid
creating duplicates after a lost response.

Verification passed type checking, the production build, all client tests and
the reference API tests. The API test checks creation, readback and inclusion
in the unreviewed list using a mocked store. Live Supabase writes were not
performed during verification.

## Transfer action layout

The user chose the inline layout. Transfer to Manual Board is the primary
action in the review panel. It spans the available width on phones and uses
content width on tablets and desktops. Analyze and reference saving remain
secondary. The action stays below confirmation and never overlays the board.
