// Optional home server for Game Box: serves the site and relays room messages.
// It never sees game rules and stores nothing; the host's phone runs every game.
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PUBLIC = ["app", "birthday", "content", "couples", "icons", "vendor"];
const PUBLIC_FILES = ["index.html", "favicon.svg", "manifest.webmanifest", "sw.js"];
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json",
};
const LIMITS = { rooms: 500, guests: 24, bytes: 128 * 1024, perSecond: 60, grace: 120_000 };

async function serve(req, res) {
  const { pathname } = new URL(req.url, "http://localhost");
  if (pathname === "/config.json") {
    // Tells the site to use this very server for rooms.
    res.writeHead(200, { "content-type": TYPES[".json"], "cache-control": "no-store" });
    return res.end(JSON.stringify({ relay: "self" }));
  }
  let path = normalize(decodeURIComponent(pathname)).replace(/^[/\\]+/, "");
  if (path === "" || path.endsWith(sep)) path += "index.html";
  const allowed = PUBLIC_FILES.includes(path) || PUBLIC.includes(path.split(sep)[0]);
  if (!["GET", "HEAD"].includes(req.method) || !allowed) throw new Error("not found");
  const file = join(ROOT, path);
  const info = await stat(file);
  if (info.isDirectory()) {
    res.writeHead(301, { location: `${pathname}/` });
    return res.end();
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "content-length": info.size, "cache-control": "no-cache" });
  if (req.method === "HEAD") return res.end();
  createReadStream(file).pipe(res);
}

export function startServer({ port = 8080, host = "0.0.0.0", grace = LIMITS.grace, origins = [] } = {}) {
  const http = createServer((req, res) => {
    serve(req, res).catch(() => { if (!res.headersSent) res.writeHead(404, { "content-type": "text/plain" }); res.end("Not found"); });
  });
  const rooms = new Map(); // code -> { key, host, guests: Map(cid -> socket), timer }
  const wss = new WebSocketServer({
    server: http, path: "/relay", maxPayload: LIMITS.bytes,
    // Same-origin pages, plus any extra sites listed in ORIGINS.
    verifyClient: ({ origin, req }) => {
      if (!origin) return true;
      try { return new URL(origin).host === req.headers.host || origins.includes(origin); } catch { return false; }
    },
  });
  let ids = 0;
  const post = (socket, message) => socket?.readyState === 1 && socket.send(JSON.stringify(message));

  function closeRoom(code) {
    const room = rooms.get(code);
    if (!room) return;
    clearTimeout(room.timer);
    rooms.delete(code);
    room.guests.forEach((guest) => guest.close());
  }

  function hello(socket, { t, code, key }) {
    if (typeof code !== "string" || !/^[A-Z]{4}$/.test(code)) return socket.close();
    const room = rooms.get(code);
    if (t === "host" && typeof key === "string" && key.length >= 16) {
      if (room && room.key !== key) return post(socket, { t: "taken" });
      if (!room && rooms.size >= LIMITS.rooms) return post(socket, { t: "busy" });
      const mine = room ?? { key, guests: new Map() };
      clearTimeout(mine.timer);
      const old = mine.host;
      mine.host = socket;
      old?.close();
      rooms.set(code, mine);
      socket.role = { code, room: mine, host: true };
      post(socket, { t: "ok" });
      mine.guests.forEach((_guest, cid) => post(socket, { t: "open", cid }));
    } else if (t === "join") {
      if (!room) return post(socket, { t: "missing" });
      if (room.guests.size >= LIMITS.guests) return post(socket, { t: "full" });
      const cid = `r${++ids}`;
      room.guests.set(cid, socket);
      socket.role = { code, room, cid };
      post(socket, { t: "ok" });
      post(room.host, { t: "open", cid });
    } else socket.close();
  }

  wss.on("connection", (socket) => {
    let budget = LIMITS.perSecond;
    let last = Date.now();
    socket.alive = true;
    socket.on("pong", () => { socket.alive = true; });
    socket.on("error", () => socket.terminate());
    socket.on("message", (data) => {
      const now = Date.now();
      budget = Math.min(LIMITS.perSecond * 3, budget + ((now - last) / 1000) * LIMITS.perSecond);
      last = now;
      const { role } = socket;
      // A host talks to everyone at once, so only guests are rate limited.
      if (!role?.host && --budget < 0) return socket.close();
      let message;
      try { message = JSON.parse(data); } catch { return socket.close(); }
      if (typeof message !== "object" || message === null) return socket.close();
      if (!role) return hello(socket, message);
      if (role.host) {
        if (role.room.host !== socket) return;
        if (message.t === "msg") post(role.room.guests.get(message.cid), { t: "msg", d: message.d });
        if (message.t === "drop") role.room.guests.get(message.cid)?.close();
        if (message.t === "end") closeRoom(role.code);
      } else if (message.t === "msg") post(role.room.host, { t: "msg", cid: role.cid, d: message.d });
    });
    socket.on("close", () => {
      const { role } = socket;
      if (!role) return;
      if (!role.host) {
        if (role.room.guests.delete(role.cid)) post(role.room.host, { t: "close", cid: role.cid });
      } else if (role.room.host === socket) {
        // The host's phone may just be asleep or refreshing. Keep the room for a while.
        role.room.host = null;
        role.room.timer = setTimeout(closeRoom, grace, role.code).unref();
      }
    });
  });

  const beat = setInterval(() => {
    wss.clients.forEach((socket) => {
      if (!socket.alive) return socket.terminate();
      socket.alive = false;
      socket.ping();
    });
  }, 25_000);

  return new Promise((resolve) => {
    http.listen(port, host, () => resolve({
      port: http.address().port,
      rooms,
      close: () => new Promise((done) => {
        clearInterval(beat);
        rooms.forEach((room) => clearTimeout(room.timer));
        wss.clients.forEach((socket) => socket.terminate());
        wss.close();
        http.close(done);
        http.closeAllConnections();
      }),
    }));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { port } = await startServer({
    port: Number(process.env.PORT ?? 8080),
    host: process.env.HOST ?? "0.0.0.0",
    origins: (process.env.ORIGINS ?? "").split(",").map((origin) => origin.trim()).filter(Boolean),
  });
  console.log(`Game Box is on http://localhost:${port}`);
}
