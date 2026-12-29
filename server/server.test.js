import test from "node:test";
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { startServer } from "./server.js";

const KEY = "k".repeat(24);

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
