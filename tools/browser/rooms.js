// Plays in a real room: a host, two guests and someone without a phone. Covers private
// cards, refreshes of a guest and of the host, a phone that dies, and closing the room.
//
//   npm run rooms                 phone to phone (needs internet for the PeerJS broker)
//   npm run rooms -- --relay      through server/server.js (run npm install in server/ first)
//
// Uses the installed Google Chrome. Phone-to-phone play listens for connections, and on a
// Mac with the firewall on, Playwright's own browsers make macOS ask the user about it and
// fail to connect. With --relay nothing listens, so --engine webkit or chromium is fine.
import assert from "node:assert/strict";
import { args, go, launch, openRoom, serve, shot } from "./lib.js";

const { relay, engine } = args({ relay: false, engine: "chrome" });
if (!relay && engine !== "chrome") throw new Error("Phone-to-phone checks need --engine chrome. Add --relay to use another engine.");
const site = relay
  ? await import("../../server/server.js").then(({ startServer }) => startServer({ port: 0, host: "127.0.0.1" })).then(({ port, close }) => ({ url: `http://127.0.0.1:${port}/`, close }))
  : await serve();
const browser = await launch(engine);
const done = (what) => console.log(`✔ ${what}`);
const next = ".foot .btn.primary:not([disabled])";
const holds = (page, name) => page.waitForFunction((who) => document.querySelector(".handoff h1")?.textContent === who, name);
const vote = async (page) => { await page.tap(".option >> nth=0"); await page.tap(".pick .btn.primary"); };

const { host, guests, code } = await openRoom(browser, site.url, { lang: (name) => (name === "Gus" ? "pt" : "en") });
const [gil, gus] = guests;
await host.tap(".phoneless summary");
await host.fill(".phoneless input", "Nan");
await host.press(".phoneless input", "Enter");
await gil.waitForFunction(() => document.querySelectorAll(".room-list li").length === 4);
done(`room ${code} has two guests and one person without a phone`);

const start = async (id) => {
  await go(host, `#/g/${id}`);
  await host.tap(".start .btn.primary");
  for (const page of [host, ...guests]) await page.waitForSelector(".play");
};
await start("impostor");
const card = {};
for (const guest of guests) {
  await guest.tap(".flip");
  card[guests.indexOf(guest)] = await guest.textContent(".flip-front strong");
  await guest.tap(next);
}
for (const name of ["Hana", "Nan"]) {
  await holds(host, name);
  await host.tap(".handoff .btn");
  await host.tap(".flip");
  await host.tap(next);
}
await host.tap(".handoff.middle .btn");
await gil.waitForSelector(".line");
assert.equal(await gil.locator(".stage .foot .btn").count(), 0);
done("everyone saw a card, and guests can't move the shared screen on");

await gus.reload();
await gus.waitForSelector(".line", { timeout: 30000 });
await gus.tap(".pill");
await gus.tap(".sheet .flip");
assert.equal(await gus.textContent(".sheet .flip-front strong"), card[1]);
await gus.keyboard.press("Escape");
done("a guest refreshed and kept their card");

// As if the host had been gone for six minutes: the guest is asked before trying again.
await gus.evaluate(() => { const now = Date.now; Date.now = () => now() + 360000; });
await gus.waitForSelector(".banner.lost", { timeout: 15000 });
await shot(gus, "rooms-lost");
await gus.tap(".banner.lost .btn");
await gus.waitForFunction(() => !document.querySelector(".banner"), null, { timeout: 30000 });
await gus.waitForSelector(".pill");
done("after a long silence a guest taps to reconnect, and still has their seat");

// Out by themselves, then out because the host said so. Either way the way back leads to the same seat.
const seatId = () => gus.evaluate(() => JSON.parse(localStorage.getItem("gamebox.joined")).pid);
const id = await seatId();
const comeBack = async (what) => {
  await gus.waitForSelector(".home");
  assert.equal(await gus.evaluate(() => location.hash), "#/");
  assert.equal(await seatId(), id);
  await go(gus, `#/join/${code}`);
  await gus.tap(".me-form .btn");
  await gus.waitForSelector(".line", { timeout: 30000 });
  await gus.tap(".pill");
  await gus.tap(".sheet .flip");
  assert.equal(await gus.textContent(".sheet .flip-front strong"), card[1]);
  await gus.keyboard.press("Escape");
  await gus.waitForFunction(() => !document.querySelector(".sheet"));
  assert.equal(await seatId(), id);
  done(`a guest ${what}, came back, and has the same seat and card`);
};
await gus.tap('[aria-label="Menu"]');
await gus.locator(".sheet .btn.quiet").last().tap();
await comeBack("left");
await go(host, "#/room");
await host.tap('[aria-label="Remove Gus"]');
await gus.waitForSelector("text=/tirou você/");
await gus.locator(".center .btn.quiet").tap();
await comeBack("was removed");
await go(host, "#/play");

await host.reload();
await host.tap("text=Secret ballot", { timeout: 70000 });
for (const guest of guests) { await guest.waitForSelector(".option", { timeout: 60000 }); await vote(guest); }
done("the host refreshed and the room carried on");
for (let i = 0; i < 2; i++) { await host.tap(".handoff .btn"); await vote(host); }
await host.tap(".handoff.middle .btn");

const finish = async () => {
  await host.tap('[aria-label="Menu"]');
  await host.tap("text=End this game");
  await host.tap("text=Pick another game");
};
await finish();
await gil.waitForSelector(".you-are-in");
await start("likely");
await gus.context().close();
await vote(gil);
for (let i = 0; i < 2; i++) { await host.tap(".handoff .btn"); await vote(host); }
await host.tap('[aria-label="Menu"]');
await host.tap("text=/Gus dropped out/", { timeout: 25000 });
await holds(host, "Gus");
await host.tap(".handoff .btn");
await vote(host);
await host.tap(".handoff.middle .btn");
await gil.waitForSelector(".crown");
done("a phone died and the host played that turn");

await finish();
await host.tap(".crew-bar");
await host.tap("text=Close the room");
await host.tap("text=/Tap again/");
await gil.waitForSelector("text=That's a wrap");
assert.deepEqual([...host.errors, ...gil.errors, ...gus.errors], []);
done("the room closed cleanly");
await browser.close();
await site.close();
