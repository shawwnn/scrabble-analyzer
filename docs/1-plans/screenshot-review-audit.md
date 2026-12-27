# Screenshot review audit

## Current flow

1. Upload a JPEG, PNG or WebP screenshot up to 10 MB. The browser decodes and scans it in a worker.
2. Compare the detected board, rack and assigned wildcards with the original image on the review page. Resolve flagged squares and rack tiles, then check the confirmation box.
3. **Transfer to Manual Board** is the primary action. The opening indicator appears during navigation and Manual Board restores the board, rack and assigned wildcards. Press **Analyze** there when ready. Transfer does not submit a move or save a reference.
4. **Analyze moves** runs analysis directly from the confirmed position and opens Results. Errors stay in review.
5. **Save to Single-Turn References** creates an unreviewed reference. Give it a name or use the rack as the default. The owner must be signed in. After a successful save, **Open reference** opens the exact record.

The review page no longer offers Copy JSON or a JSON download. The screenshot itself is not saved with the reference. Scan state is temporary and is released when leaving review.

**Analyze screenshot** appears first in the analyzer navigation. On mobile and
tablet, the upload page supports pulling down from the top of the page to
refresh. If a screenshot is selected, the app asks for confirmation before
reloading and discarding it. Interactive controls retain their own gestures.

## Review and interaction rules

- The board uses the shared Scrabble board and zoom. On mobile and tablet the board comes first and the rack directly below it. The original screenshot can be expanded on phones and appears beside the board on wider screens.
- Orange outlines identify flagged squares. Selecting another square saves a valid pending edit. Clearing is explicit, and an invalid edit must be corrected, cleared or discarded.
- Editing rack text can shift tile positions. Old indexed suggestions are discarded and the edited rack must be confirmed as a whole.
- The board and rack counts cover detected tiles only. A passing count cannot establish that every tile was detected or read correctly. Compare the position with the image before confirming.
- Editing invalidates confirmation. Transfer, analysis and reference saving require a valid position, resolved flags and explicit confirmation. Review controls are locked while analysis or saving is pending.
- Assigned wildcards retain their chosen letter and zero tile value through transfer and reference creation. An unassigned rack blank is represented by `?`.
- Transfer is inline below confirmation. It spans the available width on phones and uses content width on larger screens. It does not cover the board.

The action map is maintained in [mobile-board-action-map.md](../mobile-board-action-map.md).

## Reference storage and retries

The browser sends the confirmed board, rack and title to the owner-protected `POST /api/fixtures` endpoint. The server creates an unreviewed record. Confirmation of the screenshot and review status of a reference are separate decisions.

With Supabase configured, the API writes to `reference_documents`. Local development without Supabase uses `server/gameplay-references/single-turn/`. A site-created production reference does not appear as a new file in Git. To check a record into Git, download its JSON from Single-Turn References and add the file to that directory. See the [reference storage guide](../../server/gameplay-references/README.md).

The save uses a random ID retained for retries of the same data. If the response was lost, a duplicate-ID response triggers a readback and comparison. A failed readback remains retryable. The list displays the reference title when available and falls back to the ID for older records.

## Accuracy and release evidence

The supplied IEIENRD screenshot was previously checked against the rack reference after the geometry fix. A local replay of 30 historical rack strings matched all 30. This historical check does not establish independent accuracy for new screenshots or the whole board.

`SCANNER_RELEASE_VALIDATED` remains false. Recorded candidate evidence has stale scanner or dataset fingerprints, and the candidate check failed on those fingerprints. Refresh the evidence against the intended scanner and dataset before claiming release validation. Simulator records do not establish physical-phone performance.

## Verification

Automated tests cover detected-tile counts, invalid positions, rack flag invalidation, wildcard conversion, transfer payloads, reference creation and retry behavior. The reference API tests use a mocked store and authentication middleware. They verify creation, readback, title metadata and unreviewed-list inclusion.

Earlier local browser checks used a synthetic review position to inspect warning resolution, confirmation, square switching and narrow layout. These checks do not establish real screenshot accuracy or physical-device performance. Live authenticated production saves and a complete upload-to-transfer flow require separate verification.
