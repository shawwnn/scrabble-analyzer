# Foresight Progressive Loading Implementation Plan

Status: implementation complete; manual acceptance remains.

This plan covers the agreed Foresight interaction: show useful branches while
the deep search continues, let the user close and reopen the result drawer
without restarting work, and keep the board's Analyze result unchanged.

## Product behavior

- Foresight remains a separate action from Analyze and consumes its current
  Analyze candidates plus the live tile bag.
- The action button shows a spinning indicator while a search is active.
- The result drawer shows progress and any completed branches while searching.
- Closing and reopening the drawer preserves progress and results.
- Repeating the action for the same unchanged board, rack, bag, and Analyze
  result reopens or reuses the current result instead of starting duplicate work.
- A changed board, rack, bag, dictionary, or Analyze candidate set invalidates
  stale work and prevents its response from replacing current state.
- A stream failure preserves partial results and explains that the search
  stopped before completion.
- Normal Analyze results are read-only inputs to Foresight and remain unchanged.
- A cold request flushes its first candidate in a searching state before
  dictionary loading begins, so the drawer has visible work immediately.
- Each candidate row appears as searching, then gains its future branches when
  that candidate finishes; later rows append while the search continues.
- Partial responses show elapsed time; the final response shows total time.

## Phase and commit rules

- Keep each implementation phase or subphase to at most 50 changed code lines.
- Keep every changed source-code line at or below 120 characters.
- Prefer the smallest readable change; a phase does not need to use its full
  line budget.
- Finish and locally commit one phase before beginning the next.
- Update `docs/mobile-board-action-map.md` in the phase that changes mobile
  action behavior.
- Validate with typecheck and production build. Do not add or run tests unless
  requested; retain existing tests and record manual acceptance steps here.

## Phases

### Phase 0 — record the plan

Add this plan and the manual acceptance checklist. No product code changes.

Exit: the intended behavior, limits, phase order, and acceptance checks are
written down. Commit the documentation locally.

### Phase 1 — prune impossible future-draw branches

#### 1a1 — add draw constraint types and count preparation

Precompute leave and bag tile counts and reject wildcard assignments that the
recorded bag cannot supply. Keep the helper addition within the code-line cap.

#### 1a2 — add the tile-supply feasibility check

Use the prepared counts to determine whether the leave and actual bag can
supply the letters required by a future move.

#### 1b — connect constrained generation

Pass live leave and bag constraints into future move generation. Preserve the
unconstrained behavior used by ordinary Analyze and other callers.

Exit: future branches requiring unavailable tiles are excluded, and ordinary
move generation keeps its current behavior. Commit each subphase locally.

### Phase 2 — add progressive search results

#### 2a — define progress and stream contracts

Add typed partial, complete, and error events and a count of current plays
searched.

#### 2b — yield after each current-play group

Keep synchronous search available for existing callers. Add a progressive
entry point that emits completed groups and yields between expensive groups.

Exit: partial responses contain only completed groups and the final response
retains the existing result ordering and status semantics. Commit each subphase.

### Phase 3 — stream server results and reuse completed requests

#### 3a — send NDJSON progress and completion events

Stream initial progress, each completed current-play group, and the final
response. Keep validation and pre-stream errors as normal JSON responses.

#### 3b — cache completed requests

Use a bounded, expiring in-memory cache keyed by the full Foresight request.
Mark cache hits and do not cache incomplete calculations.

Exit: the client can receive progress before completion; identical completed
requests return cached results. Commit each subphase.

### Phase 4 — consume the progress stream in the client

#### 4a — parse typed events

Read newline-delimited events, report progress, return completion, and surface
stream errors. Preserve compatibility with a JSON response.

#### 4b — keep partial results in both board surfaces

Apply progress only to the active request in Manual Board and Ongoing Game.

Exit: stale requests cannot overwrite current Foresight state. Commit each
subphase.

### Phase 5 — reuse work across drawer close and reopen

