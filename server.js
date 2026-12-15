const http = require("http");
const WebSocket = require("ws");

const PORT = process.env.PORT || 10000;
const MAX_PLAYERS = 4;
const rooms = new Map();

const server = http.createServer((req, res) => {
  if (req.url === "/healthz") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ok: true, service: "tornado-hunter-multiplayer" }));
  }
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("Tornado Hunter multiplayer server is running.");
});

const wss = new WebSocket.Server({ server });

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function broadcast(room, data, except = null) {
  for (const client of room.clients) if (client !== except) send(client, data);
}
function cleanRoom(code) {
  const room = rooms.get(code);
  if (room && room.clients.size === 0) rooms.delete(code);
}

wss.on("connection", (ws) => {
  ws.roomCode = null;
  ws.playerId = null;

  ws.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); }
    catch { return send(ws, { type: "error", message: "Invalid message format." }); }

    if (msg.type === "join") {
      const code = String(msg.room || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
      const playerId = String(msg.playerId || "").slice(0, 40);
      const playerName = String(msg.name || "Player").slice(0, 20);
      if (!code || !playerId) return send(ws, { type: "error", message: "Room code and player ID are required." });

      let room = rooms.get(code);
      if (!room) {
        room = { clients: new Set(), players: new Map(), vehicle: null };
        rooms.set(code, room);
      }
      if (room.clients.size >= MAX_PLAYERS) return send(ws, { type: "error", message: "This lobby is full (maximum 4 players)." });

      ws.roomCode = code;
      ws.playerId = playerId;
      ws.playerName = playerName;
      room.clients.add(ws);
      room.players.set(playerId, { id: playerId, name: playerName });
      send(ws, { type: "joined", room: code, players: [...room.players.values()], vehicle: room.vehicle });
      broadcast(room, { type: "player-joined", player: { id: playerId, name: playerName } }, ws);
      return;
    }

    const room = ws.roomCode && rooms.get(ws.roomCode);
    if (!room) return send(ws, { type: "error", message: "Join a lobby first." });

    if (msg.type === "player-state") {
      broadcast(room, {
        type: "player-state",
        playerId: ws.playerId,
        state: msg.state
      }, ws);
    } else if (msg.type === "vehicle-state") {
      // The first player in the room is the driver; the server relays the shared vehicle state.
      if ([...room.players.keys()][0] !== ws.playerId) {
        return send(ws, { type: "error", message: "Only the driver can control the shared vehicle." });
      }
      room.vehicle = msg.state;
      broadcast(room, { type: "vehicle-state", playerId: ws.playerId, state: msg.state }, ws);
    } else if (msg.type === "game-event") {
      broadcast(room, { type: "game-event", playerId: ws.playerId, event: msg.event }, ws);
    }
  });

  ws.on("close", () => {
    const code = ws.roomCode;
    const room = code && rooms.get(code);
    if (!room) return;
    room.clients.delete(ws);
    room.players.delete(ws.playerId);
    broadcast(room, { type: "player-left", playerId: ws.playerId });
    cleanRoom(code);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Tornado Hunter multiplayer server listening on ${PORT}`);
});
