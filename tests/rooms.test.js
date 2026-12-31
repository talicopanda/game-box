// Rooms with a pretend PeerJS, so both ends can be tested without a network: here the test
// plays the other phone and can send whatever it likes.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFile } from "node:fs/promises";
import { pendingSeats } from "../app/engine.js";
import { GAMES } from "../app/games/index.js";
import { mine, offers, seeded } from "./helpers.js";

const storage = new Map();
globalThis.localStorage = { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key) };
const saved = (key) => JSON.parse(storage.get(`gamebox.${key}`) ?? "null");
const save = (key, value) => storage.set(`gamebox.${key}`, JSON.stringify(value));

Object.defineProperty(globalThis, "navigator", { value: {}, configurable: true }); // no locks: here the host and the guest share one "browser"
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

globalThis.fetch = async (url) => new Response(await readFile(url)); // the cards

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

// ---- Somebody leaves in the middle of a game ----

// Everyone at the table is a bot that only knows what its own phone shows and allows.
async function party(t, game, n, { seed = 1, options = {} } = {}) {
  const room = await openTable(t, { timers: true });
  const rng = seeded(seed);
  t.mock.method(Math, "random", rng);
  const guests = [];
  for (let i = 1; i < n; i++) guests.push({ seat: i, pid: ID("abcdefghijklmnopq"[i]), conn: await room.join(ID("abcdefghijklmnopq"[i]), `P${i}`) });
  await host.startGame(game.id, options);
  const state = () => host.session.game.state;
  const frame = (guest) => guest.conn.inbox.findLast((message) => message.t === "sync").game;
  const pick = (list) => list[Math.floor(rng() * list.length)];

  const forHost = () => {
    const now = host.screen();
    if (now.mode === "handoff") return [() => host.unlock(now.seat)];
    if (now.mode === "middle") return [host.settleDown];
    // Whoever left, their cards don't show up on the host's phone by themselves.
    if (game.phones) assert.ok([0, host.session.unlocked].includes(now.seat));
    const moves = now.view.waiting ? [] : wise(game.id, rng, now.view, offers(now.view, rng)).map(([type, value]) => () => host.act({ type, value }, { seat: now.seat, key: now.view.key }));
    if (now.standIn) moves.push(() => host.unlock(null));
    return [...moves, ...(now.empty ?? []).map(({ seat }) => () => host.unlock(seat))];
  };
  const forGuest = (guest) => {
    const { view, seat } = frame(guest);
    if (view.waiting || view.over) return [];
    return wise(game.id, rng, view, offers(view.private ? view : mine(view, seat), rng)).map(([type, value]) => () => guest.conn.send({ t: "act", action: { type, value }, key: view.key }));
  };
  // One person does one thing.
  const move = async () => {
    const able = [forHost(), ...guests.map(forGuest)].filter((moves) => moves.length);
    if (able.length) pick(pick(able))();
    t.mock.timers.tick(100);
    guests.forEach(({ conn }) => rng() < 0.03 && conn.send({ t: "ping" }));
    await settle();
  };
  const remove = async (guest) => {
    guests.splice(guests.indexOf(guest), 1);
    host.removePerson(guest.pid);
    await settle();
  };
  return { ...room, state, frame, guests, pick, move, remove };
}

// Tapping at random would take all night: these bots play a card when they can, and collect sets.
function wise(id, rng, view, moves) {
  if (id === "bingo") {
    const marks = moves.filter(([type, value]) => type === "mark" && value.endsWith(":1"));
    return marks.length ? marks : moves.filter(([type]) => type !== "mark");
  }
  if (id === "last") {
    const cards = moves.filter(([type, value]) => type === "play" || (type === "color" && value !== "back"));
    return cards.length ? cards : moves;
  }
  if (id !== "market" || rng() < 0.2) return moves;
  const now = moves.filter(([type]) => ["ring", "swap", "next"].includes(type));
  const goods = view.blocks.find((block) => block.t === "stock")?.items ?? [];
  if (now.length || !goods.length) return now;
  const spare = goods.toSorted((a, b) => a.count - b.count)[0];
  return [["offer", `${spare.value}:1`]];
}

