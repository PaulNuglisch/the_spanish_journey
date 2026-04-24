# The Spanish Journey

Project definition and structure (Phase 1: concept and scope, no coding yet).

## 1) Vision

Build a web-based multiplayer game that helps people practice **Spanish speaking and listening** at all levels.

- Main goal: improve real conversational Spanish through short, interactive challenges.
- In-game goal: win by points, map progress, or a hybrid model (to be finalized).
- Access goal: anyone can join quickly from a phone using a web link.

## 2) Core Product Idea

Players join a live session, take turns completing Spanish challenge cards, and earn points for successful communication under time pressure.

- Every player uses a phone.
- The host shares a link/session code.
- No complex setup required before playing.

## 3) Screen Flow

### Start Screen
- User opens the web link.
- User chooses:
  - `Create Session`
  - `Join Session`

### Player Screen
- After joining/creating a session, player enters:
  - Name
  - Spanish level (example: A1, A2, B1, B2, C1, C2)
- Player presses `Play`.

### Session Screen (Lobby)
- Shows current players in the session.
- Host can start the game when ready.

### Game Screen
- Main view shows either:
  - Map progress, or
  - Scoreboard
- System chooses turn order.
- Active player receives one challenge card.

## 4) Turn System

1. Select active player (based on turn order).
2. Draw one card.
3. Start timer.
4. Active player performs the challenge in Spanish.
5. Other players perform their own supporting role.
6. Round is evaluated.
7. Award points.
8. Next player turn starts.

## 5) Card Structure

Each card should include:

- **Valuation**: point value linked to difficulty.
- **Exercise**: action prompt for communication (examples below).
- **Objective**: clear success target for scoring.
- **Time limit**: challenge must be completed within time.
- **Hints/help**: optional support shown after delay or on request.
- **Others' task**: if you are not the active player, you still do something.

### Example Exercises
- Explain the word "car" without translating directly.
- Ask `<PLAYER 3>` out for a drink.
- Explain to `<PLAYER 4>` that you want to eat later because you do not feel well.

## 6) Scoring Model (Current Draft)

Base rule:
- If objective is reached in time: player gets full card points.
- If objective is not reached: player still gets `1` base point for trying.

Optional bonuses (can be enabled later):
- +1 for correct target grammar.
- +1 for clear pronunciation (peer vote or host vote).

## 7) Win Condition Options (Needs Final Decision)

You flagged this as unclear. These are the best options:

### Option A: Points Mode
- Play fixed number of rounds.
- Highest score wins.

### Option B: Map Mode
- Points convert to map movement.
- First player/team to finish map wins.

### Option C (Recommended): Hybrid
- Match ends when map is finished **or** round cap is reached.
- Winner = highest score, with map completion as strong progress feedback.

Why Hybrid:
- Keeps strategic scoring.
- Gives strong visual motivation (map progress).
- Prevents games from dragging too long.

## 8) Level Design for All Spanish Levels

Card difficulty should scale by player level:

- A1-A2: simple vocabulary, short sentence goals.
- B1-B2: situational dialogues, persuasion, explanation.
- C1-C2: nuanced argumentation, emotion, tone control, roleplay constraints.

Level can affect:
- Card difficulty pool
- Time limit
- Hint strength

## 9) Non-Active Player Engagement

To keep everyone involved every turn:

- Listener mission (spot target words/grammar).
- Follow-up question role.
- Judge/vote role for objective completion.
- Bonus micro-task tied to active card context.

## 10) MVP Scope (First Build Target)

Include:
- Session creation/join flow
- Player setup (name + level)
- Lobby with player list + host start
- Turn order and card delivery
- Timer
- Basic scoring (`success points`, `failure = 1 point`)
- Live scoreboard

Can wait for later:
- Advanced map animations
- Voice recognition scoring
- Accounts/profiles
- Match history/statistics

## 11) Suggested Data Model (Conceptual)

- `Session`: id, host, state, players, round, settings
- `Player`: id, name, level, score, connection status
- `Card`: id, difficulty, valuation, prompt, objective, timeLimit, hints, othersTask
- `Turn`: sessionId, playerId, cardId, startTime, endTime, outcome
- `ScoreEvent`: playerId, turnId, pointsAwarded, reason

## 12) Open Decisions Before Coding

1. Final win condition (A, B, or C).
2. Who validates success each turn (host, peer vote, or mixed).
3. Maximum players per session.
4. Default game length (round cap/time cap).
5. Minimum first card set size for MVP.

---

If this structure looks right, next step is to convert this README into:
- a technical architecture outline, and
- an MVP implementation plan (without full coding yet, if you prefer).

## 13) Current MVP Implementation Status

Implemented now:
- Start page UI with `Create Session` and `Join Session`.
- Player setup page for name + Spanish level.
- Rough session page with session code + joined player list + score display.
- Turn-based `Drag Card` button (one active player at a time, rotating order).
- Backend endpoints for creating and joining sessions.
- In-memory session store for fast local testing.

### Run locally

Requirements:
- Node.js 18+

Commands:
```bash
npm start
```

Open in browser:
```text
http://localhost:3000
```

Optional for deployment:
```bash
HOST=0.0.0.0 PORT=3000 npm start
```

### API (MVP)

- `POST /api/sessions` -> create a session code
- `POST /api/sessions/join` with `{ "sessionCode": "ABC123" }` -> validate session code before redirecting to player page
- `POST /api/sessions/join` with `{ "sessionCode": "ABC123", "name": "Ana", "spanishLevel": "B1" }` -> add player to session
- `POST /api/sessions/:code/participants` with `{ "name": "Ana", "spanishLevel": "B1" }` -> add player to session
- `GET /api/sessions/:code` -> fetch session metadata and current joined players (including `score`)
- `POST /api/sessions/:code/draw-card` with `{ "participantId": "<id>" }` -> active player drags one card, then turn moves to next player
- `GET /api/health` -> basic health check
