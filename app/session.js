// What this phone is doing: playing alone (one shared phone), hosting a room, or a guest.
import { cleanOptions, idleStep, isOpen, pendingSeats, secretFor, start, step, viewFor, waitingSeats } from "./engine.js";
import { QUICK } from "./feedback.js";
import { gameById } from "./games/index.js";
import { AVATARS, COLORS, cleanName, emit, freshLook, prefs, randomId, store, uniqueName } from "./lib.js";
import { isLost, joinRoom, openRoom } from "./net/room.js";

export const MAX_PEOPLE = 16;
const ROOM_LIFE = 6 * 3600 * 1000;
const RECENT = 3600 * 1000; // a host who comes back within the hour is put straight back in the room
const SAVE_LIFE = 24 * 3600 * 1000;
const HELLO = 10000; // how long a phone that connects has to say who it is
const fresh = (saved, life) => Boolean(saved) && Date.now() - saved.at < life;

export const session = {
  role: "solo",
  crew: store.get("crew", []),
  me: store.get("me") ?? { name: "", ...freshLook([]) },
  game: null, // { id, options, state, players, pids, began, quick } on solo and host phones
  room: null, // { code, status, people, reason, since }; `since` is when the connection was lost
  frame: null, // the host's latest message, on guest phones
  unlocked: null, // whose private screen this phone is showing, on a shared phone or for an empty seat
  settle: false, // a private round just ended; put the phone down before the reveal
  next: null, // the game a room was opened for, while people are still joining
};
let link = null;
let guest = null;
let pid = null; // who this phone is in the room it joined. Every room gets a different one.
let history = [];
const contents = new Map();

export const setCrew = (crew) => { session.crew = crew; store.set("crew", crew); emit(); };
export function setMe(patch) {
  session.me = { ...session.me, ...patch };
  store.set("me", session.me);
  if (session.role === "guest") guest?.send(hello());
  if (session.role === "host") {
    Object.assign(session.room.people[0], look(session.me));
    broadcast();
  }
  emit();
}

const look = ({ name, emoji, color }) => ({ name, emoji, color });
export const people = () => (session.role === "solo" ? session.crew : session.room?.people ?? []);

// Games that need a phone each can't seat people who are sharing the host's.
export const seatable = (game) => people().filter((person, i) => !game.phones || session.role !== "host" || i === 0 || !person.local);

async function loadContent(game) {
  if (!game.content) return {};
  if (!contents.has(game.id)) {
    const res = await fetch(new URL(`../content/${game.content}`, import.meta.url));
    if (!res.ok) throw new Error(`content ${res.status}`);
    contents.set(game.id, await res.json());
  }
  return contents.get(game.id);
}
export { loadContent };

// ---- Playing (solo and host) ----

const saves = () => {
  const all = store.get("saves", {});
  return Object.fromEntries(Object.entries(all).filter(([id, save]) => gameById(id) && fresh(save, SAVE_LIFE)));
};
export const savedGames = () => Object.entries(saves()).map(([id, save]) => ({ id, ...save })).sort((a, b) => b.at - a.at);

function persist() {
  const { game } = session;
  if (session.role === "host") {
    const { code, key, id, people: list } = session.room;
    return store.set("room", { code, key, id, people: list.map(({ cid, seen, gone, ...rest }) => rest), game, next: session.next, at: Date.now() });
  }
  if (session.role !== "solo" || !game) return;
  const all = saves();
  if (game.state.over) delete all[game.id];
  else all[game.id] = { ...game, at: Date.now() };
  store.set("saves", all);
}

export function forgetSave(id) {
  const all = saves();
  delete all[id];
  store.set("saves", all);
  emit();
}

// `list` is who is in this one; everybody else in a room watches the shared screen.
export async function startGame(id, options, list = people()) {
  const game = gameById(id);
  const content = await loadContent(game);
  const room = session.role === "host";
  const players = list.map(look);
  const settings = cleanOptions(game, options, players.length, room);
  const seen = store.get("seen", {})[id] ?? [];
  const state = start(game, { players, options: settings, content, seen, room });
  history = [];
  Object.assign(session, { game: { id, options: settings, state, players, pids: list.map((p) => p.pid), began: Date.now() }, unlocked: null, settle: false, next: null });
  remember();
  sync();
}