// The seats the table is waiting for, as anyone could tell from the state.
const awaited = (game, s) => [...pendingSeats(game, s), ...(game.phones ? [s.turn, s.giver, s.to, s.loser, s.defuser] : [s.turn, s.teller, s.leader, s.to, s.guesser])].filter(Number.isInteger);

for (const game of GAMES) {
  for (const [what, leaving] of [["one person", 1], ["two people", 2], ["everybody but the host", 15]]) {
    if (leaving === 2 && game.max < 3) continue;
    test(`${game.id}: goes on after ${what} left in the middle`, async (t) => {
      const n = Math.min(game.max, Math.max(game.min, 4));
      const p = await party(t, game, n, { seed: leaving + n });
      for (let gone = 0; gone < leaving && p.guests.length; gone++) {
        for (let i = p.pick([1, 5, 9]); i > 0 && !p.state().over; i--) await p.move();
        const wanted = p.guests.filter(({ seat }) => awaited(game, p.state()).includes(seat));
        await p.remove(p.pick(wanted.length ? wanted : p.guests));
      }
      // To the end, or for games without one, through several more rounds.
      const from = p.state().step;
      const enough = () => p.state().over || p.state().step - from >= 12;
      for (let i = 0; i < 4000 && !enough(); i++) await p.move();
      assert.ok(enough(), `stuck in ${p.state().phase}`);
    });
  }
}

const game = (id) => GAMES.find((one) => one.id === id);
const flush = async (t) => { for (let i = 0; i < 6; i++) { t.mock.timers.tick(1); await settle(); } };

