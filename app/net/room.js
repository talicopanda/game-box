// A room: one host phone in charge, everyone else sends it actions and gets back
// only their own screen. Transports are interchangeable (see peer.js and relay.js).
import { hostPeer, joinPeer } from "./peer.js";
import { hostRelay, joinRelay, relayUrl } from "./relay.js";

// No vowels, so codes never spell anything; no lookalikes either.
const LETTERS = "BCDFGHJKLMNPQRSTVWXZ";
export const CODE_LENGTH = 4;
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(CODE_LENGTH))].map((byte) => LETTERS[byte % LETTERS.length]).join("");
export const cleanCode = (text) => String(text ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, CODE_LENGTH);

const PING = 4000;
const LOST = 13000;
const PATIENCE = 5 * 60 * 1000; // without the host, before a guest has to ask for another try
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
      link ??= await hostPeer(name, { reclaim, ...guarded });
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
// When the host has been gone for a while it stops (status "lost") until `retry` is called,
// because by then the code may belong to somebody else's room.
export function joinRoom(code, { hello, onMessage, onStatus }) {
  let link = null;
  let stopped = false;
  let heard = 0; // the last sign of life on this link
  let met = 0; // the last message from the host on any link
  let tries = 0;
  let timer;
  let generation = 0;
  let everOpen = false;

  const gone = () => everOpen && Date.now() - met > PATIENCE;

  async function connect({ asked = false } = {}) {
    if (stopped) return;
    const mine = ++generation;
    clearTimeout(timer);
    if (gone() && !asked) return onStatus("lost", "missing");
    onStatus(everOpen ? "reconnecting" : "connecting");
    try {
      const next = await dial(code, {
        onMessage: (data) => mine === generation && receive(data, (message) => {
          heard = met = Date.now();
          if (message.t === "who") return link?.send(hello());
          if (message.t !== "pong") onMessage(message);
        }),
        onClose: () => mine === generation && lost(),
      });
      if (stopped || mine !== generation) return next.close();
      link = next;
      heard = Date.now();
      tries = 0;
      if (!everOpen) met = heard;
      everOpen = true;
      link.send(hello());
      onStatus("open");
    } catch (error) {
      if (mine !== generation || stopped) return;
      tries += 1;
      if (!everOpen && (error.reason === "missing" || tries >= 2)) return onStatus("failed", error.reason);
      if (gone()) return onStatus("lost", "missing");
      timer = setTimeout(connect, Math.min(8000, 1000 * tries));
    }
  }
  function lost() {
    link?.close();
    link = null;
    if (!stopped) connect();
  }
  const beat = setInterval(() => {
    if (!link) return;
    if (Date.now() - heard > LOST) return lost();
    link.send({ t: "ping" });
  }, PING);
  const wake = () => {
    if (document.visibilityState !== "visible" || !everOpen) return;
    if (!link) connect();
    else link.send({ t: "ping" });
  };
  document.addEventListener("visibilitychange", wake);
  connect();
  return {
    send: (message) => link?.send(message),
    retry() { tries = 0; connect({ asked: true }); },
    close() {
      link?.send({ t: "bye" });
      stopped = true;
      generation += 1;
      clearInterval(beat);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      // Give the goodbye a moment to leave the phone.
      const last = link;
      setTimeout(() => last?.close(), 300);
    },
  };
}

export const isLost = (lastSeen) => Date.now() - lastSeen > LOST;
