// Rooms through a small self-hosted relay (see /server). It only forwards messages;
// the host's phone still runs the game. Useful on networks that block phone-to-phone.
import { onWake } from "./wake.js";

const fail = (reason) => Object.assign(new Error(reason), { reason });

let config;
export async function relayUrl() {
  config ??= fetch(new URL("../../config.json", import.meta.url), { cache: "no-cache" }).then((res) => res.json()).catch(() => ({}));
  const { relay } = await config;
  if (!relay) return null;
  if (relay === "self") return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/relay`;
  return relay;
}

function openSocket(url, hello) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    const timer = setTimeout(() => { socket.close(); reject(fail("offline")); }, 5000);
    socket.onopen = () => socket.send(JSON.stringify(hello));
    socket.onclose = socket.onerror = () => { clearTimeout(timer); reject(fail("offline")); };
    socket.onmessage = ({ data }) => {
      clearTimeout(timer);
      const reply = JSON.parse(data);
      if (reply.t === "ok") return resolve(socket);
      reject(fail(reply.t));
      socket.close();
    };
  });
}

export async function hostRelay(url, code, { key, onOpen, onMessage, onClose, onStatus }) {
  const hello = { t: "host", code, key };
  let socket;
  let closed = false;
  let retry;
  const seen = new Set();

  function attach(next) {
    socket = next;
    onStatus("open");
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.t === "open") { seen.add(message.cid); onOpen(message.cid); }
      if (message.t === "msg") onMessage(message.cid, message.d);
      if (message.t === "close" && seen.delete(message.cid)) onClose(message.cid);
    };
    socket.onclose = () => {
      if (closed || socket !== next) return;
      onStatus("reconnecting");
      seen.forEach((cid) => onClose(cid));
      seen.clear();
      reconnect();
    };
  }
  let trying = false;
  async function reconnect() {
    if (closed || trying) return;
    trying = true;
    clearTimeout(retry);
    try {
      const next = await openSocket(url, hello);
      if (closed) next.close(); else attach(next);
    } catch { retry = setTimeout(reconnect, 2000); } finally { trying = false; }
  }
  attach(await openSocket(url, hello));
  // After a long sleep a socket can look open and be dead. The server hands the room to the new one.
  const stop = onWake((slept) => { if (slept > 15_000 || socket.readyState !== WebSocket.OPEN) reconnect(); });
  const post = (message) => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify(message));
  return {
    via: "relay",
    send: (cid, d) => post({ t: "msg", cid, d }),
    drop: (cid) => post({ t: "drop", cid }),
    // `keep` leaves the room open on the server, for the tab that takes it over.
    close({ keep } = {}) { closed = true; stop(); clearTimeout(retry); if (!keep) post({ t: "end" }); socket.close(); },
  };
}

export async function joinRelay(url, code, { onMessage, onClose }) {
  const socket = await openSocket(url, { t: "join", code });
  let closed = false;
  socket.onmessage = ({ data }) => { const message = JSON.parse(data); if (message.t === "msg") onMessage(message.d); };
  socket.onclose = () => { if (!closed) onClose(); };
  return {
    via: "relay",
    send: (d) => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify({ t: "msg", d })),
    close() { closed = true; socket.close(); },
  };
}