// Opening a room from a game's page shouldn't mean looking for that game again afterwards.
export function lineUp(id) {
  session.next = id;
  sync();
}

export function resumeGame(id) {
  const save = saves()[id];
  if (!save) return false;
  history = [];
  Object.assign(session, { game: save, unlocked: null, settle: false });
  emit();
  return true;
}

// Cards already dealt go to the bottom of the deck next time, even on another night.
function remember() {
  const { id, state } = session.game;
  if (!state.deck?.length) return;
  const all = store.get("seen", {});
  const dealt = state.deck.slice(0, state.pos).map((card) => card.id);
  const past = (all[id] ?? []).filter((card) => !dealt.includes(card));
  all[id] = [...past, ...dealt].slice(-Math.floor(state.deck.length * 0.8));
  store.set("seen", all);
}

// Remembered for "play again" and for the next time this game is opened.
export function switchAloud() {
  const { game } = session;
  const aloud = !game.state.aloud;
  game.options = { ...game.options, aloud };
  const all = store.get("options", {});
  store.set("options", { ...all, [game.id]: { ...all[game.id], aloud } });
  apply(null, { type: "aloud" }, { host: true });
  settleDown(); // whoever switched is already showing everyone the phone
}

export function playAgain() {
  const { id, options, pids, players } = session.game;
  if (session.role === "solo") return startGame(id, options, players);
  const present = seatable(gameById(id));
  const before = present.filter((p) => pids.includes(p.pid));
  const newcomers = present.filter((p) => !pids.includes(p.pid));
  const everyone = [...before, ...newcomers];
  const { min, max } = gameById(id);
  if (before.length < min && everyone.length < min) return putAway();
  return startGame(id, options, everyone.slice(0, Math.max(before.length, Math.min(max, everyone.length))));
}

function sync() {
  persist();
  if (session.role === "host") broadcast();
  emit();
  keepGoing();
}

// The seats this phone speaks for. A shared phone has everyone; a host has itself
// plus anyone without a phone of their own.
function mySeats() {
  const { game, role, room } = session;
  if (role === "solo") return game.players.map((_, seat) => seat);
  return game.pids.flatMap((pid, seat) => (room.people.find((p) => p.pid === pid)?.local ?? true ? [seat] : []));
}

const personAt = (seat) => session.room?.people.find((p) => p.pid === session.game.pids[seat]);
const ownSeat = () => session.game.pids.indexOf(session.room.people[0].pid);
// Where everyone holds their own phone, these are the seats nobody is holding.
const emptySeats = () => mySeats().filter((seat) => seat !== ownSeat());

// Some games play an empty seat by themselves, so the host doesn't need to see its cards.
let idling = null;
function keepGoing() {
  if (idling || session.role !== "host" || !session.game) return;
  if (!gameById(session.game.id).idle || emptySeats().length === session.game.pids.length) return;
  idling = setTimeout(() => {
    idling = null;
    const { role, game } = session;
    if (role !== "host" || !game) return;
    for (const seat of emptySeats()) {
      const next = idleStep(gameById(game.id), game.state, seat);
      if (next !== game.state) commit(next, null); // which comes back here until there is nothing left to do
    }
  }, 0);
}

function apply(seat, action, { host, key }) {
  const { game } = session;
  const rules = gameById(game.id);
  const next = step(rules, game.state, action, { seat, host, key, lang: prefs.lang });
  if (next === game.state) return false;
  commit(next, seat);
  return true;
}

function commit(next, seat) {
  const { game } = session;
  const rules = gameById(game.id);
  const wasPrivate = pendingSeats(rules, game.state).length > 0;
  if (wasPrivate) history = [...history.slice(-24), { state: game.state, seat }];
  const isPrivate = pendingSeats(rules, next).length > 0;
  if (!isPrivate) history = [];
  const mine = mySeats();
  if (wasPrivate && !isPrivate && mine.length > 1 && session.unlocked != null) {
    session.settle = !viewFor(rules, next, null).quick;
    session.unlocked = null;
  }
  const dealt = next.pos !== game.state.pos;
  game.state = next;
  if (dealt) remember();
  // The empty seat has had its turn: back to the host's own screen.
  if (rules.waits && !waitingSeats(rules, next).includes(session.unlocked)) session.unlocked = null;
  sync();
}

