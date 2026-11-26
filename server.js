
const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const path = require("path");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, "public")));

const rooms = new Map();

wss.on("connection", (ws) => {
  ws.on("message", (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }

    if (msg.type === "join") {
      const code = String(msg.code || "").toUpperCase();
      if (!code) return;

      ws.roomCode = code;
      if (!rooms.has(code)) rooms.set(code, new Set());
      rooms.get(code).add(ws);

      ws.send(JSON.stringify({
        type: "joined",
        code,
        players: rooms.get(code).size
      }));

      for (const client of rooms.get(code)) {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: "players",
            count: rooms.get(code).size
          }));
        }
      }
      return;
    }

    if (ws.roomCode && rooms.has(ws.roomCode)) {
      for (const client of rooms.get(ws.roomCode)) {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(data.toString());
        }
      }
    }
  });

  ws.on("close", () => {
    const code = ws.roomCode;
    if (!code || !rooms.has(code)) return;
    rooms.get(code).delete(ws);

    for (const client of rooms.get(code)) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({
          type: "players",
          count: rooms.get(code).size
        }));
      }
    }

    if (rooms.get(code).size === 0) rooms.delete(code);
  });
});

app.get("/health", (req, res) => res.send("Server is running"));

const port = process.env.PORT || 3000;
server.listen(port, "0.0.0.0", () => {
  console.log(`Server running on port ${port}`);
});
