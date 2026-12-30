// Rooms with a pretend PeerJS, so both ends can be tested without a network: here the test
// plays the other phone and can send whatever it likes.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";

const storage = new Map();
globalThis.localStorage = { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key) };
const saved = (key) => JSON.parse(storage.get(`gamebox.${key}`) ?? "null");
const save = (key, value) => storage.set(`gamebox.${key}`, JSON.stringify(value));

const broker = new Map(); // id -> the peer that hosts it
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((done) => setImmediate(done)); };

class Conn extends EventEmitter {
  open = true;
  inbox = [];
  send(data) { if (this.open) queueMicrotask(() => { this.other.inbox.push(data); this.other.emit("data", data); }); }
  close() { for (const end of [this, this.other]) if (end.open) { end.open = false; end.emit("close"); } }
}
function pair() {
  const [a, b] = [new Conn(), new Conn()];
  Object.assign(a, { other: b });
  Object.assign(b, { other: a });
  return [a, b];
}
class Peer extends EventEmitter {
  conns = [];
  constructor(id) {
    super();
    this.on("error", () => {});
    if (typeof id === "string") { this.name = id; broker.set(id, this); }
    queueMicrotask(() => this.emit("open"));
  }
  connect(id) {
    const [near, far] = pair();
    this.conns.push(near);
    queueMicrotask(() => {
      const host = broker.get(id);
      if (!host) return this.emit("error", { type: "peer-unavailable" });
      host.emit("connection", far);
      far.emit("open");
      near.emit("open");
    });
    return near;
  }
  destroy() { if (broker.get(this.name) === this) broker.delete(this.name); this.conns.forEach((conn) => conn.close()); }
}
globalThis.window = { Peer };
globalThis.document = {
  visibilityState: "visible", addEventListener() {}, removeEventListener() {},
  createElement: () => ({}), head: { append: (script) => queueMicrotask(() => script.onload()) },
};

const lib = await import("../app/lib.js");
const { plainMessage } = await import("../app/net/room.js");
const host = await import("../app/session.js?host");
const guest = await import("../app/session.js?guest");
const ID = (letter) => letter.repeat(24);
const PREFIX = "gamebox-scopinho-1-";
after(() => { host.closeRoom(); guest.leaveRoom(); });

// ---- The host's side: the test is a guest ----

async function openTable(t, { timers = false } = {}) {
  if (timers) t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 1_000_000_000 });
  host.setMe({ name: "Hana" });
  await host.hostRoom();
  assert.equal(host.session.room.status, "open");
  t.after(() => { host.closeRoom(); broker.clear(); });
  const { code } = host.session.room;
  const call = async () => {
    const [mine, theirs] = pair();
    broker.get(PREFIX + code).emit("connection", theirs);
    theirs.emit("open");
    await settle();
    return mine;
  };
  const say = async (conn, message) => { conn.send(message); await settle(); };
  const join = async (pid, name) => { const conn = await call(); await say(conn, { t: "hello", pid, name, emoji: "🐸", color: 3 }); return conn; };
  return { call, say, join, names: () => host.session.room.people.map((p) => p.name) };
}

test("rooms: a message becomes plain data, or nothing", () => {
  const odd = { t: "sync", block: { text: "hi", constructor: undefined, run() {} }, list: [undefined, 1] };
  assert.deepEqual(plainMessage(odd), { t: "sync", block: { text: "hi" }, list: [null, 1] });
  assert.ok(!Object.hasOwn(plainMessage(odd).block, "constructor"));
  let deep = [];
  for (let i = 0; i < 100_000; i++) deep = [deep];
  for (const bad of [undefined, null, 5, "hello", [1], { deep }, { n: 1n }]) assert.equal(plainMessage(bad), null);
});

test("rooms: someone with an unusable name isn't let in, and the next person still is", async (t) => {
  const { join, names } = await openTable(t);
  t.mock.method(console, "error", () => {});
  for (const name of [{ toString: 1 }, { toString: null }, ["Eve"], 7, null, undefined]) await join(ID("a"), name);
  assert.deepEqual(names(), ["Hana"]);
  await join(ID("b"), "Gil");
  await join(ID("c"), "gil");
  assert.deepEqual(names(), ["Hana", "Gil", "gil 2"]);
});

test("rooms: ids have a fixed format", async (t) => {
  const { join, names } = await openTable(t);
  for (const pid of ["short", "x".repeat(65), "x".repeat(20_000), `${ID("a")}\n`, ID("é"), 5, { length: 24 }, null]) await join(pid, "Eve");
  assert.deepEqual(names(), ["Hana"]);
  await join(lib.randomId(24), "Gil");
  assert.deepEqual(names(), ["Hana", "Gil"]);
});

