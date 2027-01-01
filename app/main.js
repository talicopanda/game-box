import { feedback, loadLinks } from "./feedback.js";
import { gameById } from "./games/index.js";
import { keepAwake, prefs, setPref, unlockAudio, _ } from "./lib.js";
import { rejoin, resumeGame, savedGames, session } from "./session.js";
import { html, render, swap, takeWork, useApp, useEffect, useLayoutEffect, usePaint, useRef, useState } from "./ui/h.js";
import { CrewSheet } from "./ui/crew.js";
import { FeedbackSheet } from "./ui/feedback.js";
import { Home } from "./ui/home.js";
import { arrive, isTravelling, travel } from "./ui/move.js";
import { Play } from "./ui/play.js";
import { Join, Room } from "./ui/room.js";
import { Setup } from "./ui/setup.js";

const VIBES = ["couples", "brain", "bluff", "talk", "team", "loud"];
const route = () => location.hash.replace(/^#\/?/, "").split("/");

// Which screen an address leads to right now.
function kindOf([page, arg]) {
  const guest = session.role === "guest";
  if (session.room?.reason === "moved") return "room";
  if (page === "join" && !guest) return "join";
  if (guest) return session.frame?.game ? "play" : "room";
  if (page === "play" && session.game) return "play";
  if (page === "room") return "room";
  return page === "g" && gameById(arg) ? `g/${arg}` : "home";
}
let shelfY = 0; // how far down the shelf somebody was when they opened a game
// Coming back from a game's page, the shelf is where they left it.
const landing = (from, to) => (to === "home" && from.startsWith("g/") ? shelfY : 0);

function App() {
  useApp();
  const [path, setPath] = useState(route);
  const [crew, setCrew] = useState(false);
  const [update, setUpdate] = useState(null);
  const shown = useRef(null);
  useEffect(() => {
    const onHash = () => {
      const from = shown.current;
      if (from === "home") shelfY = scrollY;
      const to = kindOf(route());
      travel(from, to, () => {
        takeWork();
        // Going "back" doesn't take a guest out of the room, so the address shouldn't say so:
        // after a refresh it decides where they land.
        if (session.role === "guest" && !["play", "room"].includes(route()[0])) history.replaceState(null, "", `#/${kindOf(route())}`);
        setPath(route());
        setCrew(false);
      }, landing(from, to));
    };
    const onUpdate = (event) => setUpdate(() => event.detail);
    addEventListener("hashchange", onHash);
    addEventListener("gamebox:update", onUpdate);
    setPath(route()); // it may have changed before anyone was listening
    return () => { removeEventListener("hashchange", onHash); removeEventListener("gamebox:update", onUpdate); };
  }, []);

  const [page, arg] = path;
  const guest = session.role === "guest";
  const kind = kindOf(path);
  let screen;
  if (kind === "join") screen = html`<${Join} code=${arg} />`;
  else if (kind === "play") screen = html`<${Play} />`;
  else if (kind === "room") screen = html`<${Room} />`;
  else if (kind !== "home") screen = html`<${Setup} key=${arg} id=${arg} openCrew=${() => setCrew(true)} />`;
  else screen = html`<${Home} vibe=${VIBES.includes(page) ? page : "all"} openCrew=${() => setCrew(true)} />`;

  useEffect(() => { document.title = _("Game Box", "Game Box", "Game Box"); }, [prefs.lang]);
  useLayoutEffect(() => {
    const from = shown.current;
    shown.current = kind;
    if (from == null || isTravelling()) return;
    scrollTo(0, landing(from, kind));
    arrive();
  }, [kind]);
  // A phone that locks drops out of its room, so it stays on in the lobby and on the shelf too.
  const awake = kind === "play" || session.role !== "solo";
  useEffect(() => { keepAwake(awake); }, [awake]);
  usePaint(`${path.join("/")}${kind}`);
  return html`${screen}${crew && html`<${CrewSheet} onClose=${() => setCrew(false)} />`}${feedback.about && html`<${FeedbackSheet} />`}
    ${update && page !== "play" && !guest && html`<button class="update" onClick=${update}>${_("A new version is available. Tap to update.", "Há uma nova versão disponível. Toque para atualizar.", "Hay una nueva versión disponible. Toca para actualizar.")}</button>`}`;
}

setPref("lang", prefs.lang);
history.scrollRestoration = "manual";
addEventListener("pointerdown", unlockAudio, { once: true });

// A refresh should never lose anyone's place: hosts reopen their room, guests rejoin,
// and a shared phone goes back to its game.
if (!rejoin(route()) && route()[0] === "play") {
  const [game] = savedGames();
  if (!(game && resumeGame(game.id))) swap("");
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
