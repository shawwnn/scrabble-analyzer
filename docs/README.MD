# Scrabble Analyzer

An AI-powered Scrabble move suggestion application that mirrors real-world gameplay while acting as a companion assistant rather than a standalone Scrabble game.

The application allows users to manually maintain the game state while the AI analyzes the board and suggests the strongest available moves.

## Current analyzer documentation

The board-aware analyzer behavior and its controlled dictionary-mismatch workflow are documented in:

* [Board-Aware Analysis and Dictionary Override](board-aware-analysis-and-dictionary-overrides.md)
* [Case Study: Board-Aware Scrabble Analysis for a Live Physical Board](case-studies/board-aware-scrabble-analysis.md)
* [Mobile-first Foresight revamp](1-plans/foresight-revamp.md)
* [Foresight performance and accuracy audit](foresight-audit.md)
* [Analyzer Dictionary Warm-up](2-changes/analyzer-dictionary-warmup.md)
* [Beginner Deployment Guide](DEPLOYMENT.md)

Authentication and access-control planning is documented in:

* [Google Owner Authentication and Guest Access](1-plans/google-owner-authentication-and-guest-access.md)

The proposed board-first shell migration is documented in:

* [Sidebar Focused Layout Migration Plan](1-plans/sidebar-focused-layout-migration.md)

The latest analyzer shell correction is documented in:

* [Analyzer Header and Branding Correction](2-changes/analyzer-header-branding-correction.md)

The planned grouped-results and lazy-placement workflow is documented in:

* [Grouped Analyzer Results with Lazy Placement Details](1-plans/grouped-analysis-results-prd.md)

## Technology used

The app is deployed as an installable Progressive Web App (PWA) in addition to being
a standard responsive web application. The PWA uses a web app manifest, 192×192 and
512×512 install icons, and a production service worker for caching the frontend shell.
Vercel rebuilds these assets into `dist/spa` on each deployment. Supabase remains the
durable backend for configured reference data; PWA installation does not make API data
available offline.

## Current shipped workflow

The repository-verified primary workflow is the board-aware analyzer. It supports the complete path from a manually maintained position to a ranked move recommendation:

1. Enter the rack as a normal seven-tile input and maintain the board manually.
2. Use keyboard hotkeys, Quick Place, drag-and-drop, or the reviewed fixture loader to place tiles.
3. Run board-aware analysis against the configured Scrabble dictionaries.
4. Review one ranked row per word, expand a word for all placements, and use
   the active-level sort and filter controls.
5. Select a move to preview its placement while preserving blank-tile metadata.

### Feature status

Available in the current web app:

* Manual board and rack editing
* Reviewed-fixture workflow: only fixtures with `"reviewed": true` appear in Manual mode; new or edited fixtures marked false remain in Fixture Lab
* Keyboard hotkeys, Quick Place, collapsible controls, and undo support
* Shared desktop and mobile touch drag-and-drop tile placement
* Copy-paste JSON board/rack loading with format preview and validation
* Board-aware move generation, dictionary checks, wildcard handling, grouped
  ranking, lazy placement details, sorting, and score filtering
* Gameplay reference review and Fixture Lab correction workflows

The app opens at `/analyzer`, a temporary overview page for possible Dashboard, Practice Hub, or Analysis History work. Manual board is at `/analyzer/manual`; `/analyzer/references/single-turn` and `/analyzer/references/multi-turn` are the Gameplay References routes, while `/analyzer/results` is reached after analysis. The legacy `/analyzer/fixtures`, `/analyzer/references`, and `/analyzer/gameplay` routes redirect to their corresponding reference pages. Other analyzer routes remain in the router for the surrounding workflow but are not presented as primary navigation destinations.

### Copy-paste board and rack JSON