test("rooms: one player per connection, and reconnecting keeps the seat", async (t) => {
  const { say, join, names } = await openTable(t);
  const first = await join(ID("a"), "Gil");
  await say(first, { t: "hello", pid: ID("b"), name: "Gil's twin" });
  assert.deepEqual(names(), ["Hana", "Gil"]);
  await say(first, { t: "hello", pid: ID("a"), name: "Gilberto" });
  assert.deepEqual(names(), ["Hana", "Gilberto"], "changing your own name still works");
  const again = await join(ID("a"), "Gil");
  assert.deepEqual(names(), ["Hana", "Gil"]);
  assert.ok(!first.open, "the old connection is let go");
  assert.equal(again.inbox.at(-1).you, 1);
  again.close();
  assert.equal(host.session.room.people[1].cid, null);
  await join(ID("a"), "Gil");
  assert.ok(host.session.room.people[1].cid);
});

test("rooms: a connection that never says hello is dropped after ten seconds", async (t) => {
  const { call, join } = await openTable(t, { timers: true });
  const silent = await call();
  const gil = await join(ID("a"), "Gil");
  t.mock.timers.tick(9_000);
  assert.ok(silent.open);
  t.mock.timers.tick(1_500);
  assert.ok(!silent.open);
  assert.ok(gil.open);
});

test("rooms: fast play gets through, a flood doesn't", async (t) => {
  const { say, join } = await openTable(t, { timers: true });
  const pongs = (conn) => conn.inbox.filter((message) => message.t === "pong").length;
  const gil = await join(ID("a"), "Gil");
  for (let i = 0; i < 300; i++) { t.mock.timers.tick(40); await say(gil, { t: "ping" }); }
  assert.equal(pongs(gil), 300, "25 a second for 12 seconds");
  t.mock.timers.tick(3_000);
  for (let i = 0; i < 50; i++) gil.send({ t: "ping" });
  await settle();
  assert.equal(pongs(gil), 350, "what piled up while the signal was gone");
  const flood = await join(ID("b"), "Gus");
  for (let i = 0; i < 200; i++) flood.send({ t: "ping" });
  await settle();
  assert.ok(pongs(flood) <= 60);
  assert.ok(flood.open);
  for (let i = 0; i < 400; i++) flood.send({ t: "ping" });
  await settle();
  assert.ok(!flood.open);
  assert.ok(gil.open);
});

// ---- The guest's side: the test is the host ----

const frame = (more = {}) => ({ t: "sync", code: "BCDF", people: [{ name: "Hana", emoji: "🦊", color: 0, online: true }, { name: "Gil", emoji: "🐸", color: 1, online: true }], you: 1, now: Date.now(), game: null, ...more });

function fakeHost(code) {
  const peer = new Peer(PREFIX + code);
  const seen = { hellos: [], conn: null, peer };
  peer.on("connection", (conn) => {
    peer.conns.push(conn);
    seen.conn = conn;
    conn.on("data", (message) => {
      if (message.t === "hello") { seen.hellos.push(message); conn.send(frame({ code })); }
      if (message.t === "ping") conn.send({ t: "pong" });
    });
  });
  return seen;
}

test("rooms: a guest has a different id in every room, and the same one on coming back", async (t) => {
  t.after(() => { guest.leaveRoom(); broker.clear(); storage.delete("gamebox.joined"); });
  const [a, b] = [fakeHost("BBBB"), fakeHost("CCCC")];
  const enter = async (code) => { guest.enterRoom(code); await settle(); assert.equal(guest.session.room.status, "open"); };
  await enter("BBBB");
  assert.match(a.hellos[0].pid, /^[a-z0-9]{24}$/);
  assert.equal(saved("joined").pid, a.hellos[0].pid);
  assert.equal(guest.session.me.pid, undefined);
  await enter("BBBB");
  assert.equal(a.hellos[1].pid, a.hellos[0].pid, "after a refresh");
  guest.leaveRoom();
  assert.equal(guest.lastJoined(), null, "leaving means not being taken back by itself");
  await enter("BBBB");
  assert.equal(a.hellos[2].pid, a.hellos[0].pid, "after leaving and changing your mind");
  assert.equal(guest.lastJoined(), "BBBB");
  await enter("CCCC");
  assert.notEqual(b.hellos[0].pid, a.hellos[0].pid);
});

test("rooms: a guest only keeps screens it can draw, as plain data", async (t) => {
  t.after(() => { guest.leaveRoom(); broker.clear(); });
  const table = fakeHost("BCDF");
  guest.enterRoom("BCDF");
  await settle();
  const before = guest.session.frame;
  const game = { id: "fibs", seat: 1, players: [], view: { key: "1", blocks: [] } };
  for (const bad of [null, "sync", { t: "sync" }, frame({ people: [] }), frame({ people: [null] }), frame({ people: [{ name: { a: 1 } }] }), frame({ now: "x" }), frame({ game: { ...game, id: "nope" } }), frame({ game: { ...game, view: null } })]) {
    table.conn.send(bad);
    await settle();
    assert.equal(guest.session.frame, before);
  }
  table.conn.send(frame({ game: { ...game, view: { key: "1", blocks: [{ t: "tiles", items: [{ value: 1, big: { constructor: undefined, type: "p" } }] }] } } }));
  await settle();
  assert.ok(!Object.hasOwn(guest.session.frame.game.view.blocks[0].items[0].big, "constructor"));
});