// Works out what this phone should show right now.
export function screen() {
  if (session.role === "guest") {
    const game = session.frame?.game;
    return game ? { mode: "view", ...game, hostName: session.frame.people[0]?.name } : null;
  }
  const { game, role } = session;
  if (!game) return null;
  const rules = gameById(game.id);
  const mine = mySeats();
  const pending = pendingSeats(rules, game.state);
  const base = { id: game.id, players: game.state.players, host: true };
  const show = (seat) => ({ ...base, mode: "view", seat, view: viewFor(rules, game.state, seat), secret: secretFor(rules, game.state, seat) });
  const own = role === "host" ? ownSeat() : mine[0];
  if (mine.length === 1 && mine[0] === own) return show(own);
  const next = pending.find((seat) => mine.includes(seat));
  if (next != null) return session.unlocked === next ? show(next) : { ...base, mode: "handoff", seat: next, left: Boolean(personAt(next)?.left) };
  // Where everyone holds their own phone, the host keeps their own screen. If the game needs a seat
  // nobody is holding, they are offered it, and see its cards only if they accept.
  if (rules.phones && role === "host") {
    const empty = waitingSeats(rules, game.state).filter((seat) => seat !== own && mine.includes(seat)).map((seat) => ({ seat, left: Boolean(personAt(seat)?.left) }));
    if (empty.some(({ seat }) => seat === session.unlocked)) return { ...show(session.unlocked), standIn: true };
    return { ...show(own < 0 ? null : own), empty };
  }
  if (session.settle) return { ...base, mode: "middle" };
  const shared = viewFor(rules, game.state, null);
  // With no one else on this phone, it needn't show the shared screen if somebody else can carry on from it.
  // It matters when the host shouldn't see that screen, like a suspect waiting outside.
  const alone = role === "host" && own >= 0 && mine.every((seat) => seat === own || personAt(seat)?.left);
  if (alone && isOpen(shared) && game.pids.some((pid, seat) => personAt(seat)?.cid)) return show(own);
  return { ...show(null), peekers: mine.filter((seat) => secretFor(rules, game.state, seat)) };
}

export const unlock = (seat) => { session.unlocked = seat; emit(); };
export const settleDown = () => { session.settle = false; emit(); };
export const peekAt = (seat) => secretFor(gameById(session.game.id), session.game.state, seat);

export function act(action, { seat, key }) {
  if (session.role === "guest") return guest.send({ t: "act", action, key });
  return apply(seat, action, { host: true, key });
}

export const canUndo = () => history.length > 0 && mySeats().includes(history.at(-1).seat) && mySeats().length > 1;
export function undo() {
  const last = history.at(-1);
  if (!last) return;
  history = history.slice(0, -1);
  session.game.state = last.state;
  session.unlocked = null;
  session.settle = false;
  sync();
}

export function finishGame() {
  session.game.quick = Date.now() - session.game.began < QUICK;
  apply(null, { type: "finish" }, { host: true });
  session.settle = false;
  session.unlocked = null;
  emit();
}
export function putAway() {
  const { game, role } = session;
  if (role === "solo" && game?.state.over) forgetSave(game.id);
  session.game = null;
  if (role === "host") session.room.people = session.room.people.filter((p) => !p.left);
  history = [];
  sync();
}

// ---- Hosting ----

const publicPeople = () => session.room.people.map((p) => ({ ...look(p), online: p.local || Boolean(p.cid), local: Boolean(p.local) }));

function frameFor(person) {
  const { game, room } = session;
  const frame = { t: "sync", code: room.code, room: room.id, people: publicPeople(), you: room.people.indexOf(person), now: Date.now(), next: session.next, game: null };
  if (game) {
    const rules = gameById(game.id);
    const index = game.pids.indexOf(person.pid);
    const seat = index < 0 ? null : index;
    frame.game = { id: game.id, seat, players: game.state.players, view: viewFor(rules, game.state, seat), secret: secretFor(rules, game.state, seat) };
  }
  return frame;
}
const tell = (person) => person.cid && link?.send(person.cid, frameFor(person));
const broadcast = () => session.room.people.forEach(tell);