On mobile, open **Load JSON** from the clipboard button in the bottom action row, or choose a reviewed fixture under **Menu → Load position**. On desktop, use **Paste JSON** in the sidebar. Fixture Lab uses the same loader. There, **Load JSON** updates the editor and **Save & mark reviewed** saves the board and rack as the reviewed fixture. The compact format uses human Scrabble coordinates and a rack string:

```json
{
  "board": {
    "H8": "A",
    "I8": "T"
  },
  "rack": "LITRETO"
}
```

The loader also accepts these common variants:

* Fixture-shaped data: `{ "occupied_tiles": { "H8": "A" }, "rack": ["L", "I", "T"] }`
* Coordinate tile lists: `{ "board": [{ "coordinate": "H8", "letter": "A" }], "rack": "LITRETO" }`
* Engine row/column lists: `{ "board": [{ "row": 7, "col": 7, "letter": "A" }], "rack": "LITRETO" }` where row and column are zero-based.
* One-based row/column data when explicitly marked with `"coordinateSystem": "one-based"`.

Rack input can be a compact string, a letter array, or `{ "tiles": [...] }`; use `?` for a blank rack tile. Existing blank board tiles can use `{ "letter": "Q", "blank": true }`. Use **Preview** to validate the position. On mobile, **Review replacement** shows the new position before **Replace position** applies it over an existing board or rack.

On mobile, pull down from the top of the Manual Board and release when the **Release to refresh** indicator appears. It asks for confirmation when reloading would discard the current board, rack, or unfinished JSON. On desktop, **Refresh app** is in the header.

After analysis, Results exposes **Edit position**. It returns to Manual Analyzer with the analyzed board and rack restored, clears the old recommendations, and makes the existing Paste JSON, fixture, hotkey, and quick-place controls available again. This keeps position editing in one place instead of duplicating editing controls on the read-only Results screen.

### Shared board drag-and-drop

`ScrabbleBoard` is the reusable 15×15 board surface for Manual Analyzer, Fixture Lab, Gameplay Review, and the live game. Board pages provide their own state mutation callbacks; the board owns the common cell target contract and interaction surface.

Desktop browsers use the existing HTML5 `dragstart`/`dragover`/`drop` path. Mobile browsers do not reliably complete that native lifecycle for touch, so the shared `usePointerDragDrop` hook adds a small pointer-based path for touch and pen input. It finds the board cell under the pointer using the board’s `data-board-cell` and `data-board-key` attributes, then sends the same row/column drop callback used by desktop.

When a new editable page renders `ScrabbleBoard`, it should reuse the board editor or pointer-drag hook, pass pointer-start callbacks for rack and board tiles, and pass the click-suppression callback to the board. Rack tiles use `touch-none` so the browser does not interpret the gesture as page scrolling. Quick Place remains the intentional tap-based fallback for users who prefer selecting a letter and tapping squares.

### Local and deployment configuration

```bash
pnpm dev        # local Vite development server
pnpm typecheck  # TypeScript validation
pnpm build      # production client and server build
pnpm start      # run the standard Node production server
```

The repository contains both Vercel and Netlify deployment targets:

* Vercel uses `vercel.json`, builds the SPA with `pnpm run build:client`, serves `api/index.ts`, and includes fixture, gameplay-reference, and dictionary files in the serverless bundle.
* Netlify uses `netlify.toml`, publishes `dist/spa` from `npm run build:client`, and redirects `/api/*` to `netlify/functions/api.ts`.
* The production SPA includes PWA metadata and assets: `/manifest.webmanifest`, `/sw.js`, `/pwa-192.png`, and `/pwa-512.png`.

