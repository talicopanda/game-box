// A room: one host phone in charge, everyone else sends it actions and gets back
// only their own screen. Transports are interchangeable (see peer.js and relay.js).
import { hostPeer, joinPeer } from "./peer.js";
import { hostRelay, joinRelay, relayUrl } from "./relay.js";
import { onWake } from "./wake.js";

// No vowels, so codes never spell anything; no lookalikes either.
const LETTERS = "BCDFGHJKLMNPQRSTVWXZ";
export const CODE_LENGTH = 4;
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(CODE_LENGTH))].map((byte) => LETTERS[byte % LETTERS.length]).join("");
export const cleanCode = (text) => String(text ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, CODE_LENGTH);

const PING = 4000;
const LOST = 13000;
const PATIENCE = 5 * 60 * 1000; // looking for the host, before a guest has to ask for another try
const ANSWER = 2500; // how long the host has to answer a phone that just woke up
const RATE = 30; // messages a second from one phone, after a burst of twice that
const FLOOD = RATE * 10; // this many ignored messages and the phone is disconnected

// The other phone may run anything, so a message is copied into plain JSON data before
// anything reads it. Null means it wasn't a message.
export function plainMessage(data) {
  try {
    const message = JSON.parse(JSON.stringify(data));
    return message && typeof message === "object" && !Array.isArray(message) ? message : null;
  } catch {
    return null;
  }
}

// Every message on its way in passes here. One that can't be handled is reported and dropped.
function receive(data, handle) {
  const message = plainMessage(data);
  if (!message) return;
  try { handle(message); } catch (error) { console.error("Game Box: message dropped", error); }
}

// What the host's side of any transport goes through: clean messages, at a human pace.
export function guard({ onOpen, onMessage, onClose, onStatus }, drop) {
  const phones = new Map(); // cid -> { left, at, ignored }
  return {
    onStatus,
    onOpen(cid) { phones.set(cid, { left: RATE * 2, at: Date.now(), ignored: 0 }); onOpen(cid); },
    onClose(cid) { phones.delete(cid); onClose(cid); },
    onMessage(cid, data) {
      const phone = phones.get(cid);
      if (!phone) return;
      const now = Date.now();
      phone.left = Math.min(RATE * 2, phone.left + (Math.max(0, now - phone.at) * RATE) / 1000);
      phone.at = now;
      if (phone.left < 1) {
        phone.ignored += 1;
        if (phone.ignored > FLOOD) drop(cid);
        return;
      }
      phone.left -= 1;
      receive(data, (message) => onMessage(cid, message));
    },
  };
}

export async function openRoom({ code, key, handlers }) {
  const url = await relayUrl();
  const reclaim = Boolean(code);
  let open = null;
  const guarded = guard(handlers, (cid) => open?.drop(cid));
  for (let attempt = 0; ; attempt++) {
    const name = code ?? newCode();
    try {
      let link;
      if (url) {
        try { link = await hostRelay(url, name, { key, ...guarded }); } catch (error) { if (error.reason === "taken") throw error; }
      }
      link ??= await hostPeer(name, { key, reclaim, ...guarded });
      open = link;
      return { code: name, link };
    } catch (error) {
      if (error.reason !== "taken" || reclaim || attempt >= 5) throw error;
    }
  }
}

async function dial(code, handlers) {
  const url = await relayUrl();
  if (url) {
    try { return await joinRelay(url, code, handlers); } catch { /* fall through to phone-to-phone */ }
  }
  return joinPeer(code, handlers);
}

// Keeps a guest connected: heartbeats, and quiet reconnects after sleep or signal loss.
// `room` is the id of the room this phone was in before, if any. The host's phone may just be
// asleep, so it keeps trying. Codes get reused, so it only says who it is to that same room.
// After minutes of trying it stops (status "lost") until `retry` is called or the phone wakes up.
export function joinRoom(code, { hello, onMessage, onStatus, room = null }) {
  let link = null;
  let stopped = false;
  let heard = 0; // the last sign of life on this link
  let met = Date.now(); // the last message from the host on any link, or the last time somebody asked for it
  let tries = 0;
  let began = 0; // when the attempt that is still going started
  let timer;
  let probe;
  let generation = 0;
  let asked = 0; // the generation in which the host wanted to know who this is
  let known = Boolean(room);

  async function connect() {
    if (stopped) return;
    const mine = ++generation;
    clearTimeout(timer);
    if (known && Date.now() - met > PATIENCE) { began = 0; return onStatus("lost", "missing"); }
    began = Date.now();
    // The relay lets people in while the host is asleep, so only a word from the host counts.
    let answered = false;
    onStatus(known ? "reconnecting" : "connecting");
    try {
      const next = await dial(code, {
        onMessage: (data) => mine === generation && receive(data, (message) => {
          heard = met = Date.now();
          if (!answered) { answered = known = true; tries = 0; onStatus("open"); }
          if (message.t === "who") return meet(message);
          if (message.t !== "pong") onMessage(message);
        }),
        onClose: () => mine === generation && lost(),
      });
      if (stopped || mine !== generation) return next.close();
      link = next;
      heard = Date.now();
      began = 0;
      if (asked === mine) link.send(hello());
    } catch (error) {
      if (mine !== generation || stopped) return;
      began = 0;
      tries += 1;
      if (!known && (error.reason === "missing" || tries >= 2)) return onStatus("failed", error.reason);
      timer = setTimeout(connect, Math.min(3000, 700 * tries));
    }
  }
  // The host asks every phone that connects who it is, and says which room this is.
  function meet(message) {
    if (room && message.room && message.room !== room) {
      close();
      return onStatus("failed", "closed");
    }
    room ??= message.room ?? null;
    asked = generation;
    link?.send(hello());
  }
  function lost() {
    link?.close();
    link = null;
    clearTimeout(probe);
    if (stopped) return;
    if (!known && ++tries >= 2) return onStatus("failed", "missing");
    connect();
  }
  const beat = setInterval(() => {
    if (!link) return;
    if (Date.now() - heard > LOST) return lost();
    link.send({ t: "ping" });
  }, PING);
  // Back from another app: find out right away whether the host is still there.
  const stop = onWake(() => {
    if (!known) return;
    met = Date.now();
    tries = 0;
    if (!link) { if (!began || Date.now() - began > 4000) connect(); return; }
    if (met - heard > LOST) return lost();
    const before = heard;
    link.send({ t: "ping" });
    clearTimeout(probe);
    probe = setTimeout(() => { if (link && heard === before) lost(); }, ANSWER);
  });
  function close() {
    stopped = true;
    generation += 1;
    clearInterval(beat);
    clearTimeout(timer);
    clearTimeout(probe);
    stop();
    // Give the last message a moment to leave the phone.
    const last = link;
    link = null;
    setTimeout(() => last?.close(), 300);
  }
  connect();
  return {
    send: (message) => link?.send(message),
    retry() { tries = 0; met = Date.now(); if (link) lost(); else connect(); },
    leave() { link?.send({ t: "bye" }); close(); },
    close,
  };
}

export const isLost = (lastSeen) => Date.now() - lastSeen > LOST;
