import test from "node:test";
import assert from "node:assert/strict";
import { get } from "node:http";
import { WebSocket } from "ws";
import { addressOf, startServer } from "./server.js";

const KEY = "k".repeat(24);

const closed = (socket) => new Promise((r) => (socket.readyState === WebSocket.CLOSED ? r() : socket.on("close", r)));

async function setup(t, options) {
  const server = await startServer({ port: 0, host: "127.0.0.1", ...options });
  t.after(() => server.close());
  const connect = (first, headers) => new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${server.port}/relay`, { headers });
    const inbox = [];
    const waiting = [];
    socket.on("message", (data) => { const message = JSON.parse(data); const next = waiting.shift(); if (next) next(message); else inbox.push(message); });
    socket.next = () => (inbox.length ? Promise.resolve(inbox.shift()) : new Promise((r) => waiting.push(r)));
    socket.post = (message) => socket.send(JSON.stringify(message));
    socket.on("open", () => { socket.post(first); resolve(socket); });
    socket.on("error", reject);
  });
  return { server, connect, url: `http://127.0.0.1:${server.port}` };
}

test("relays between a host and a guest, both ways", async (t) => {
  const { connect } = await setup(t);
  const host = await connect({ t: "host", code: "BCDF", key: KEY });
  assert.deepEqual(await host.next(), { t: "ok" });
  const guest = await connect({ t: "join", code: "BCDF" });
  assert.deepEqual(await guest.next(), { t: "ok" });
  const { cid } = await host.next();
  guest.post({ t: "msg", d: { hi: 1 } });
  assert.deepEqual(await host.next(), { t: "msg", cid, d: { hi: 1 } });
  host.post({ t: "msg", cid, d: "yo" });
  assert.deepEqual(await guest.next(), { t: "msg", d: "yo" });
  guest.close();
  assert.deepEqual(await host.next(), { t: "close", cid });
});

test("a room can only be reclaimed with its key, and survives the host refreshing", async (t) => {
  const { connect } = await setup(t);
  const host = await connect({ t: "host", code: "BCDF", key: KEY });
  await host.next();
  const guest = await connect({ t: "join", code: "BCDF" });
  await guest.next();
  const thief = await connect({ t: "host", code: "BCDF", key: "x".repeat(24) });
  assert.deepEqual(await thief.next(), { t: "taken" });
  host.close();
  const back = await connect({ t: "host", code: "BCDF", key: KEY });
  assert.deepEqual(await back.next(), { t: "ok" });
  assert.equal((await back.next()).t, "open", "the waiting guest is announced again");
});

test("an abandoned room closes, and unknown rooms are refused", async (t) => {
  const { connect, server } = await setup(t, { grace: 30 });
  const host = await connect({ t: "host", code: "BCDF", key: KEY });
  await host.next();
  host.close();
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(server.rooms.size, 0);
  const guest = await connect({ t: "join", code: "BCDF" });
  assert.deepEqual(await guest.next(), { t: "missing" });
});

test("other websites can't use the relay unless they are listed", async (t) => {
  const { connect } = await setup(t, { origins: ["https://games.scopinho.com"] });
  await assert.rejects(connect({ t: "join", code: "BCDF" }, { origin: "https://evil.example" }));
  const ok = await connect({ t: "join", code: "BCDF" }, { origin: "https://games.scopinho.com" });
  assert.deepEqual(await ok.next(), { t: "missing" });
});

test("serves the site, points it at this relay, and nothing else", async (t) => {
  const { url } = await setup(t);
  assert.match(await (await fetch(`${url}/`)).text(), /Game Box/);
  assert.deepEqual(await (await fetch(`${url}/config.json`)).json(), { relay: "self" });
  assert.equal((await fetch(`${url}/app/main.js`)).headers.get("content-type"), "text/javascript; charset=utf-8");
  for (const path of ["/server/server.js", "/.git", "/package.json", "/app/..%2fpackage.json", "/%2e%2e/%2e%2e/etc/passwd", "/app/nope.js"]) {
    assert.equal((await fetch(url + path)).status, 404, path);
  }
});

test("garbage doesn't crash it", async (t) => {
  const { connect, url } = await setup(t);
  const socket = await connect({ t: "join", code: 5 });
  await new Promise((r) => socket.on("close", r));
  const other = await connect(null);
  await new Promise((r) => other.on("close", r));
  assert.equal((await fetch(`${url}/%E0%A4%A`)).status, 404);
});

test("a message nested too deeply only disconnects whoever sent it", async (t) => {
  const { connect } = await setup(t);
  const host = await connect({ t: "host", code: "BCDF", key: KEY });
  await host.next();
  const guest = await connect({ t: "join", code: "BCDF" });
  await guest.next();
  await host.next();
  guest.send(`{"t":"msg","d":${"[".repeat(60_000)}${"]".repeat(60_000)}}`);
  await closed(guest);
  assert.equal((await host.next()).t, "close", "the host is still there");
  const other = await connect({ t: "join", code: "BCDF" });
  assert.deepEqual(await other.next(), { t: "ok" });
});

