# Mendicot Online — upgraded build

Node.js + Express + Socket.IO multiplayer Mendicot game.

## Included
- Private online rooms with shareable room codes.
- 4, 6 or 8 seats; computer mode fills the other seats with basic legal-play bots.
- Hukum Banana: host chooses the trump suit openly before play.
- Hukum Chupana: server selects a hidden card; its identity is not sent to clients until a valid reveal. The reveal request is checked server-side and can be used once, only by the player whose turn it is when they cannot follow the lead suit.
- Played cards show the player name; current player and own seat are highlighted.
- Responsive landscape-first table layout, personal hand/name/team, score, text chat.
- WebRTC voice chat with open mic, push-to-talk, mute and speaker controls. Socket.IO is used only for signaling; audio is peer-to-peer.

## Run locally
```bash
npm install
npm start
```
Open http://localhost:3000.

## Deploy on Render
Use the existing `render.yaml` / Node web service. Build command: `npm install`. Start command: `npm start`.

## Voice networking note
The client uses public STUN servers by default. Some mobile carriers, Wi-Fi networks and strict NATs require a TURN relay for reliable audio. For production, add these Render environment variables from a TURN provider:
- `TURN_URL` (for example, the provider's `turn:` or `turns:` URL)
- `TURN_USERNAME`
- `TURN_CREDENTIAL`

The `/ice-config` endpoint supplies those values to WebRTC when configured. Without TURN, voice may work on many networks but cannot be guaranteed across every city/network combination. Browser microphone permission and HTTPS are required; Render's public URL is HTTPS.

## Game notes
This is a playable implementation of the requested house-rule flow, not a certified tournament rules engine. The hidden-Hukum round keeps all players on equal playable hand sizes by reserving one hidden card and trimming one additional unseen card from each other hand. Confirm local house rules before treating 6/8-player scoring as official.
