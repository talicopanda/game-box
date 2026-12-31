// Offline support. The whole app is cached as one version and swapped in one go, so
// files from two releases never mix. `npm run stamp` updates VERSION and FILES.
const VERSION = "cd52cb3f7916";
const FILES = [
  "./",
  "index.html",
  "favicon.svg",
  "manifest.webmanifest",
  "app/engine.js",
  "app/feedback.js",
  "app/games/agenda.js",
  "app/games/alibi.js",
  "app/games/applause.js",
  "app/games/artist.js",
  "app/games/auction.js",
  "app/games/bag.js",
  "app/games/ballpark.js",
  "app/games/bet.js",
  "app/games/bingo.js",
  "app/games/blind.js",
  "app/games/campfire.js",
  "app/games/cards.js",
  "app/games/cold.js",
  "app/games/court.js",
  "app/games/date.js",
  "app/games/dead.js",
  "app/games/defuse.js",
  "app/games/dial.js",
  "app/games/dice.js",
  "app/games/double.js",
  "app/games/duel.js",
  "app/games/echo.js",
  "app/games/faces.js",
  "app/games/fibs.js",
  "app/games/field.js",
  "app/games/fishbowl.js",
  "app/games/gallery.js",
  "app/games/half.js",
  "app/games/hands.js",
  "app/games/impostor.js",
  "app/games/index.js",
  "app/games/inside.js",
  "app/games/interrogation.js",
  "app/games/last.js",
  "app/games/laugh.js",
  "app/games/likely.js",
  "app/games/loop.js",
  "app/games/market.js",
  "app/games/meld.js",
  "app/games/mime.js",
  "app/games/mind.js",
  "app/games/missions.js",
  "app/games/mole.js",
  "app/games/murder.js",
  "app/games/peas.js",
  "app/games/pig.js",
  "app/games/pitch.js",
  "app/games/plate.js",
  "app/games/question.js",
  "app/games/quiet.js",
  "app/games/regift.js",
  "app/games/same.js",
  "app/games/stop.js",
  "app/games/suspects.js",
  "app/games/tall.js",
  "app/games/telephone.js",
  "app/games/thread.js",
  "app/games/twist.js",
  "app/games/werewolf.js",
  "app/games/wheel.js",
  "app/kit.js",
  "app/lib.js",
  "app/main.js",
  "app/match.js",
  "app/net/peer.js",
  "app/net/relay.js",
  "app/net/room.js",
  "app/net/wake.js",
  "app/session.js",
  "app/styles.css",
  "app/ui/art.js",
  "app/ui/blocks.js",
  "app/ui/bomb.js",
  "app/ui/cards.js",
  "app/ui/crew.js",
  "app/ui/deck.js",
  "app/ui/draw.js",
  "app/ui/feedback.js",
  "app/ui/h.js",
  "app/ui/home.js",
  "app/ui/match.js",
  "app/ui/move.js",
  "app/ui/play.js",
  "app/ui/room.js",
  "app/ui/setup.js",
  "app/ui/sheet.js",
  "content/agenda.json",
  "content/alibi.json",
  "content/auction.json",
  "content/ballpark.json",
  "content/bet.json",
  "content/bingo.json",
  "content/blind.json",
  "content/campfire.json",
  "content/cold.json",
  "content/court.json",
  "content/date.json",
  "content/dead.json",
  "content/dial.json",
  "content/double.json",
  "content/fibs.json",
  "content/field.json",
  "content/fishbowl.json",
  "content/gallery.json",
  "content/half.json",
  "content/hands.json",
  "content/impostor.json",
  "content/interrogation.json",
  "content/laugh.json",
  "content/likely.json",
  "content/loop.json",
  "content/mime.json",
  "content/mind.json",
  "content/missions.json",
  "content/mole.json",
  "content/murder.json",
  "content/peas.json",
  "content/pitch.json",
  "content/question.json",
  "content/regift.json",
  "content/same.json",
  "content/sketch.json",
  "content/stop.json",
  "content/tall.json",
  "content/thread.json",
  "content/twist.json",
  "content/wheel.json",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "vendor/bricolage.woff2",
  "vendor/lean-qr.js",
  "vendor/peerjs.min.js",
  "vendor/preact-htm.js",
];

const CACHE = `gamebox-${VERSION}`;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })));
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith("gamebox-") && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data === "activate") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const scope = new URL(self.registration.scope);
  if (event.request.method !== "GET" || url.origin !== scope.origin) return;
  const path = url.pathname.slice(scope.pathname.length);
  // Everything else, like config.json, goes straight to the network.
  if (!FILES.includes(path || "./")) return;
  event.respondWith(caches.open(CACHE).then((cache) => cache.match(path || "./")).then((hit) => hit ?? fetch(event.request)));
});
