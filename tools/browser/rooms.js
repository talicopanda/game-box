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
import { args, go, launch, phone, serve } from "./lib.js";

const { relay, engine } = args({ relay: false, engine: "chrome" });
if (!relay && engine !== "chrome") throw new Error("Phone-to-phone checks need --engine chrome. Add --relay to use another engine.");
const site = relay
  ? await import("../../server/server.js").then(({ startServer }) => startServer({ port: 0, host: "127.0.0.1" })).then(({ port, close }) => ({ url: `http://127.0.0.1:${port}/`, close }))
  : await serve();
const browser = await launch(engine);
const done = (what) => console.log(`✔ ${what}`);
const next = ".foot .btn.primary:not([disabled])";
const holds = (page, name) => page.waitForFunction((who) => document.querySelector(".handoff h1")?.textContent === who, name);
const vote = async (page) => { await page.click(".option >> nth=0"); await page.click(".pick .btn.primary"); };

const host = await phone(browser, site.url);
await host.click("text=Host a room");
await host.fill(".me-form input", "Hana");
await host.click(".me-form .btn");
await host.waitForSelector(".room-badge", { timeout: 20000 });
const code = await host.textContent(".room-badge strong");
const guests = [];
for (const name of ["Gil", "Gus"]) {
  const guest = await phone(browser, site.url, { hash: `#/join/${code}`, lang: name === "Gus" ? "pt" : "en" });
  await guest.fill(".me-form input", name);
  await guest.click(".me-form .btn");
  await guest.waitForSelector(".you-are-in", { timeout: 30000 });
  guests.push(guest);
}
const [gil, gus] = guests;
await host.click(".phoneless summary");
await host.fill(".phoneless input", "Nan");
await host.press(".phoneless input", "Enter");
await gil.waitForFunction(() => document.querySelectorAll(".room-list li").length === 4);
done(`room ${code} has two guests and one person without a phone`);

const start = async (id) => {
  await go(host, `#/g/${id}`);
  await host.click(".start .btn.primary");
  for (const page of [host, ...guests]) await page.waitForSelector(".play");
};
await start("impostor");
const card = {};
for (const guest of guests) {
  await guest.click(".flip");
  card[guests.indexOf(guest)] = await guest.textContent(".flip-front strong");
  await guest.click(next);
}
for (const name of ["Hana", "Nan"]) {
  await holds(host, name);
  await host.click(".handoff .btn");
  await host.click(".flip");
  await host.click(next);
}
await host.click(".handoff.middle .btn");
await gil.waitForSelector(".line");
assert.equal(await gil.locator(".stage .foot .btn").count(), 0);
done("everyone saw a card, and guests can't move the shared screen on");

await gus.reload();
await gus.waitForSelector(".line", { timeout: 30000 });
await gus.click(".pill");
await gus.click(".sheet .flip");
assert.equal(await gus.textContent(".sheet .flip-front strong"), card[1]);
await gus.keyboard.press("Escape");
done("a guest refreshed and kept their card");

await host.reload();
await host.click("text=Secret ballot", { timeout: 70000 });
for (const guest of guests) { await guest.waitForSelector(".option", { timeout: 60000 }); await vote(guest); }
done("the host refreshed and the room carried on");
for (let i = 0; i < 2; i++) { await host.click(".handoff .btn"); await vote(host); }
await host.click(".handoff.middle .btn");

const finish = async () => {
  await host.click('[aria-label="Menu"]');
  await host.click("text=End this game");
  await host.click("text=Pick another game");
};
await finish();
await gil.waitForSelector(".you-are-in");
await start("likely");
await gus.context().close();
await vote(gil);
for (let i = 0; i < 2; i++) { await host.click(".handoff .btn"); await vote(host); }
await host.click('[aria-label="Menu"]');
await host.click("text=/Gus dropped out/", { timeout: 25000 });
await holds(host, "Gus");
await host.click(".handoff .btn");
await vote(host);
await host.click(".handoff.middle .btn");
await gil.waitForSelector(".crown");
done("a phone died and the host played that turn");

await finish();
await host.click(".crew-bar");
await host.click("text=Close the room");
await host.click("text=/Tap again/");
await gil.waitForSelector("text=That's all, folks");
assert.deepEqual([...host.errors, ...gil.errors], []);
done("the room closed cleanly");
await browser.close();
await site.close();
