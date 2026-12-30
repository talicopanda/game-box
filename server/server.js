// Optional home server for Game Box: serves the site and relays room messages.
// It never sees game rules and stores nothing; the host's phone runs every game.
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { isIP } from "node:net";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PUBLIC = ["app", "content", "couples", "icons", "vendor"];
const PUBLIC_FILES = ["index.html", "favicon.svg", "manifest.webmanifest", "sw.js"];
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json",
};
// Any of these can be passed to startServer.
const LIMITS = {
  rooms: 500, guests: 24, bytes: 128 * 1024, grace: 120_000,
  hello: 10_000, // how long a new connection has to say what it wants
  perSecond: 60, // messages from a guest; big ones count as several
  hostPerSecond: 2000, // a host talks to everyone at once
  buffered: 1024 * 1024, // waiting for a phone that isn't reading
  perAddress: 64, // connections; a whole party can share one address
  misses: 5, // wrong room codes before an address is slowed down
  slow: 1000, // then one attempt at a time, this far apart
  queue: 4000, // and nobody waits longer than this
  forget: 600_000,
};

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
    // Built from the cleaned path, so it always stays on this site.
    res.writeHead(301, { location: `/${path.split(sep).map(encodeURIComponent).join("/")}/` });
    return res.end();
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "content-length": info.size, "cache-control": "no-cache" });
  if (req.method === "HEAD") return res.end();
  createReadStream(file).pipe(res);
}

const isLocal = (address) => address === "::1" || address.startsWith("127.");
const unwrap = (address = "") => address.replace(/^::ffff:(?=\d+\.)/i, "");

// Who is connecting. A forwarded address is only believed when the owner named the header
// and the connection comes from a proxy on this machine. IPv6 homes get a whole block of
// addresses, so only the first half counts.
export function addressOf(req, header) {
  const direct = unwrap(req.socket.remoteAddress);
  const told = header && isLocal(direct) ? unwrap(String(req.headers[header.toLowerCase()] ?? "").split(",").at(-1).trim()) : "";
  const address = isIP(told) ? told : direct;
  if (isIP(address) !== 6) return address;
  const [head, tail] = address.split("%")[0].split("::").map((half) => half.split(":").filter(Boolean));
  const parts = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill("0"), ...tail] : head;
  return parts.slice(0, 4).map((part) => parseInt(part, 16).toString(16)).join(":");
}

