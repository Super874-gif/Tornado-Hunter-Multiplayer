# Tornado Hunter 3D Multiplayer Server

A small WebSocket room relay for up to four players per lobby.

## Deploy on Render
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Health check path: `/healthz`
- The server listens on `0.0.0.0` and uses Render's `PORT`.

## WebSocket endpoint
After deployment, use `wss://YOUR-SERVICE.onrender.com` from the game client.

## Message protocol
Join:
`{"type":"join","room":"ABCD","playerId":"unique-id","name":"Player"}`

Server messages include `joined`, `player-joined`, `player-left`, `player-state`,
`vehicle-state`, `game-event`, and `error`.

Client messages after joining:
- `{"type":"player-state","state":{...}}`
- `{"type":"vehicle-state","state":{...}}` (first player in room only)
- `{"type":"game-event","event":{...}}`

This server supplies lobby transport only. The game HTML still needs to connect to
this WebSocket endpoint and apply incoming player/vehicle states in its 3D scene.
