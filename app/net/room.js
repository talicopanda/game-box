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

export async function openRoom({ code, key, handlers }) {
  const url = await relayUrl();
  const reclaim = Boolean(code);
  for (let attempt = 0; ; attempt++) {
    const name = code ?? newCode();
    try {
      let link;
      if (url) {
        try { link = await hostRelay(url, name, { key, ...handlers }); } catch (error) { if (error.reason === "taken") throw error; }
      }
      link ??= await hostPeer(name, { reclaim, ...handlers });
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
export function joinRoom(code, { hello, onMessage, onStatus }) {
  let link = null;
  let stopped = false;
  let heard = 0;
  let tries = 0;
  let timer;
  let generation = 0;
  let everOpen = false;

  async function connect() {
    if (stopped) return;
    const mine = ++generation;
    clearTimeout(timer);
    onStatus(everOpen ? "reconnecting" : "connecting");
    try {
      const next = await dial(code, {
        onMessage(message) {
          if (mine !== generation) return;
          heard = Date.now();
          if (message.t === "who") return link?.send(hello());
          if (message.t !== "pong") onMessage(message);
        },
        onClose: () => mine === generation && lost(),
      });
      if (stopped || mine !== generation) return next.close();
      link = next;
      heard = Date.now();
      tries = 0;
      everOpen = true;
      link.send(hello());
      onStatus("open");
    } catch (error) {
      if (mine !== generation || stopped) return;
      tries += 1;
      if (!everOpen && (error.reason === "missing" || tries >= 2)) return onStatus("failed", error.reason);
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
    retry() { tries = 0; connect(); },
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
