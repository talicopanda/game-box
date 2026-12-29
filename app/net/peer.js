// Phone-to-phone rooms over WebRTC. The public PeerJS broker only introduces the
// phones to each other; game traffic then goes directly between them, encrypted.
const PREFIX = "gamebox-scopinho-1-";
// These only help phones find a direct route; no game traffic passes through them.
const OPTIONS = { debug: 0, config: { iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }] } };
let library;

function loadPeer() {
  library ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("../../vendor/peerjs.min.js", import.meta.url).href;
    script.onload = () => resolve(window.Peer);
    script.onerror = () => { library = null; reject(new Error("offline")); };
    document.head.append(script);
  });
  return library;
}

const fail = (reason) => Object.assign(new Error(reason), { reason });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function openPeer(Peer, id) {
  return new Promise((resolve, reject) => {
    const peer = id ? new Peer(id, OPTIONS) : new Peer(OPTIONS);
    const timer = setTimeout(() => { peer.destroy(); reject(fail("offline")); }, 12000);
    peer.once("open", () => { clearTimeout(timer); resolve(peer); });
    peer.once("error", (error) => {
      clearTimeout(timer);
      peer.destroy();
      reject(fail(error.type === "unavailable-id" ? "taken" : "offline"));
    });
  });
}

export async function hostPeer(code, { reclaim, onOpen, onMessage, onClose, onStatus }) {
  const Peer = await loadPeer();
  let peer;
  // After a refresh the broker holds on to the old id for a little while.
  for (let attempt = 0; ; attempt++) {
    try {
      peer = await openPeer(Peer, PREFIX + code);
      break;
    } catch (error) {
      if (!reclaim || attempt >= 20) throw error;
      await wait(3000);
    }
  }
  const links = new Map();
  let closed = false;
  let count = 0;
  let retry;

  peer.on("connection", (conn) => {
    const cid = `p${++count}`;
    conn.on("open", () => { links.set(cid, conn); onOpen(cid); });
    conn.on("data", (data) => onMessage(cid, data));
    const drop = () => { if (links.delete(cid)) onClose(cid); };
    conn.on("close", drop);
    conn.on("error", drop);
  });
  const revive = () => {
    if (closed || peer.destroyed || !peer.disconnected) return;
    onStatus("reconnecting");
    peer.reconnect();
    clearTimeout(retry);
    retry = setTimeout(revive, 4000);
  };
  peer.on("open", () => onStatus("open"));
  peer.on("disconnected", revive);
  peer.on("error", () => { if (peer.disconnected) retry = setTimeout(revive, 3000); });
  document.addEventListener("visibilitychange", revive);

  return {
    via: "peer",
    send: (cid, data) => { const conn = links.get(cid); if (conn?.open) conn.send(data); },
    drop: (cid) => links.get(cid)?.close(),
    close() { closed = true; clearTimeout(retry); document.removeEventListener("visibilitychange", revive); peer.destroy(); },
  };
}

export async function joinPeer(code, { onMessage, onClose }) {
  const Peer = await loadPeer();
  const peer = await openPeer(Peer);
  return new Promise((resolve, reject) => {
    const conn = peer.connect(PREFIX + code, { reliable: true });
    let open = false;
    const timer = setTimeout(() => finish("unreachable"), 12000);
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