test("a connection that never says what it wants is closed", async (t) => {
  const { connect } = await setup(t, { hello: 40 });
  const refused = await connect({ t: "join", code: "BCDF" });
  await closed(refused);
  const host = await connect({ t: "host", code: "BCDF", key: KEY });
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(host.readyState, WebSocket.OPEN);
});

test("one address can only hold so many connections", async (t) => {
  const { connect } = await setup(t, { perAddress: 2 });
  const host = await connect({ t: "host", code: "BCDF", key: KEY });
  const guest = await connect({ t: "join", code: "BCDF" });
  await assert.rejects(connect({ t: "join", code: "BCDF" }), /429/);
  guest.close();
  await host.next();
  await host.next();
  assert.equal((await host.next()).t, "close");
  await connect({ t: "join", code: "BCDF" });
});

test("a forwarded address counts only when the owner named the header, and only from this machine", async (t) => {
  const req = (remoteAddress, headers = {}) => ({ socket: { remoteAddress }, headers });
  const forged = { "x-forwarded-for": "6.6.6.6, 9.9.9.9" };
  assert.equal(addressOf(req("::ffff:127.0.0.1", forged), ""), "127.0.0.1");
  assert.equal(addressOf(req("::ffff:127.0.0.1", forged), "X-Forwarded-For"), "9.9.9.9", "the last one is what the proxy saw");
  assert.equal(addressOf(req("192.168.0.7", forged), "X-Forwarded-For"), "192.168.0.7");
  assert.equal(addressOf(req("127.0.0.1", { "x-forwarded-for": "nonsense" }), "X-Forwarded-For"), "127.0.0.1");
  assert.equal(addressOf(req("2001:db8::1")), addressOf(req("2001:db8:0:0:9::2")));
  assert.notEqual(addressOf(req("2001:db8::1")), addressOf(req("2001:db8:0:1::1")));
  const { connect } = await setup(t, { perAddress: 1, ipHeader: "cf-connecting-ip" });
  await connect({ t: "join", code: "BCDF" }, { "cf-connecting-ip": "1.1.1.1" });
  await connect({ t: "join", code: "BCDF" }, { "cf-connecting-ip": "2.2.2.2" });
  await assert.rejects(connect({ t: "join", code: "BCDF" }, { "cf-connecting-ip": "2.2.2.2" }), /429/);
});

test("a host that sends far too much is disconnected, but a busy table isn't", async (t) => {
  const { connect } = await setup(t, { hostPerSecond: 200 });
  const host = await connect({ t: "host", code: "BCDF", key: KEY });
  await host.next();
  for (let i = 0; i < 150; i++) host.post({ t: "msg", cid: "r1", d: i });
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(host.readyState, WebSocket.OPEN);
  for (let i = 0; i < 1000; i++) host.post({ t: "msg", cid: "r1", d: i });
  await closed(host);
});

test("a phone that stops reading is let go instead of filling the memory", async (t) => {
  const { connect } = await setup(t, { buffered: 64 * 1024, hostPerSecond: 1e6 });
  const host = await connect({ t: "host", code: "BCDF", key: KEY });
  await host.next();
  const guest = await connect({ t: "join", code: "BCDF" });
  await guest.next();
  const { cid } = await host.next();
  guest.pause();
  const gone = host.next();
  for (let i = 0; i < 400; i++) {
    host.post({ t: "msg", cid, d: "x".repeat(100_000) });
    if (i % 10 === 9) await new Promise((r) => setTimeout(r, 10));
  }
  assert.deepEqual(await gone, { t: "close", cid });
  assert.equal(host.readyState, WebSocket.OPEN);
});

test("guessing codes ends the connection and slows that address down", async (t) => {
  const { connect } = await setup(t, { slow: 150, queue: 200 });
  const host = await connect({ t: "host", code: "BCDF", key: KEY });
  await host.next();
  const guesser = await connect({ t: "join", code: "ZZZZ" });
  for (let i = 0; i < 4; i++) { assert.deepEqual(await guesser.next(), { t: "missing" }); guesser.post({ t: "join", code: "ZZZX" }); }
  assert.deepEqual(await guesser.next(), { t: "missing" });
  await closed(guesser);
  const began = Date.now();
  const line = await Promise.all([1, 2, 3, 4].map(() => connect({ t: "join", code: "BCDF" })));
  const replies = (await Promise.all(line.map((socket) => socket.next()))).map((reply) => reply.t);
  assert.ok(Date.now() - began >= 140, "right codes wait their turn too");
  assert.deepEqual(replies.sort(), ["busy", "busy", "ok", "ok"]);
});

test("a folder's redirect always stays on this site", async (t) => {
  const { server } = await setup(t);
  const where = (path) => new Promise((resolve, reject) => {
    get({ host: "127.0.0.1", port: server.port, path }, (res) => { res.resume(); resolve(res.headers.location); }).on("error", reject);
  });
  assert.equal(await where("/couples"), "/couples/");
  for (const path of ["//x//evil.example/..%2fapp", "//x//evil.example/%2e%2e%2fapp", "//x/..%2f/evil.example/..%2fapp"]) assert.equal(await where(path), "/app/", path);
});
