# Defensive Foresight live hook branches

Status: complete; 335 tests, typecheck, and production builds passed

## Captured position

The Manual Board position has `MOUTH` at H4:L4 and `ICKY` at H5:H8. The
player rack is `LBTRYVI`. Playing `IVY` vertically at M2:M4 leaves `LBTR` and
creates a legal one-tile prefix route at M1. The unseen tile inventory may
contain T, J, and other letters that form legal prefixes or suffixes.

Defensive Foresight must list every dictionary-valid route supported by the
current tile snapshot. In particular, the retained T in `LBTR` must not hide
`TIVY` when another T remains unseen. `JIVY` must also appear when a J remains.

## Result behavior

- Enumerate each legal one-tile prefix and suffix independently.
- Treat the live snapshot as a multiset. A retained copy does not consume every
  unseen copy of that letter.
- Attach the route tile's current unseen-count probability to each route and
  order routes by probability descending, then word and coordinate.
- Keep the UI's existing `HOOK EXPOSURE` group; its nested findings show the
  distinct words, affected square, required tile, and tile availability.
- Describe this value as tile availability. It does not prove the opponent
  holds the tile or will choose the play when that rack is hidden.
- Apply the same multiset rule to hooks on existing board words.
- Leave Offensive Foresight behavior and ranking unchanged.

## Phases and deterministic checks

Each code phase changes at most 50 lines of production code; split it further
if needed. Keep changed lines under 120 characters. Add focused regression
tests, commit each completed phase locally, then continue.

1. **Phase 1 — preserve duplicate unseen copies.** Remove the rack-letter
   exclusion from pending and existing-board hook scans. Check that a retained
   T does not suppress an unseen T, and that a retained A does not suppress
   ABIDE when another A remains.
2. **Phase 2 — distinct ranked findings.** Return one finding per legal hook,
   with per-letter availability. Check TIVY and JIVY both appear, T ranks above
   J when more T copies remain, ties are stable, and zero-count tiles vanish.
3. **Phase 3 — captured incident and docs.** Add a `reviewed: false` incident
   JSON for IVY/TIVY/JIVY and record its exact input, placement, leave, expected
   replies, and probability limits. Keep photos out of the fixture data.
4. **Phase 4A — route disclosure.** Keep the first three hook findings visible
   and add a collapsed path to every remaining ranked hook.
5. **Phase 4B — UI regression.** Verify that overflow routes render inside the
   disclosure and the default result panel remains compact.
6. **Phase 5 — verification.** Run focused and full tests, typecheck, and
   production builds. Confirm no Offensive response changes.

## Acceptance table

| Input condition | Defensive result |
| --- | --- |
| T and J both remain in the live snapshot | Show TIVY and JIVY at M1 |
| More T copies than J copies remain | Rank TIVY before JIVY |
| A letter is in the player's leave and another copy is unseen | Keep its route |
| No copy of a route letter remains | Omit that route |
| Bag snapshot is empty | Do not claim a positive availability probability |
| Multiple words share a hook square | Show each legal word as a separate finding |
| Opponent rack is hidden | Say possible route and tile availability, not certainty |