test("an empty seat: the host sees its dice only after stepping in, and goes back afterwards", async (t) => {
  const p = await party(t, game("dice"), 3);
  Object.assign(p.state(), { turn: 1, dice: [[2, 2, 2, 2, 2], [3, 3, 3, 3, 4], [5, 5, 5, 5, 5]] });
  assert.equal(host.screen().empty, undefined, "nothing to do for people who are here");
  await p.remove(p.guests[0]);
  let now = host.screen();
  assert.deepEqual([now.seat, now.empty], [0, [{ seat: 1, left: true }]]);
  assert.doesNotMatch(JSON.stringify(now), /"faces":\[3/);
  host.unlock(1);
  now = host.screen();
  assert.ok(now.standIn && now.seat === 1);
  assert.match(JSON.stringify(now), /"faces":\[3,3,3,3,4\]/);
  host.act({ type: "bid", value: "2x3" }, { seat: 1, key: now.view.key });
  now = host.screen();
  assert.deepEqual([p.state().turn, now.seat, now.standIn, now.empty], [2, 0, undefined, []]);
  assert.doesNotMatch(JSON.stringify(now), /"faces":\[3,3,3,3,4\]/);
});

test("an empty seat: whoever comes back gets it back, even while the host is playing it", async (t) => {
  const p = await party(t, game("dice"), 3);
  p.state().turn = 1;
  const [gone] = p.guests;
  await p.remove(gone);
  host.unlock(1);
  assert.ok(host.screen().standIn);
  const conn = await p.join(gone.pid, "P1");
  assert.deepEqual([host.screen().seat, host.screen().empty], [0, undefined]);
  const { view, seat } = conn.inbox.findLast((message) => message.t === "sync").game;
  assert.equal(seat, 1);
  conn.send({ t: "act", action: { type: "bid", value: "1x2" }, key: view.key });
  await settle();
  assert.equal(p.state().turn, 2);
  await p.remove({ pid: gone.pid });
  p.state().turn = 1;
  assert.equal(host.screen().seat, 0, "leaving again hides it again");
});

test("an empty seat: with the host sitting out, nobody's cards are on the host's phone", async (t) => {
  const p = await party(t, game("dice"), 3);
  const [, ...others] = host.session.room.people;
  await host.startGame("dice", {}, others);
  p.state().turn = 0;
  await p.remove(p.guests[0]);
  assert.deepEqual([host.screen().seat, host.screen().empty], [null, [{ seat: 0, left: true }]]);
});

test("an empty seat: a phone that died can be taken over the same way", async (t) => {
  const p = await party(t, game("last"), 3);
  p.state().turn = 1;
  p.guests[0].conn.close();
  await flush(t);
  assert.equal(p.state().turn, 1, "they may be back in a second");
  host.takeOver(p.guests[0].pid);
  await flush(t);
  assert.equal(p.state().turn, 2);
});

test("last: an empty seat is skipped without drawing, and whoever played before it can still be caught", async (t) => {
  const p = await party(t, game("last"), 3);
  Object.assign(p.state(), { turn: 1, debt: 4, risk: 0, wild: "wild-any-0" });
  const cards = p.state().hands[1].length;
  await p.remove(p.guests[0]);
  await flush(t);
  const s = p.state();
  assert.deepEqual([s.turn, s.debt, s.risk, s.wild, s.hands[1].length], [2, 0, 0, null, cards]);
  assert.ok(!JSON.stringify(p.frame(p.guests[0]).view.blocks).includes('"pass"'), "nobody else is offered a skip");
});

test("pig: an empty seat keeps the cards moving and never saves anybody from being last", async (t) => {
  const p = await party(t, game("pig"), 4);
  await p.remove(p.guests[2]);
  const before = JSON.stringify(p.state().hands);
  for (const seat of [0, 1, 2]) {
    const act = { type: "pass", value: p.state().hands[seat][0] };
    if (seat) p.guests[seat - 1].conn.send({ t: "act", action: act }); else host.act(act, { seat: 0 });
  }
  await flush(t);
  assert.notEqual(JSON.stringify(p.state().hands), before);
  p.state().hands[0] = ["0-0", "0-1", "0-2", "0-3"];
  host.act({ type: "nose", value: p.state().round }, { seat: 0 });
  await flush(t);
  assert.equal(p.state().phase, "pass", "two people still have to notice");
  p.guests[0].conn.send({ t: "act", action: { type: "nose", value: p.state().round } });
  await flush(t);
  assert.deepEqual([p.state().phase, p.state().loser], ["caught", 2]);
});

test("quiet: an empty seat's cards go down at the right moment and cost no lives", async (t) => {
  const p = await party(t, game("quiet"), 3);
  Object.assign(p.state(), { phase: "live", hands: [[10, 50], [20], [5, 30, 40]] });
  const { lives } = p.state();
  await p.remove(p.guests[1]);
  await flush(t);
  assert.deepEqual([p.state().top, p.state().hands], [5, [[10, 50], [20], [30, 40]]]);
  host.act({ type: "play", value: 10 }, { seat: 0 });
  await flush(t);
  assert.equal(p.state().top, 10, "it waits for the 20");
  p.guests[0].conn.send({ t: "act", action: { type: "play", value: 20 } });
  await flush(t);
  assert.deepEqual([p.state().top, p.state().lives], [40, lives]);
});

test("alibi: with the host waiting outside, anyone inside can bring them in, and the host sees no questions", async (t) => {
  const p = await party(t, game("alibi"), 4);
  const s = p.state();
  Object.assign(s, { phase: "first", pair: [1, 0] });
  host.setMe({}); // sends everyone the screen again
  const questions = s.item.questions.map((question) => question.en);
  const hidden = () => { const text = JSON.stringify(host.screen()); return questions.every((question) => !text.includes(question)) && !text.includes('"second"'); };
  assert.ok(hidden());
  await p.remove(p.guests[2]);
  assert.ok(hidden(), "also when the host looks after an empty seat");
  await settle();
  const { view } = p.frame(p.guests[1]);
  assert.ok(JSON.stringify(view).includes(questions[0]));
  host.act({ type: "second" }, { seat: 0, key: host.screen().view.key });
  assert.equal(p.state().phase, "first", "the one outside can't end it");
  p.guests[1].conn.send({ t: "act", action: { type: "second" }, key: view.key });
  await settle();
  assert.equal(p.state().phase, "second");
});

// ---- The guest's side: the test is the host ----

const frame = (more = {}) => ({ t: "sync", code: "BCDF", people: [{ name: "Hana", emoji: "🦊", color: 0, online: true }, { name: "Gil", emoji: "🐸", color: 1, online: true }], you: 1, now: Date.now(), game: null, ...more });

function fakeHost(code, room = "ours") {
  const peer = new Peer(PREFIX + code);
  const seen = { hellos: [], conn: null, peer };
  peer.on("connection", (conn) => {
    peer.conns.push(conn);
    seen.conn = conn;
    conn.on("open", () => conn.send({ t: "who", room }));
    conn.on("data", (message) => {
      if (message.t === "hello") { seen.hellos.push(message); conn.send(frame({ code, room })); }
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
  assert.equal(guest.lastJoined().code, "BBBB");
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
  await pass(60);
  assert.equal(status(), "reconnecting", "one tap, and it looks for a few more minutes");
  fakeHost("BCDF");
  await pass(4);
  assert.equal(status(), "open");
});

test("rooms: a guest who comes back waits for a sleeping host, and only says who they are to the same room", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 1_000_000_000 });
  t.after(() => { guest.leaveRoom(); broker.clear(); storage.delete("gamebox.joined"); });
  const pass = async (seconds) => { for (let i = 0; i < seconds; i++) { t.mock.timers.tick(1000); await settle(); } };
  const joined = { code: "BCDF", pid: ID("a"), room: "ours", host: "Hana", at: Date.now() };
  const { session } = guest;
  save("joined", joined);
  assert.equal(guest.rejoin(["room"]), true);
  await pass(60);
  assert.deepEqual([session.room.status, session.room.hostName], ["reconnecting", "Hana"], "nobody there yet, and that's fine");
  const ours = fakeHost("BCDF", "ours");
  await pass(4);
  assert.equal(session.room.status, "open");
  assert.equal(ours.hellos[0].pid, ID("a"));
  assert.equal(saved("joined").room, "ours");

  save("joined", joined);
  const theirs = fakeHost("BCDF", "theirs");
  guest.rejoin(["room"]);
  await pass(2);
  assert.equal(theirs.hellos.length, 0, "strangers who got the same code hear nothing");
  assert.deepEqual([session.room.status, session.room.reason, saved("joined")], ["failed", "closed", null]);
  guest.retryJoin();
  await pass(2);
  assert.equal(theirs.hellos.length, 1, "asking to join them is fine");
  assert.notEqual(theirs.hellos[0].pid, ID("a"));
});

test("rooms: a room keeps its code for the evening, and comes back as it was", async (t) => {
  const { join } = await openTable(t);
  const { code, key, id } = host.session.room;
  await join(ID("a"), "Gil");
  host.session.role = "solo"; // as after a refresh
  assert.equal(host.rejoin([""]), false, "the shelf stays on screen");
  await settle();
  assert.deepEqual([host.session.role, host.session.room.code, host.session.room.key, host.session.room.id], ["host", code, key, id]);
  assert.deepEqual(host.session.room.people.map((p) => p.name), ["Hana", "Gil"]);
  save("room", { ...saved("room"), game: { id: "gone", state: {}, players: [], pids: [] } });
  assert.equal(host.savedRoom().game, null, "a game that no longer exists doesn't break the room");
  host.closeRoom();
  assert.equal(host.rejoin(["room"]), false, "a closed room stays closed");
  await host.hostRoom();
  assert.deepEqual([host.session.room.code, host.session.room.id], [code, id]);
  assert.deepEqual(host.session.room.people.map((p) => p.name), ["Hana"]);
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
  assert.equal(lastJoined().code, "BCDF");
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