const validLook = (message, others) => {
  const spare = freshLook(others);
  const color = Number.isInteger(message.color) && message.color >= 0 && message.color < COLORS.length && !others.some((p) => p.color === message.color) ? message.color : spare.color;
  const emoji = AVATARS.includes(message.emoji) && !others.some((p) => p.emoji === message.emoji) ? message.emoji : spare.emoji;
  return { name: uniqueName(cleanName(message.name) || "???", others), emoji, color };
};
const validHello = ({ pid, name }) => typeof pid === "string" && /^[a-z0-9]{16,64}$/.test(pid) && typeof name === "string";

function onMessage(cid, message) {
  const { room, game } = session;
  if (!room) return;
  const person = room.people.find((p) => p.cid === cid);
  if (message.t === "hello") {
    if (!validHello(message) || (person && person.pid !== message.pid)) return; // one player per connection
    const known = room.people.find((p) => p.pid === message.pid);
    if (known === room.people[0]) return;
    if (!known && room.people.length >= MAX_PEOPLE) { link?.send(cid, { t: "full" }); return link?.drop(cid); }
    const old = known?.cid;
    const now = { ...validLook(message, room.people.filter((p) => p !== known)), cid, local: false, left: false, gone: null, seen: Date.now() };
    if (known) {
      Object.assign(known, now);
      if (game && session.unlocked === game.pids.indexOf(known.pid)) session.unlocked = null; // their seat again
    }
    else room.people.push({ pid: message.pid, ...now });
    if (old && old !== cid) link.drop(old);
    persist();
    broadcast();
    return emit();
  }
  if (!person) return;
  person.seen = Date.now();
  if (message.t === "ping") return link.send(cid, { t: "pong" });
  if (message.t === "bye") return removePerson(person.pid);
  if (message.t === "act" && game && message.action && typeof message.action === "object") {
    const seat = game.pids.indexOf(person.pid);
    // On rejection the guest's screen may be stale, so send it again.
    if (seat < 0 || !apply(seat, message.action, { host: false, key: message.key })) tell(person);
  }
}

// After a refresh the host meets connections it doesn't recognise, so it asks.
function onOpen(cid) {
  const { room } = session;
  queueMicrotask(() => link?.send(cid, { t: "who", room: room.id }));
  setTimeout(() => { if (room === session.room && !room.people.some((p) => p.cid === cid)) link?.drop(cid); }, HELLO).unref?.();
}

function onClose(cid) {
  const person = session.room?.people.find((p) => p.cid === cid);
  if (!person) return;
  person.cid = null;
  person.gone = Date.now();
  broadcast();
  emit();
}

setInterval(() => {
  if (session.role !== "host") return;
  session.room.people.filter((p) => p.cid && isLost(p.seen)).forEach((p) => { link?.drop(p.cid); onClose(p.cid); });
  if (missing().length) emit(); // the note about them waits a few seconds
}, 4000).unref?.();

// People with their own phone who have been away for more than a moment.
export const missing = () => (session.role === "host"
  ? session.room.people.filter((p, i) => i && !p.local && !p.cid && Date.now() - (p.gone ?? 0) > 6000 && Date.now() - session.room.opened > 6000) : []);

// Only one tab at a time may be in a room, or two of them would fight over the same seat. The one
// somebody is using wins, and the other steps back. A tab that restores its room by itself asks nicely.
let letGo = null;
async function claimTab(quiet) {
  const locks = globalThis.navigator?.locks;
  if (!locks || letGo) return true;
  for (let tries = 0; tries < 5; tries++) {
    const got = await new Promise((resolve) => {
      let mine = null;
      locks.request("gamebox.room", quiet ? { ifAvailable: true } : { steal: true }, (lock) => {
        if (!lock) return resolve(false);
        return new Promise((done) => { letGo = mine = done; resolve(true); });
      }).catch(() => {
        resolve(true);
        if (mine && letGo === mine) { letGo = null; standDown(); }
      });
    });
    if (got) return true;
    await new Promise((resolve) => setTimeout(resolve, 300)); // a page being refreshed may still be leaving
  }
  return false;
}
function freeTab() { letGo?.(); letGo = null; }

function standDown() {
  if (!session.room) return;
  link?.close({ keep: true });
  guest?.close();
  link = guest = null;
  Object.assign(session, { frame: null, game: null });
  mark("failed", "moved");
  emit();
}

// Back to the games, leaving the room to the other tab.
export function stepAside() {
  Object.assign(session, { role: "solo", room: null, frame: null, game: null });
  emit();
}