#### 5a — reuse Manual Board work

Make the Manual Board Foresight action reopen its panel when a matching request
is running or a result is already available. Start work only when no request
or result exists for the current Analyze position.

#### 5b — reuse Ongoing Game work

Apply the same action behavior to Ongoing Game while keeping drawer visibility
separate from search state.

Exit: close/reopen does not abort, restart, clear, or duplicate a matching
search. Changed inputs make the next action calculate from the new state.
Commit locally.

### Phase 6 — show progress and preserve interrupted work

#### 6a1 — show an Offensive in-panel spinner

Show a visible spinning indicator until full completion, alongside the current
progress count and any partial results.

#### 6a2 — show a Defensive in-panel spinner

Show the same active-search indicator while Defensive Foresight is running.

#### 6b — show an outside-action spinner and update the action map

Show a spinning indicator on the mobile Foresight action while full work is
running. Keep the action available to reopen the current drawer.

#### 6c — preserve partial results on stream failure

Keep completed groups visible and label them incomplete if the stream fails.

Exit: both indicators stop at completion or failure; partial output remains
reviewable. Update the mobile action map and commit each subphase.

### Phase 7 — validation and acceptance record

Run typecheck, production build, and whitespace/line-width checks. Document
manual checks for a cold request, cached request, close/reopen during search,
mobile action spinner, partial output, and stale-input invalidation.

Exit: validation results and any remaining manual-only acceptance are recorded
and committed locally. No deployment or remote merge is part of this plan.

Validation on 2026-12-15:

- `pnpm typecheck` passed.
- `pnpm build` passed. Vite reported stale Browserslist data and a bundle-size
  advisory; neither prevented the production build.
- `git diff --check` passed, and no added source line exceeds 120 characters.
- Manual UI acceptance remains pending against a live Manual Board and Ongoing
  Game session.

## Manual acceptance checklist

1. Run Analyze, then Foresight; confirm Analyze results do not change.
2. Confirm the Foresight action spins while the deep search is active.
3. Confirm the drawer shows a spinner, progress, and completed groups.
4. Close and reopen during search; confirm progress continues without restart.
5. Repeat Foresight after completion with unchanged inputs; confirm reuse.
6. Change a board tile, rack tile, bag count, dictionary, or Analyze result;
   confirm stale work cannot replace the new position's result.
7. Simulate a stream failure after progress; confirm partial groups remain and
   the UI identifies the result as incomplete.
8. On a cold server, confirm a candidate row appears promptly, then verify
   completed candidate rows arrive individually. Deep-search completion time
   remains dependent on dictionary warmup and board complexity.

## Completion log

- Phase 0: plan recorded — `392d6ac`.
- Phase 1a1: draw constraint types and counts — `5125a45`.
- Phase 1a2: feasibility check — `4ddc45b`.
- Phase 1b: constrained move generation — `b1e106b`.
- Phase 1c: future-branch integration — `079ff99`.
- Phase 2a: typed progress and stream events — `c47a452`.
- Phase 2b: progressive current-play search — `789ac85`.
- Phase 3a: stream progress and completion events from the server — `fb69cd2`.
- Phase 3b: bounded completed-response cache — `afdb3ed`.
- Phase 4a: parse progress, completion, and error events — `bb55225`.
- Phase 4b: update only active Manual and Ongoing Game requests — `2c98251`.
- Phase 5a: reuse Manual Board progress and completed results — `37900de`.
- Phase 5b: reuse Ongoing Game progress and completed results — `20ec1f0`.
- Phase 6a1: show Offensive progress and preserve expanded group selection — `2fb38ab`.
- Phase 6a2: show a Defensive in-panel spinner until calculation completes — `3eaa53f`.
- Phase 6b: mobile action spinners, reopen behavior, and action-map updates — `0095e08`.
- Phase 6c: preserve completed Offensive groups if the stream fails — `b170806`.
- Phase 7: typecheck, production build, and source line checks — this commit.
