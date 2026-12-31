// Phone-to-phone rooms over WebRTC. The public PeerJS broker only introduces the
// phones to each other; game traffic then goes directly between them, encrypted.
import { onWake } from "./wake.js";

const PREFIX = "gamebox-scopinho-1-";
// These only help phones find a direct route; no game traffic passes through them.
const OPTIONS = { debug: 0, config: { iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }] } };
const PATIENCE = 9000;
const NAP = 15_000; // away longer than this, and the broker has probably stopped listening
let library;

function loadPeer() {
  library ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("../../vendor/peerjs.min.js", import.meta.url).href;
    script.onload = () => resolve(window.Peer);
    script.onerror = () => { library = null; script.remove(); reject(new Error("offline")); };
    document.head.append(script);
  });
  return library;
}

const fail = (reason) => Object.assign(new Error(reason), { reason });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const connected = (peer) => peer.socket?._socket?.readyState === 1;

// Resolves once the broker accepts this peer. A new id gets an "open" message. An id that comes
// back with the token it had before gets no answer at all, so a line that stays open for a
// moment without complaints means yes.
function accepted(peer) {
  return new Promise((resolve, reject) => {
    const began = Date.now();
    let quiet = 0;
    const timer = setInterval(() => {
      quiet = connected(peer) ? quiet + 100 : 0;
      if (quiet >= 1500) finish();
      else if (Date.now() - began > PATIENCE) finish("offline");
    }, 100);
    const opened = () => finish();
    const failed = (error) => finish(error.type === "unavailable-id" ? "taken" : "offline");
    function finish(reason) {
      clearInterval(timer);
      peer.off("open", opened);
      peer.off("error", failed);
      if (reason) reject(fail(reason)); else resolve(peer);
    }
    peer.on("open", opened);
    peer.on("error", failed);
  });
}

export async function hostPeer(code, { key, reclaim, onOpen, onMessage, onClose, onStatus }) {
  const Peer = await loadPeer();
  const links = new Map();
  let peer;
  let closed = false;
  let busy = false;
  let count = 0;
  let hurry = () => {};

  // The token proves to the broker that this is the same host as before, even after a refresh.
  // Without it, the room's code stays taken for up to a minute and a half.
  function build() {
    peer = new Peer(PREFIX + code, { ...OPTIONS, token: key });
    const mine = peer;
    mine.on("connection", (conn) => {
      const cid = `p${++count}`;
      conn.on("open", () => { links.set(cid, conn); onOpen(cid); });
      conn.on("data", (data) => onMessage(cid, data));
      const drop = () => { if (links.delete(cid)) onClose(cid); };
      conn.on("close", drop);
      conn.on("error", drop);
    });
    mine.on("error", () => {});
    mine.on("disconnected", () => { if (mine === peer) revive(); });
    mine.on("close", () => { if (mine === peer) revive(); });
  }

  // Gets the broker listening again. People already connected don't notice.
  async function revive() {
    if (closed || busy) return;
    busy = true;
    const late = setTimeout(() => onStatus("reconnecting"), 2500);
    for (let tries = 1; !closed; tries++) {
      try {
        if (peer.destroyed) build();
        else { if (!peer.disconnected) peer.disconnect(); peer.reconnect(); }
        await accepted(peer);
        break;
      } catch {
        await Promise.race([wait(Math.min(5000, 1000 * tries)), new Promise((resolve) => { hurry = resolve; })]);
      }
    }
    clearTimeout(late);
    busy = false;
    if (!closed) onStatus("open");
  }

  for (let tries = 1; ; tries++) {
    build();
    busy = true;
    try { await accepted(peer); break; } catch (error) {
      peer.destroy();
      if (!reclaim || tries >= 3) throw error;
      await wait(1500);
    } finally { busy = false; }
  }
  const stop = onWake((slept) => {
    hurry();
    if (slept > NAP || peer.destroyed || peer.disconnected || !connected(peer)) revive();
  });

  return {
    via: "peer",
    send: (cid, data) => { const conn = links.get(cid); if (conn?.open) conn.send(data); },
    drop: (cid) => links.get(cid)?.close(),
    close() { closed = true; stop(); hurry(); peer.destroy(); },
  };
}

export async function joinPeer(code, { onMessage, onClose }) {
  const Peer = await loadPeer();
  const peer = new Peer(OPTIONS);
  try { await accepted(peer); } catch (error) { peer.destroy(); throw error; }
  return new Promise((resolve, reject) => {
    const conn = peer.connect(PREFIX + code, { reliable: true });
    let open = false;
    const timer = setTimeout(() => finish("unreachable"), PATIENCE);
    function finish(reason) {
      clearTimeout(timer);
      peer.destroy();
      if (open) { open = false; onClose(); } else reject(fail(reason));
    }
    conn.on("open", () => {
      open = true;
      clearTimeout(timer);
      resolve({ via: "peer", send: (data) => conn.open && conn.send(data), close: () => { open = false; peer.destroy(); } });
    });
    conn.on("data", onMessage);
    conn.on("close", () => finish("closed"));
    conn.on("error", () => finish("unreachable"));
    peer.on("error", (error) => { if (!open) finish(error.type === "peer-unavailable" ? "missing" : "unreachable"); });
  });
}
