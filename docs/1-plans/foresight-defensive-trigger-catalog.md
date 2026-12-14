# Defensive Foresight Trigger Catalog

Status: contract for Defensive Foresight implementation

This catalog is the safety boundary for Defensive Foresight. A trigger is
evidence, not proof of a hidden opponent rack. Every warning must show its
source tiles, legal reply, probability status, and uncertainty.

## Trigger lookup

| Trigger | Deterministic condition | Required evidence | Safe output |
| --- | --- | --- | --- |
| `LOW_SCORE_SMALL_PLAY` | Opponent scores 11–20 and uses 1–2 tiles | Turn history and remaining bag | Possible strong leave signal |
| `MULTIPLE_S_SIGNAL` | Low/small play plus remaining S tiles support multiple rack hypotheses | Known tiles and legal continuations | Possible S-heavy rack pattern |
| `BLANK_NON_BINGO` | Opponent uses a blank without making a bingo | Blank usage and resulting word | Possible retained bingo potential |
| `ENDGAME_SMALL_PLAY` | Configured endgame state and opponent uses 1–2 tiles | Bag count, turn state, legal replies | Endgame bingo risk |
| `HOOK_EXPOSURE` | Pending play creates a legal prefix, suffix, or parallel hook | Dictionary, coordinate, opponent tile hypothesis | Exact hook and affected square |
| `BINGO_LANE_OPEN` | Projected board contains a legal bingo route | Board projection and dictionary search | Route, direction, and supporting tiles |
| `PREMIUM_ACCESS` | Opponent reply can reach a premium square | Projected board and premium coordinates | Premium square and legal reply |
| `RESTRICTED_HOOK` | Exactly one legal extension survives the pending play, bag, and dictionary snapshot | Active dictionary, bag, coordinate | Exact legal word and affected square; no hard-coded claims |
| `THREAT_REDUCED` | Candidate move lowers opponent threat value | Before/after reply comparison | Defensive recommendation |
| `NO_ACTIONABLE_THREAT` | Signals exist but no material legal threat is found | Completed bounded search | No defensive move recommended |
| `DATA_UNAVAILABLE` | Required bag, board, or play evidence is missing | Input validation | Explain unavailable evidence |

## Grouped defensive result lookup

Defensive Foresight also returns a collection. It must not collapse every
threat into one winner or show the same current play repeatedly.

| Layer | Deterministic identity | Required output |
| --- | --- | --- |
| Current-play group | Word + placement + direction + tiles | Render once; max five unique candidates. |
| Threat group | Exposure category + coordinates + anchor/hook | Keep premium, hook, lane, and tile threats separate. |
| Legal reply | Enemy word + direction + placement | Show reply, score, premium squares, and dictionary. |
| Tile evidence | Required tiles + live bag counts | Show availability, or mark it unavailable. |
| Threat rank | Score, premium access, multiplicity, and coverage | Rank verified danger before current-play score. |
| Candidate comparison | Threat value before versus after each candidate | Explain blocked or reduced routes. |

The same current play can therefore contain multiple threat groups. For
example, `IXIA` may have one group for `A1` triple-word access, one for `D4`
double-letter access, and one for `H`/`V`/`Z` exploitation through the `B1`
`I` anchor.

## Defensive outcome lookup

| Outcome | Deterministic condition | User-facing result |
| --- | --- | --- |
| `NO_ACTIONABLE_THREAT` | No material legal enemy reply in bounded search | No supported defensive warning. |
| `EXPOSURE_FOUND` | At least one legal or structural threat group | Show the play and every supported threat group. |
| `MULTIPLE_EXPOSURES` | Two or more independent threat groups | Show the combined label and each reason. |
| `RECOMMENDED_BLOCK` | Another candidate reduces verified threat value | Show score cost and blocked/reduced routes. |
| `DATA_UNAVAILABLE` | Bag, opponent evidence, or board projection is insufficient | Show the signal and missing measurement. |

## Canonical grouped defensive response

```text
coverage: exact | partial | structural | unavailable
outcome: NO_ACTIONABLE_THREAT | EXPOSURE_FOUND | MULTIPLE_EXPOSURES |
         RECOMMENDED_BLOCK | DATA_UNAVAILABLE
candidateGroups: up to 5 unique current plays
candidateGroup:
  rank, currentMove, leave, immediateScore, exposureLabel
  threatGroups: one or more grouped exposure records
threatGroup:
  trigger, reason, affectedCoordinates, anchor, legalReplies
  requiredTiles, bagEvidence, probabilityStatus, threatScoreRange
comparison: scoreCost, threatsReduced, blockedCoordinates
message: uncertainty and search-coverage explanation
```

## Safety rules

- A low score, blank, or one-tile play alone never creates a high-risk warning.
- Hidden opponent tiles remain hypotheses, never asserted facts.
- A hook warning includes the exact word, coordinate, direction, and tile.
- Each dictionary-valid one-tile prefix or suffix is a separate hook finding.
- Hook availability is ranked from unseen tile counts; with a hidden opponent
  rack, this does not prove rack possession or play.
- Probability uses the live tile snapshot or is marked unavailable.
- A warning is classified as `signal`, `legal-threat`, `probable-threat`, or
  `recommended-block`.
- Return up to five unique current-play groups and preserve every independent
  threat group inside each parent group.
- Do not render duplicate top-level rows merely because the same current play
  exposes different premium squares or enemy tile routes.
- Dictionary-dependent pairs such as `CH`, `NY`, `BY`, `FY`, `MY`, `KY`, and
  `ST` are validated against the selected lexicon.
- A defensive recommendation must show immediate score, threat reduction,
  affected squares, and the evidence supporting the tradeoff.

## Confidence labels

| Confidence | Meaning |
| --- | --- |
| `possible` | Structural or tile-count signal, but weak opponent evidence |
| `likely` | Multiple independent signals and at least one legal reply |
| `high-risk` | Known rack/turn evidence or strong probability-backed reply |
| `unavailable` | The position cannot support a safe probability estimate |

Defensive result codes and warning triggers are separate from Offensive
Foresight result codes. Defensive warnings must not be rendered as offensive
recommendations.