Reference documents use Supabase when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (or the legacy secret-key variable) are configured, with local JSON files as the fallback. The verified production site is [scrabble-analyzer.vercel.app](https://scrabble-analyzer.vercel.app), and its mutable fixture/gameplay data is stored in Supabase. Apply `supabase/migrations/20261129_reference_documents.sql`, then seed the table with `pnpm db:seed-references`.

## Portfolio readiness

The [portfolio asset index](../portfolio-screenshots/README.md) groups desktop, mobile and tablet captures by scene. The core story starts with three screens:

1. **Manual board** — responsive board setup, rack entry, Hotkeys, Quick Place, and fixture loading.
2. **Results and badge ranking** — ranked move recommendations, points, sorting, filtering, and visual rank badges.
3. **Reference Games** — verified turns, board correction, recorded alternatives, and review workflow.

Before publishing the portfolio, the remaining work is presentation and proof rather than another core feature:

* Capture clean, consistently cropped desktop and mobile screenshots. Remove browser chrome, network-address toasts, and unrelated development overlays.
* Add the verified live URL and deployment provider after a real production smoke test.
* Confirm production environment variables for Supabase and the dictionary/API services.
* Include the repository link, a short problem/solution description, the confirmed stack, and validation evidence (`pnpm typecheck`, `pnpm test`, and `pnpm build`).

---

## Overview

Scrabble Analyzer is designed for players who are playing physical or simulated Scrabble games and want intelligent move recommendations.

Instead of replacing the game itself, the application works as a support tool.

Users maintain:

* Board state
* Player rack state
* Tile bag state
* Turn state

The system computes:

* Top 10 word-group summaries per dictionary
* On-demand placement details for one selected word
* Highest immediate score recommendations
* Valid word placements
* Tile usage tracking
* Move history
* Replay history

The game simulation exists only to ensure that the AI calculations remain accurate.

---

# Goals

The application aims to:

* Help players discover stronger moves
* Simulate real-world Scrabble accurately
* Track game progress automatically
* Support multiple dictionary standards
* Provide a clean experience on desktop, mobile, and web

---

# Target Users

### Casual Players

Players learning Scrabble strategy and vocabulary.

### Competitive Players

Players wanting stronger move recommendations.

### Tournament Players

Players needing support using different official dictionaries.

---

# MVP Features

## Game Setup

* Start new game
* Two-player local gameplay
* Single device play
* Choose dictionary before game starts
* Initialize board state
* Initialize tile bag state

---

## Dictionary Support

Available dictionaries:

* TWL (Tournament Word List)
* CSW (Collins Scrabble Words)

Dictionary selection occurs before game creation.

Once selected:

* Entire game uses one dictionary only
* Validation follows chosen dictionary rules
* Suggestions only use chosen dictionary

---

## Board Features

* Standard 15×15 Scrabble board

* Drag-and-drop tile placement

* Manual tile placement support

* Board validation

* Premium tile support:

  * Double Letter
  * Triple Letter
  * Double Word
  * Triple Word

* Highlight newly placed tiles

---

## Player Features

Each player has:

* Rack
* Score
* Move history
* Turn order

Initial MVP:

* Player 1
* Player 2
* Shared device play

---

## AI Suggestion Engine

AI computes:

* Top 10 word-group summaries per dictionary
* On-demand placement details for one selected word
* Immediate score ranking
* Word placement coordinates
* Tile usage

Each suggestion includes:

* Word
* Score
* Starting coordinate
* Direction
* Tiles used

Example:

1.

Word:

QUIZ

Score:

52

Position:

H8

Direction:

Horizontal

Used Tiles:

Q U I Z

---

2.

Word:

JAZZ

Score:

48

Position:

G7

Direction:

Vertical

Used Tiles:

J A Z Z

---

## Move Validation

Before accepting a move:

System validates:

* Word exists
* Connected placement
* Tile ownership
* Premium score rules
* Board legality
* Dictionary legality

---

## Tile Tracking

The system tracks:

### Player rack

Current player letters

Example:

A D I O N T R

### Tile bag

Remaining unseen tiles

Example:

Remaining:

* A × 5
* E × 8
* Z × 1

### Used tiles

Letters already played

---

## Turn Flow

Turn sequence:

1. Player places tiles

2. Move validation

3. Score calculation

4. Remove used tiles

5. Prompt newly drawn letters

6. Update rack

7. Update tile bag

8. Compute AI suggestions

9. Save turn

10. Switch player

---

# Replay and History

The system stores:

* Move history
* Score history
* Board states
* Rack states
* Suggestions generated

Replay allows:

* Move-by-move navigation
* Previous board restoration
* Review of decisions

---

# Future Features (Post MVP)

Potential future improvements:

### Multiplayer Online

* User accounts
* Matchmaking
* Friends list

### Advanced AI Evaluation

Beyond immediate score:

* Rack leave analysis
* Defensive play
* Future board valuation
* Tile probability analysis
* Endgame strategy

### OCR Support

Potential features:

* Capture physical Scrabble board using camera
* Detect letters automatically
* Import board state

### AI Coaching

Potential recommendations:

* Explain why move was chosen
* Show better alternatives
* Teach strategy

---

# Out of Scope (MVP)

The MVP will NOT include:

* Online multiplayer
* Authentication
* Social features
* Chat
* Tournament mode
* AI opponent
* Camera board recognition
* Advanced strategic evaluation

---

# Technology Stack

## Frontend Web

* Next.js
* React
* TypeScript

---

## Mobile

* React Native

---

## Backend

* Django
* Django REST Framework

---

## Database

* PostgreSQL

---

## AI / Game Engine

Components:

* Dictionary engine
* Move generator
* Board validator
* Scoring engine
* Suggestion engine

---

# Proposed Project Structure

```txt
scrabble-analyzer/

├── backend/
│   ├── api/
│   ├── game_engine/
│   ├── dictionary/
│   ├── suggestions/
│   └── models/
│
├── frontend-web/
│   ├── components/
│   ├── pages/
│   ├── hooks/
│   └── services/
│
├── frontend-mobile/
│   ├── screens/
│   ├── components/
│   └── services/
│
├── docs/
│   ├── PRD.md
│   ├── Architecture.md
│   ├── Database.md
│   ├── API.md
│   ├── Roadmap.md
│   │
│   └── diagrams/
│       ├── er.md
│       ├── system.md
│       └── state-flow.md
│
└── README.md
```

---

# System Architecture

```mermaid
flowchart TD

A[React Native Mobile App]

B[Next.js Web App]

C[Django REST API]

D[PostgreSQL]

E[Dictionary Engine]

F[Move Generator]

G[Suggestion Engine]

A --> C

B --> C

C --> D

C --> E

E --> F

F --> G
```

---

# State Flow

```mermaid
flowchart TD

A[Start Game]

B[Choose Dictionary]

C[Initialize Board]

D[Player Places Tiles]

E[Validate Move]

F[Remove Used Tiles]

G[Prompt Drawn Letters]

H[Update Rack]

I[Update Tile Bag]

J[Compute Suggestions]

K[Save Turn]

L[Next Player]

A --> B

B --> C

C --> D

D --> E

E --> F

F --> G

G --> H

H --> I

I --> J

J --> K

K --> L
```

---

# Planned API Endpoints

```txt
POST /games/create

POST /games/{id}/move

POST /games/{id}/suggest

GET /games/{id}/history

GET /games/{id}/replay

GET /games/{id}/board

GET /games/{id}/rack

GET /games/{id}/scores
```

---

# MVP Roadmap

## Phase 1

Foundation

* Database setup
* Dictionary import
* Game models

---

## Phase 2

Board Interface

* Board UI
* Drag-and-drop
* Tile placement

---

## Phase 3

Game Logic

* Move validation
* Score calculation
* Tile tracking

---

## Phase 4

AI Suggestion Engine

* Move generation
* Top 10 word-group summaries per dictionary
* Score ranking

---

## Phase 5

History System

* Replay
* Move history
* Score history

---

## Phase 6

Cross Platform Deployment

* Web application
* Android application
* iOS application

---

# Current Status

Status:

MVP in development

Current focus:

* Product definition
* Architecture planning
* Documentation creation

---

# License

To be determined