test("rooms: a guest reconnects quietly, but asks first once the host has been gone for minutes", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 1_000_000_000 });
  t.after(() => { guest.leaveRoom(); broker.clear(); });
  const pass = async (seconds) => { for (let i = 0; i < seconds; i++) { t.mock.timers.tick(1000); await settle(); } };
  const { room } = guest.session;
  assert.equal(room, null);
  let table = fakeHost("BCDF");
  guest.enterRoom("BCDF");
  await settle();
  const status = () => guest.session.room.status;
  await pass(600);
  assert.equal(status(), "open", "a quiet room isn't a lost one");
  table.peer.destroy();
  await pass(120);
  assert.equal(status(), "reconnecting");
  table = fakeHost("BCDF");
  await pass(10);
  assert.equal(status(), "open");
  table.peer.destroy();
  await pass(320);
  assert.equal(status(), "lost");
  assert.ok(guest.session.frame, "the last screen stays up");
  table = fakeHost("BCDF");
  await pass(60);
  assert.equal(table.hellos.length, 0, "whoever has the code now hears nothing");
  guest.retryJoin();
  await settle();
  assert.equal(status(), "open");
  assert.equal(table.hellos.length, 1);
  table.peer.destroy();
  await pass(10);
  assert.equal(status(), "reconnecting", "and it's patient again");
  await pass(320);
  guest.retryJoin();
  await pass(2);
  assert.equal(status(), "lost", "one tap, one try");
});

// ---- What stays on the phone ----

test("expired rooms and games are deleted at startup, and current ones aren't", async () => {
  const hour = 3_600_000;
  const now = Date.now();
  save("room", { code: "BCDF", people: [{ name: "Ana" }], at: now - 7 * hour });
  save("joined", { code: "BCDF", pid: ID("a"), at: now - 7 * hour });
  save("saves", { fibs: { players: [{ name: "Ana" }], at: now - 25 * hour }, bet: { players: [{ name: "Beto" }], at: now - 23 * hour } });
  await import("../app/session.js?expired");
  assert.equal(saved("room"), null);
  assert.equal(saved("joined"), null);
  assert.deepEqual(Object.keys(saved("saves")), ["bet"]);
  save("room", { code: "BCDF", people: [], at: now - 5 * hour });
  save("joined", { code: "BCDF", at: now - 5 * hour });
  save("me", { pid: ID("z"), name: "Ana", emoji: "🦊", color: 0 });
  const { session, lastJoined } = await import("../app/session.js?current");
  assert.ok(saved("room"));
  assert.equal(lastJoined(), "BCDF");
  assert.equal(saved("joined").pid, ID("z"), "someone in a room during the update keeps their seat");
  assert.deepEqual([session.me, saved("me")], Array(2).fill({ name: "Ana", emoji: "🦊", color: 0 }));
});

test("names: invisible characters can't make two people look alike", () => {
  assert.equal(lib.cleanName("A\u200Bn\u202Ea\uFEFF"), "Ana");
  assert.equal(lib.cleanName("\u200B\u2060 "), "");
  assert.equal(lib.uniqueName(lib.cleanName("Ana\u200D"), [{ name: "Ana" }]), "Ana 2");
  assert.equal(lib.uniqueName("A\u3164na", [{ name: "Ana" }]), "A\u3164na 2");
  for (const name of ["José Ángel", "João", "O'Neil-Smith", "李小龍", "Δημήτρης", "نور", "👩‍🚀 Ana", "❤️"]) assert.equal(lib.cleanName(name), name);
});

test("text from another phone always comes out as text", () => {
  assert.equal(lib.tx({ en: "Hi", pt: "Oi" }), "Hi");
  assert.equal(lib.tx("Hi"), "Hi");
  assert.equal(lib.tx(0), "0");
  for (const odd of [null, undefined, {}, [], { en: { type: "p" } }, { en: ["x"] }, true]) assert.equal(lib.tx(odd), "");
});

test("colors and sizes from another phone can't add styles of their own", async () => {
  const { Grid, Tile } = await import("../app/ui/deck.js");
  const tile = (color) => Tile({ item: { value: 1, big: "1", color }, block: { values: [] }, ctx: {}, can: false }).props.style;
  assert.equal(tile("#ffd84a"), "--t:#ffd84a");
  for (const odd of ["#fff;position:fixed", "red", "url(x)", 5, { a: 1 }]) assert.equal(tile(odd), "");
  const grid = (size) => Grid({ block: { size, items: [] }, ctx: {}, can: false }).props.style;
  assert.equal(grid(5), "--n:5");
  for (const odd of ["5;position:fixed", null, {}]) assert.equal(grid(odd), "--n:1");
});