function mark(status, reason) {
  const { room } = session;
  Object.assign(room, { status, reason, since: status === "open" ? null : room.since ?? Date.now() });
}

// Opens a room. It keeps its code for the evening, so people who were in it find their way back
// by themselves. `quiet` is for a room that comes back without anybody asking.
export async function hostRoom(saved = recentRoom(), { quiet = false } = {}) {
  const past = store.get("code");
  let old = saved ?? (fresh(past, ROOM_LIFE) ? past : null);
  const key = old?.key ?? randomId(24);
  const list = saved?.people ?? [{ pid: randomId(24), ...look(session.me), local: true }];
  Object.assign(session, { role: "host", game: session.next ? null : saved?.game ?? null, unlocked: null, settle: false, next: session.next ?? saved?.next ?? null });
  const room = { code: old?.code ?? null, key, id: old?.id ?? randomId(24), status: saved ? "reconnecting" : "opening", since: Date.now(), opened: Infinity, people: list.map((p, i) => ({ ...p, ...(!i && !quiet && look(session.me)), cid: null })) };
  session.room = room;
  history = [];
  emit();
  const here = () => session.room === room && room.reason !== "moved";
  const onStatus = (status) => { if (here()) { mark(status); emit(); } };
  if (!(await claimTab(quiet)) && here()) {
    Object.assign(session, { role: "solo", room: null, game: null, next: null });
    return emit();
  }
  while (here()) {
    try {
      const opened = await openRoom({ code: old?.code, key, handlers: { onOpen, onMessage, onClose, onStatus } });
      if (!here()) return opened.link.close();
      link = opened.link;
      room.code = opened.code;
      room.opened = Date.now();
      mark("open");
      store.set("code", { code: room.code, key, id: room.id, at: Date.now() });
      persist();
      emit();
      return keepGoing();
    } catch (error) {
      if (!here()) return;
      if (error.reason === "taken" && old) {
        // Somebody else has the code by now. Everything else in the room is still good.
        old = null;
        room.id = randomId(24);
      } else if (saved) {
        await new Promise((resolve) => setTimeout(resolve, 3000)); // it only needs a signal
      } else {
        mark("failed", error.reason ?? "offline");
        return emit();
      }
    }
  }
}

export function savedRoom() {
  const saved = store.get("room");
  if (!saved?.code || !fresh(saved, ROOM_LIFE)) return null;
  return saved.game && !gameById(saved.game.id) ? { ...saved, game: null } : saved; // games get removed sometimes
}
const recentRoom = () => { const saved = savedRoom(); return saved && Date.now() - saved.at < RECENT ? saved : null; };
export const dropSavedRoom = () => { store.set("room", null); emit(); };

export function addLocal(name) {
  const { room } = session;
  const clean = cleanName(name);
  if (!clean || room.people.length >= MAX_PEOPLE) return;
  room.people.push({ pid: randomId(24), name: uniqueName(clean, room.people), ...freshLook(room.people), local: true });
  sync();
}

export function removePerson(pid) {
  const { room, game } = session;
  const person = room.people.find((p) => p.pid === pid);
  if (!person || person === room.people[0]) return;
  if (person.cid) { link?.send(person.cid, { t: "removed" }); link?.drop(person.cid); }
  // Mid-game their seat stays, played from the host's phone or by itself, so nobody gets stuck.
  if (game && !game.state.over && game.pids.includes(pid)) Object.assign(person, { cid: null, local: true, left: true });
  else room.people = room.people.filter((p) => p !== person);
  sync();
}

export function takeOver(pid) {
  const person = session.room.people.find((p) => p.pid === pid);
  if (person) person.local = true;
  sync();
}

export function closeRoom() {
  session.room?.people.forEach((p) => p.cid && link?.send(p.cid, { t: "closed" }));
  const last = link;
  setTimeout(() => last?.close(), 300);
  link = null;
  clearTimeout(idling);
  idling = null;
  freeTab();
  store.set("room", null);
  Object.assign(session, { role: "solo", room: null, game: null, next: null });
  emit();
}

// ---- Joining ----

const hello = () => ({ t: "hello", pid, ...look(session.me) });

// Enough of a screen to draw. It comes from somebody else's phone, so it could be anything.
const drawable = ({ people: list, now, game }) => Array.isArray(list) && list.length > 0 && list.every((p) => typeof p?.name === "string") && Number.isFinite(now)
  && (!game || Boolean(gameById(game.id) && Array.isArray(game.players) && Array.isArray(game.view?.blocks)));

