// Everything that used to break a room: locked phones, refreshes in the wrong moment, the page
// thrown away, a second tab, and closing by mistake.
//
//   npm run rejoin                 phone to phone (needs Google Chrome and internet)
//   npm run rejoin -- --relay      through server/server.js (run npm install in server/ first)
//   npm run rejoin -- --nap 100    the host's phone sleeps for that many seconds (25 by default)
import assert from "node:assert/strict";
import { args, go, launch, openRoom, serve, shot } from "./lib.js";

const { relay, nap, lang, device } = args({ relay: false, nap: 25, lang: "en", device: "iPhone 13" });
let site;
let port = 0;
const start = async () => {
  if (!relay) return serve();
  const { startServer } = await import("../../server/server.js");
  const server = await startServer({ port, host: "127.0.0.1" });
  port = server.port;
  return { url: `http://127.0.0.1:${port}/`, close: server.close };
};
site = await start();
const browser = await launch("chrome");
const sleepers = { Hana: await launch("chrome"), Gus: await launch("chrome") }; // these get suspended
const done = (what) => console.log(`✔ ${what}`);
const { host, guests: [gil, gus], code } = await openRoom(browser, site.url, { lang: () => lang, device, on: (name) => sleepers[name] ?? browser });
const url = site.url;
const all = { timeout: 45000 };
const picture = async (page, name) => {
  await page.waitForTimeout(500);
  await shot(page, `rejoin-${lang}-${name}`);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".banner, .btn, .resume button")].every((el) => el.scrollWidth <= el.clientWidth + 1)), `${name} doesn't fit`);
};
const online = (page) => page.waitForFunction(() => document.querySelectorAll(".room-list li").length === 3 && !document.querySelector(".room-list .offline"), null, all);
const calm = (page) => page.waitForFunction(() => document.querySelector(".play, .you-are-in") && !document.querySelector(".banner"), null, all);
const timed = async (work) => { const began = Date.now(); await work(); return `${((Date.now() - began) / 1000).toFixed(1)} s`; };
// Stops everything a page runs on, connections included, like a phone that's been locked.
// `witness` is a phone that must have noticed, or the nap proves nothing.
const freeze = async (page, seconds, witness) => {
  const cdp = await page.context().browser().newBrowserCDPSession();
  const { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
  const pids = processInfo.filter(({ type }) => type === "renderer").map(({ id }) => id);
  try {
    pids.forEach((pid) => process.kill(pid, "SIGSTOP"));
    await witness.waitForTimeout(seconds * 1000);
    assert.equal(await witness.locator(".banner").count(), 1, "nobody noticed the nap");
  } finally { pids.forEach((pid) => process.kill(pid, "SIGCONT")); }
};

// ---- In the lobby and on the shelf ----
await go(host, "#/");
await host.waitForSelector(".in-room");
await host.reload();
await host.waitForSelector(".in-room", all);
const lobby = await timed(async () => { await Promise.all([gil, gus].map((page) => page.waitForTimeout(500))); await go(host, "#/room"); await online(host); });
assert.equal(await host.textContent(".room-badge strong"), code);
done(`the host refreshed on the shelf, and the room came back by itself (everyone in after ${lobby})`);

await go(gil, "#/"); // where "back" leads when somebody came from the shelf
await gil.waitForTimeout(500);
await gil.reload();
await gil.waitForSelector(".you-are-in", all);
done("a guest pressed back and refreshed, and is still in");

// ---- In a game ----
await go(host, "#/g/impostor");
await host.waitForTimeout(500);
await host.tap(".start .btn.primary");
await gil.tap(".flip");
const card = await gil.textContent(".flip-front strong");
for (const page of [gus, host]) await page.tap(".flip");
for (const page of [gil, gus, host]) await page.tap(".foot .btn.primary:not([disabled])");
await gil.waitForSelector(".pill");
await go(host, "#/");
await host.waitForSelector(".in-room");
await picture(host, "shelf");
await host.tap(".resume button >> nth=0");
await host.waitForSelector(".play");
done("the shelf leads back to the game that's still going");

await host.goto("about:blank");
await gil.reload();
await gil.waitForSelector(".dots", all);
await picture(gil, "joining");
await gil.waitForSelector(".center .btn.primary", all);
await picture(gil, "looking");
await gus.waitForSelector(".banner.lost", all);
await picture(gus, "unreachable");
await host.goto(`${url}?nosw#/play`);
await host.waitForSelector(".play", all);
const back = await timed(async () => { await calm(gil); await calm(gus); });
await gil.tap(".pill");
await gil.tap(".sheet .flip");
assert.equal(await gil.textContent(".sheet .flip-front strong"), card);
await gil.keyboard.press("Escape");
done(`the host's page was thrown away and a guest refreshed meanwhile: all back ${back} after the host, same cards`);

await freeze(host, Number(nap), gil);
done(`the host's phone slept for ${nap} s: everyone back ${await timed(async () => { await host.waitForTimeout(300); await calm(host); await calm(gil); await calm(gus); await gil.reload(); await gil.waitForSelector(".play", all); })} later, and people can still join`);

await freeze(gus, 25, host);
done(`a guest's phone slept for 25 s: back ${await timed(async () => { await gus.waitForTimeout(300); await calm(gus); })} later`);

if (relay) {
  await site.close();
  await gus.waitForSelector(".banner", all);
  await host.waitForTimeout(3000);
  site = await start();
  await calm(host);
  await calm(gil);
  await calm(gus);
  done("the relay restarted and everybody came back");
}

// ---- A guest who is really gone ----
await gus.goto("about:blank");
await host.waitForSelector(".banner.lost", all);
await picture(host, "away");
await host.tap(".banner.lost .btn");
await host.waitForSelector(".sheet .qr");
await picture(host, "options");
await host.keyboard.press("Escape");
await gus.goto(`${url}?nosw`);
await gus.waitForSelector(".resume");
await picture(gus, "banner");
await gus.tap(".resume button >> nth=0");
await gus.waitForSelector(".play", all);
await host.waitForFunction(() => !document.querySelector(".banner"), null, all);
done("the host sees who is missing, and that guest gets back in with one tap");

// Scanning the code again needs no name and no button.
await gus.goto("about:blank");
await gus.goto(`${url}?nosw#/join/${code}`);
await gus.waitForSelector(".play", all);
done("scanning the code again goes straight back to the same seat");

// ---- Two tabs ----
const second = await host.context().newPage();
await second.goto(`${url}?nosw`);
await second.waitForSelector(".resume", all);
await second.waitForTimeout(2500);
assert.equal(await second.locator(".in-room").count(), 0, "a second tab doesn't take the room without being asked");
await calm(host);
await second.locator(".resume button").first().tap();
await second.waitForSelector(".play", all);
await host.waitForSelector(".center .btn.primary", all);
await picture(host, "moved");
await calm(gil);
await calm(gus);
await host.tap(".center .btn.primary");
await go(host, "#/play");
await host.waitForSelector(".play", all);
await second.waitForSelector(".center .btn.primary", all);
await second.close();
await calm(gil);
done("the room moves between two tabs and back, and the guests don't lose it");

// ---- Closed by mistake ----
await go(host, "#/room");
await host.locator(".foot .btn.quiet").last().tap();
await host.waitForTimeout(350);
await host.locator(".foot .btn.quiet").last().tap();
await gil.waitForSelector(".center .btn.primary", all);
await picture(gil, "closed");
await go(host, "#/room");
await host.tap(".me-form .btn");
await host.waitForSelector(".room-badge", all);
assert.equal(await host.textContent(".room-badge strong"), code);
for (const page of [gil, gus]) { await page.waitForTimeout(400); await page.tap(".center .btn.primary"); await page.waitForSelector(".you-are-in", all); }
done("a new room has the same code, and people rejoin with one tap");

// Blank pages have no storage, which the helper that sets up each phone trips over.
assert.deepEqual([...host.errors, ...gil.errors, ...gus.errors].filter((error) => !error.includes("sessionStorage")), []);
for (const each of [browser, ...Object.values(sleepers)]) await each.close();
await site.close();
