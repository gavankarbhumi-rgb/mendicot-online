# MENDICOT — Online multiplayer

A real-time, room-code multiplayer Mendicot web app built with Node.js, Express and Socket.IO.

## Run locally
1. Install Node.js 18 or newer.
2. In this folder run `npm install`
3. Run `npm start`
4. Open `http://localhost:3000` in your browser.

For friends on the same Wi-Fi, use your computer's local IP and port 3000.

## Deploy publicly
Deploy this folder to a Node.js host that supports persistent WebSocket connections (for example Render, Railway or a VPS).
- Build command: `npm install`
- Start command: `npm start`
- The app reads the hosting provider's `PORT` environment variable.
- Use a persistent service, not static-only hosting.

## Game implementation notes
- Private six-character room codes; 4, 6 and 8 seat tables.
- Players sit in alternating Team A / Team B seats.
- Server-side shuffle, dealing, turn validation, follow-suit enforcement and trick resolution.
- The trump suit is selected automatically from the undealt cards.
- Team score counts captured 10s; all four 10s in one team's tricks triggers the Mendicot win condition.
- 6-player games deal 8 cards each; 8-player games deal 6 cards each. The remaining four cards are not dealt.

## Important rules note
Mendicot has regional and house-rule variations, especially for player counts beyond the classic four-player game, trump selection and end-of-round scoring. This starter implements a consistent playable variant, not a claim that every local table uses these exact rules. Confirm your group's rules before a competitive/public tournament.