export function enterRoom(code) {
  if (session.room?.code === code) guest?.close(); else guest?.leave();
  const joined = store.get("joined");
  const before = joined?.code === code && fresh(joined, ROOM_LIFE) ? joined : null;
  pid = before?.pid ?? randomId(24);
  Object.assign(session, { role: "guest", game: null, frame: null, room: { code, status: "connecting", people: [], since: Date.now(), hostName: before?.host } });
  emit();
  claimTab();
  guest = joinRoom(code, {
    hello,
    room: before?.room,
    onStatus(status, reason) {
      if (session.role !== "guest") return;
      if (status === "failed" && reason === "closed") { guest = null; store.set("joined", null); }
      mark(status, reason);
      emit();
    },
    onMessage(message) {
      if (session.role !== "guest") return;
      if (message.t === "sync") {
        if (!drawable(message)) return;
        session.frame = { ...message, offset: message.now - Date.now() };
        session.room.people = message.people;
        session.room.hostName = message.people[0].name;
        stamp();
        return emit();
      }
      if (["closed", "removed", "full"].includes(message.t)) {
        const last = guest;
        guest = null;
        last?.close();
        if (message.t === "removed") stepOut();
        else store.set("joined", null);
        session.frame = null;
        mark("failed", message.t);
        emit();
      }
    },
  });
}

// Out of the room, but the id stays, so changing your mind gets you the same seat back.
function stepOut() {
  const joined = store.get("joined");
  if (joined) store.set("joined", { ...joined, left: true });
}

export function leaveRoom() {
  guest?.leave();
  guest = null;
  freeTab();
  stepOut();
  Object.assign(session, { role: "solo", room: null, frame: null });
  emit();
}
export const lastJoined = () => {
  const joined = store.get("joined");
  return fresh(joined, ROOM_LIFE) && !joined.left ? joined : null;
};
export const forgetJoined = () => { store.set("joined", null); emit(); };
const stamp = () => store.set("joined", { code: session.room.code, pid, room: typeof session.frame.room === "string" ? session.frame.room : null, host: session.room.hostName, at: Date.now() });

// The last thing a phone does before it's put away: note that it was in a room.
globalThis.document?.addEventListener("visibilitychange", () => {
  if (!session.room?.code) return;
  if (document.visibilityState === "visible") {
    if (session.room.since) session.room.since = Date.now(); // it only starts looking now
    return;
  }
  if (session.role === "host" && link) persist();
  if (session.role === "guest" && session.frame) stamp();
});

// Puts this phone back in its room after a refresh, or after the browser threw the page away.
// Returns whether it had one. On the shelf only a host is taken back, and only for an hour.
export function rejoin([page, code]) {
  const room = savedRoom();
  const joined = lastJoined();
  if (page === "join") {
    if (joined?.code !== code) return false;
    enterRoom(code);
    return true;
  }
  if (["play", "room"].includes(page)) {
    if (room && room.at >= (joined?.at ?? 0)) hostRoom(room, { quiet: true });
    else if (joined) enterRoom(joined.code);
    return Boolean(room || joined);
  }
  if (recentRoom() && room.at >= (joined?.at ?? 0)) {
    claimTab(true).then((free) => { if (free && session.role === "solo") hostRoom(savedRoom(), { quiet: true }); });
  }
  return false;
}
export function retryJoin() {
  if (!guest) return enterRoom(session.room.code);
  session.room.since = Date.now();
  guest.retry();
}
export const clockOffset = () => session.frame?.offset ?? 0;

// Rooms and paused games hold people's names, so once they expire they are deleted.
if (!savedRoom()) store.set("room", null);
if (!fresh(store.get("joined"), ROOM_LIFE)) store.set("joined", null);
if (!fresh(store.get("code"), ROOM_LIFE)) store.set("code", null);
if (store.get("saves")) store.set("saves", saves());
// Phones used to have one id for every room. It only stays with the room they are in now.
if (session.me.pid) {
  const { pid: old, ...me } = session.me;
  const joined = store.get("joined");
  if (joined && !joined.pid) store.set("joined", { ...joined, pid: old });
  session.me = me;
  store.set("me", me);
}
