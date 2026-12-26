# Mendicot Online — Complete Upgrade

Express + Socket.IO multiplayer Mendicot game with computer seats, room codes, text chat, and WebRTC voice controls (open mic and push-to-talk).

## Run locally

```bash
npm install
npm start
```

Open `http://localhost:3000`.

## Hukum Banana rules implemented

- Hukum is **not** selected at the beginning of the game.
- The first card played leads the suit for that trick.
- A player must follow the lead suit whenever they have it.
- If a player has no card of the lead suit, they may play any card. In Hukum Banana, the suit of the first such off-suit card becomes Hukum for the rest of the game.
- Hukum beats the lead suit. If multiple Hukum cards are played, the highest Hukum rank wins. If no Hukum is played, the highest card of the lead suit wins.
- Hukum is set only once and never changes during that game.

## Hukum Chupana

The server selects a hidden Hukum card and keeps its identity private until a valid reveal. The reveal button is usable only by the player whose turn it is and only when they cannot follow the lead suit. The implementation removes one unseen reserve card from each other hand so all seats retain equal playable hand sizes; this is a house-rule choice and should be confirmed against your group's local rules.

## Teams and scoring

Seats alternate teams: seats 1, 3, 5, 7 are Team A; seats 2, 4, 6, 8 are Team B. Tens captured in tricks are added to the winning team's score. Computer players use a basic legal-card strategy, not advanced AI.

## Voice

Voice uses WebRTC peer-to-peer audio with STUN by default. For more reliable connections across restrictive mobile networks, configure Render environment variables `TURN_URL`, `TURN_USERNAME`, and `TURN_CREDENTIAL` with credentials from a TURN provider. Voice has not been certified across all phone networks; test it with the actual devices before game night.

## Deploy

Push the contents of `mendicot_base` to the GitHub repository root and let Render deploy the latest commit. `render.yaml` configures the Render web service.

## Important testing note

The JavaScript has been syntax-checked, but this is not a substitute for a complete four-phone end-to-end game test. Rooms are stored in server memory and disappear if the Render service restarts.
