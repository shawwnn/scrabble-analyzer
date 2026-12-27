# Historical hint practice journeys

## Scope and status

Historical practice is implemented on `codex/historical-hint-practice`. Both players are supported
when the board can be reconstructed. Completed games use the same selected-turn practice flow.

## Journey 1 — Practice a historical turn

The following journey uses the approved choices.

1. Open a game and navigate to a past turn. Show the turn number and player.
2. Choose Practice this turn. Build the board from the state before that turn, using the preceding
   turn's board or a verified initial board. Do not assume an unknown initial board was empty.
3. Use the original rack when available. If it is missing, explain what is known and offer the
   approved fallback. An entered practice rack must be clearly labeled as such.
4. Keep the original move and score concealed while practicing. The player can ask for progressive
   hints, place tiles and Check an attempt using the same Analyze rules as live practice.
5. Show the attempt's score and target feedback. Offer Reveal original move as a deliberate action.
   Revealing ends the blind attempt for that session. Show the saved move and score when available.
6. Reset the attempt or navigate to another turn. Return to the original history view on exit.
   Unlocked hints and entered racks resume per game and turn within the browser session.
   Placed tiles are discarded when leaving practice.

Practice must use isolated board and rack state. It must never submit a game action, change saved scores,
consume bag tiles or modify the game history. Passes and exchanges can be practiced as board positions.
If the source data cannot establish a valid position, explain why practice is unavailable.

## Data review

- Game responses include the board after each turn. The previous turn can supply the next turn's board.
- The server returns available rack snapshots to the owner. New guest turns store snapshots locally.
  Older records and opponent racks may be incomplete.
- Review access before exposing historical racks, especially in public games. Return only data the
  viewer may access. Do not infer an entire rack from the tiles played.
- Verify ordering, first-turn state, blanks, passes, exchanges and missing records before enabling practice.
- Reuse shared Analyze, Hint and Check computation with a separate practice position and progress key.
  Existing live game controls remain unchanged until the historical controls are designed and approved.

### I1 source inspection

- Saved games load turns in descending order. The game page sorts them into ascending turn order.
- The game creation route initializes an empty board. A verified first turn in that format can use it.
- The original saved turn query omitted rack snapshots even though action writes could store them. Older deployments
  may lack optional columns. Check schema compatibility before extending the response.
- Guest games stored moves and boards locally. New turn records also retain rack snapshots.
- Opponent racks can be null or partially observed. Played tiles alone cannot establish the original rack.
- The existing navigation shows the board after the selected turn. Practice needs the preceding board,
  and must retain the selected turn's identity separately from live game state.

This inspection covers code paths. No live database records or deployed permissions were inspected.

## Journey 2 — Completed games

Open a completed game and select a saved turn, including the final turn. Choose Practice this turn.
The same isolated practice board, rack entry, Hint, Check and Reveal are available. Return to history
restores the selected turn and leaves the saved final result unchanged. A separate challenge sequence
remains deferred until selecting individual turns proves insufficient.

## Decision record

| ID | Decision | Decision |
| --- | --- | --- |
| H1 | Whose historical turns can be practiced? | Approved. Both players when data and access permit. |
| H2 | What if the original rack is missing? | Approved. Allow a clearly labeled typed practice rack. |
| H3 | When should the saved move and score appear? | Approved. Only after an explicit Reveal action. |
| H4 | Should completed games offer a sequence? | Approved. Practice the selected turn using the existing flow. |
| H5 | Should progress persist? | Approved. Resume per game and turn within the browser session. |

Reveal shows the saved action and score. The original decision log remains unchanged.

## Verification and handoff

1. Inspect saved, guest and older records for usable pre-turn boards and authorized rack data.
2. H1–H3 and H5 were approved together. Historical practice was split into I4.1–I4.7.
3. Verify no writes to game history, no answer leaks, correct hint progression and Check before reveal.
4. Test missing data, blanks, non-play turns, navigation and return to live or history views.
5. H4 was approved for selected-turn practice. A separate sequence remains deferred.

Local phone-sized Chrome verification covered a missing rack, Hint, return and resume, Check, Reveal,
and unchanged guest game data. Typecheck and 568 tests passed. Signed-in data and physical devices
remain unverified. Progress uses browser session storage.

### iPhone simulator review

Safari on the iPhone 17 Pro simulator with iOS 26.3 opened a guest historical turn. Entering JOINERS,
requesting a hint, revealing the saved pass and reopening practice worked. Holding Hint for two seconds
on an empty draft showed the expected “Place a move first.” message.

The page heading showed the live “Opponent's Turn” while the practice card identified the past
turn as “You.” The heading now reads “Historical practice” during practice and restores on exit.
Signed-in games and a physical iPhone remain unverified.

### Completed-game review

The approved flow includes the last completed turn, even when the navigator does not mark it historical.
The isolated board, rack fallback, Hint, Check and Reveal are shared with historical practice.
The saved final result and history remain unchanged. A separate sequence of challenges can be
considered if selecting individual turns proves insufficient.

Local mobile-width Chrome verified the final and an earlier turn in a completed guest game.
The saved game data remained unchanged in the guest review.

### Signed-in production review — 2026-12-27

The in-app browser opened a signed-in completed game. Turn 19 opened in practice and
Reveal showed the saved REALTOR play for 7 points. Turn 18 required an entered practice
rack. A temporary tile placement followed by a two-second Hint hold produced invalid-word
feedback. After reset, Hint showed a clue and the unlocked-hints drawer reopened on recap.
Returning to history showed the same 19 turns, final play and 355–133 score.

The review covered one saved game in the in-app browser. A physical iPhone remains unverified.

### Xcode simulator follow-up — 2026-12-27

Safari on the iPhone 16e simulator (iOS 26.3) opened the production Manual Board in
Guest mode. With JOINERS, Hint showed a clue, an empty-draft hold showed “Place a move
first,” and holding after placing JOINERS showed “JOINERS · 80 pts · Top 3 ✓”. No turn
was submitted. Signed-in historical practice was checked in the in-app browser above;
the simulator was not signed in.