export function startServer({ port = 8080, host = "0.0.0.0", origins = [], ipHeader = "", ...changes } = {}) {
  const limits = { ...LIMITS, ...changes };
  const http = createServer((req, res) => {
    serve(req, res).catch(() => { if (!res.headersSent) res.writeHead(404, { "content-type": "text/plain" }); res.end("Not found"); });
  });
  const rooms = new Map(); // code -> { key, host, guests: Map(cid -> socket), timer }
  const visitors = new Map(); // address -> { open, misses, seen, free }
  const visitor = (address) => {
    if (!visitors.has(address)) visitors.set(address, { open: 0, misses: 0, seen: Date.now(), free: 0 });
    return visitors.get(address);
  };
  // Same-origin pages, plus any extra sites listed in ORIGINS.
  const welcome = (origin, req) => {
    if (!origin) return true;
    try { return new URL(origin).host === req.headers.host || origins.includes(origin); } catch { return false; }
  };
  const wss = new WebSocketServer({
    server: http, path: "/relay", maxPayload: limits.bytes,
    verifyClient: ({ origin, req }, answer) => {
      if (!welcome(origin, req)) return answer(false, 401);
      if ((visitors.get(addressOf(req, ipHeader))?.open ?? 0) >= limits.perAddress) return answer(false, 429);
      answer(true);
    },
  });
  let ids = 0;
  function post(socket, message) {
    if (socket?.readyState !== 1) return;
    const text = JSON.stringify(message);
    // A phone that stopped reading reconnects by itself and gets a fresh screen.
    if (socket.bufferedAmount > limits.buffered) return socket.terminate();
    socket.send(text);
  }

  function closeRoom(code) {
    const room = rooms.get(code);
    if (!room) return;
    clearTimeout(room.timer);
    rooms.delete(code);
    room.guests.forEach((guest) => guest.close());
  }

  function missed(socket, reply) {
    const now = Date.now();
    socket.misses = (socket.misses ?? 0) + 1;
    Object.assign(socket.from, { misses: socket.from.misses + 1, seen: now });
    post(socket, reply);
    if (socket.misses >= limits.misses) socket.close();
  }

  // After too many wrong codes, everything from that address waits in one line, right codes too.
  function greet(socket, message) {
    const { from } = socket;
    if (from.misses < limits.misses) return hello(socket, message);
    const now = Date.now();
    const wait = Math.max(0, from.free - now);
    if (wait > limits.queue) { post(socket, { t: "busy" }); return socket.close(); }
    from.free = now + wait + limits.slow;
    socket.waiting = true;
    setTimeout(() => {
      socket.waiting = false;
      if (socket.readyState === 1) hello(socket, message);
    }, wait).unref();
  }

  function hello(socket, { t, code, key }) {
    if (typeof code !== "string" || !/^[A-Z]{4}$/.test(code)) return socket.close();
    const room = rooms.get(code);
    if (t === "host" && typeof key === "string" && key.length >= 16) {
      if (room && room.key !== key) return missed(socket, { t: "taken" });
      if (!room && rooms.size >= limits.rooms) return post(socket, { t: "busy" });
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
      if (!room) return missed(socket, { t: "missing" });
      if (room.guests.size >= limits.guests) return post(socket, { t: "full" });
      const cid = `r${++ids}`;
      room.guests.set(cid, socket);
      socket.role = { code, room, cid };
      post(socket, { t: "ok" });
      post(room.host, { t: "open", cid });
    } else socket.close();
  }

  function handle(socket, data) {
    const message = JSON.parse(data);
    if (typeof message !== "object" || message === null || socket.waiting) return socket.close();
    const { role } = socket;
    if (!role) return greet(socket, message);
    if (role.host) {
      if (role.room.host !== socket) return;
      if (message.t === "msg") post(role.room.guests.get(message.cid), { t: "msg", d: message.d });
      if (message.t === "drop") role.room.guests.get(message.cid)?.close();
      if (message.t === "end") closeRoom(role.code);
    } else if (message.t === "msg") post(role.room.host, { t: "msg", cid: role.cid, d: message.d });
  }

  wss.on("connection", (socket, req) => {
    const from = (socket.from = visitor(addressOf(req, ipHeader)));
    from.open += 1;
    from.seen = Date.now();
    let rate = limits.perSecond;
    let budget = rate;
    let last = Date.now();
    const timer = setTimeout(() => { if (!socket.role) socket.close(); }, limits.hello);
    socket.alive = true;
    socket.on("pong", () => { socket.alive = true; });
    socket.on("error", () => socket.terminate());
    socket.on("message", (data) => {
      const now = Date.now();
      if (socket.role?.host && rate !== limits.hostPerSecond) budget = rate = limits.hostPerSecond;
      budget = Math.min(rate * 3, budget + (Math.max(0, now - last) / 1000) * rate) - 1 - data.length / 4096;
      last = now;
      if (budget < 0) return socket.close();
      // Whatever is wrong with a message, only the phone that sent it is affected.
      try { handle(socket, data); } catch { socket.close(); }
    });
    socket.on("close", () => {
      clearTimeout(timer);
      from.open -= 1;
      const { role } = socket;
      if (!role) return;
      if (!role.host) {
        if (role.room.guests.delete(role.cid)) post(role.room.host, { t: "close", cid: role.cid });
      } else if (role.room.host === socket) {
        // The host's phone may just be asleep or refreshing. Keep the room for a while.
        role.room.host = null;
        role.room.timer = setTimeout(closeRoom, limits.grace, role.code).unref();
      }
    });
  });

  const beat = setInterval(() => {
    wss.clients.forEach((socket) => {
      if (!socket.alive) return socket.terminate();
      socket.alive = false;
      socket.ping();
    });
    visitors.forEach((from, address) => {
      if (Date.now() - from.seen < limits.forget) return;
      if (from.open) from.misses = 0;
      else visitors.delete(address);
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
    ipHeader: process.env.CLIENT_IP_HEADER ?? "",
    origins: (process.env.ORIGINS ?? "").split(",").map((origin) => origin.trim()).filter(Boolean),
  });
  console.log(`Game Box is on http://localhost:${port}`);
}
