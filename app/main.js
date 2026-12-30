import { feedback, loadLinks } from "./feedback.js";
import { gameById } from "./games/index.js";
import { prefs, setPref, unlockAudio, _ } from "./lib.js";
import { enterRoom, hostRoom, lastJoined, resumeGame, savedGames, savedRoom, session } from "./session.js";
import { html, render, swap, useApp, useEffect, usePaint, useState } from "./ui/h.js";
import { CrewSheet } from "./ui/crew.js";
import { FeedbackSheet } from "./ui/feedback.js";
import { Home } from "./ui/home.js";
import { Play } from "./ui/play.js";
import { Join, Room } from "./ui/room.js";
import { Setup } from "./ui/setup.js";

const VIBES = ["couples", "brain", "bluff", "talk", "team", "loud"];
const route = () => location.hash.replace(/^#\/?/, "").split("/");

function App() {
  useApp();
  const [path, setPath] = useState(route);
  const [crew, setCrew] = useState(false);
  const [update, setUpdate] = useState(null);
  useEffect(() => {
    const onHash = () => { setPath(route()); setCrew(false); };
    const onUpdate = (event) => setUpdate(() => event.detail);
    addEventListener("hashchange", onHash);
    addEventListener("gamebox:update", onUpdate);
    onHash();
    return () => { removeEventListener("hashchange", onHash); removeEventListener("gamebox:update", onUpdate); };
  }, []);

  const [page, arg] = path;
  const guest = session.role === "guest";
  const hasGame = guest ? Boolean(session.frame?.game) : Boolean(session.game);
  let screen;
  if (page === "join" && !guest) screen = html`<${Join} code=${arg} />`;
  else if (guest) screen = hasGame ? html`<${Play} />` : html`<${Room} />`;
  else if (page === "play" && hasGame) screen = html`<${Play} />`;
  else if (page === "room") screen = html`<${Room} />`;
  else if (page === "g" && gameById(arg)) screen = html`<${Setup} key=${arg} id=${arg} openCrew=${() => setCrew(true)} />`;
  else screen = html`<${Home} vibe=${VIBES.includes(page) ? page : "all"} openCrew=${() => setCrew(true)} />`;

  useEffect(() => { document.title = _("Game Box", "Game Box", "Game Box"); }, [prefs.lang]);
  useEffect(() => { scrollTo(0, 0); }, [page === "g" || page === "room" || page === "join" ? path.join("/") : page === "play"]);
  usePaint(`${path.join("/")}${hasGame}`);
  return html`${screen}${crew && html`<${CrewSheet} onClose=${() => setCrew(false)} />`}${feedback.about && html`<${FeedbackSheet} />`}
    ${update && page !== "play" && !guest && html`<button class="update" onClick=${update}>${_("There's something new in the box. Tap to refresh.", "Tem novidade na caixa. Toque pra atualizar.", "Hay novedades en la caja. Toca para actualizar.")}</button>`}`;
}

setPref("lang", prefs.lang);
addEventListener("pointerdown", unlockAudio, { once: true });

// A refresh should never lose anyone's place: hosts reopen their room, guests rejoin,
// and a shared phone goes back to its game.
if (["play", "room"].includes(route()[0])) {
  const room = savedRoom();
  const joined = lastJoined();
  const [game] = savedGames();
  if (room) hostRoom(room);
  else if (joined) enterRoom(joined);
  else if (route()[0] === "play" && !(game && resumeGame(game.id))) swap("");
}

render(html`<${App} />`, document.getElementById("app"));
loadLinks();

if ("serviceWorker" in navigator && isSecureContext && !new URLSearchParams(location.search).has("nosw")) {
  navigator.serviceWorker.register("sw.js").then((registration) => {
    const offer = (worker) => worker?.addEventListener("statechange", () => {
      if (worker.state !== "installed" || !navigator.serviceWorker.controller) return;
      dispatchEvent(new CustomEvent("gamebox:update", { detail: () => worker.postMessage("activate") }));
    });
    registration.addEventListener("updatefound", () => offer(registration.installing));
    if (registration.waiting && navigator.serviceWorker.controller) {
      dispatchEvent(new CustomEvent("gamebox:update", { detail: () => registration.waiting.postMessage("activate") }));
    }
    let reloaded = false;
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  }).catch(() => {});
}
