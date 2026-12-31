// From a game's page to a room and into that game: the offer to link phones, the room
// remembering the game, and guests seeing what's coming. Uses server/ (run npm install there first).
//
//   npm run link
//   npm run link -- --lang pt --device "iPhone SE" --engine chromium
import assert from "node:assert/strict";
import { startServer } from "../../server/server.js";
import { args, go, launch, phone, shot, SHOTS } from "./lib.js";

const { lang, device, engine } = args({ lang: "en", device: "iPhone 13", engine: "webkit" });
const site = await startServer({ port: 0, host: "127.0.0.1" });
const url = `http://127.0.0.1:${site.port}/`;
const browser = await launch(engine);
const done = (what) => console.log(`✔ ${what}`);
const picture = async (page, name) => {
  await page.waitForTimeout(600);
  await shot(page, `link-${lang}-${name}`);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".link-up, .own, .who, .next-game, .btn")].every((el) => el.scrollWidth <= el.clientWidth + 1)), `${name} doesn't fit`);
};
const join = async (code, name) => {
  const guest = await phone(browser, url, { hash: `#/join/${code}`, lang, device });
  await guest.fill(".me-form input", name);
  await guest.tap(".me-form .btn");
  await guest.waitForSelector(".you-are-in", { timeout: 30000 });
  return guest;
};

const host = await phone(browser, url, { n: 4, lang, device });
await picture(host, "home");
for (const [id, kind] of [["impostor", ".link-up:not(.big)"], ["stop", "button.link-up.big"], ["last", "button.link-up.big"], ["campfire", null]]) {
  await go(host, `#/g/${id}`);
  await host.waitForTimeout(600); // the last page is still sliding away
  assert.equal(await host.locator(".link-up").count(), kind ? 1 : 0, id);
  if (kind) await host.waitForSelector(kind);
  await picture(host, `page-${id}`);
  const low = await host.evaluate(() => { scrollTo(0, 0); return document.querySelector(".start .btn.primary").getBoundingClientRect().bottom - innerHeight; });
  assert.ok(low <= (device === "iPhone SE" ? 70 : 6), `${id}: the start button is ${Math.round(low)}px below the screen`);
  if (kind) { await host.locator(".link-up").scrollIntoViewIfNeeded(); await host.evaluate(() => scrollBy(0, 120)); await picture(host, `offer-${id}`); }
}
await go(host, "#/g/impostor");
await host.waitForTimeout(500);
await host.context().setOffline(true);
await go(host, "#/g/fibs");
await host.waitForTimeout(500);
if (await host.evaluate(() => navigator.onLine === false)) assert.equal(await host.locator(".link-up").count(), 0, "no offer without internet");
await host.context().setOffline(false);
done("the offer matches the game, and stays away where it can't help");

await go(host, "#/g/last");
await host.waitForTimeout(500);
await host.tap(".start .btn.primary");
await host.waitForSelector(".me-form");
await picture(host, "intro");
await host.fill(".me-form input", "Hana");
await host.tap(".me-form .btn");
await host.waitForSelector(".room-badge", { timeout: 20000 });
const code = await host.textContent(".room-badge strong");
assert.equal(await host.locator(".next-game").count(), 1);
assert.ok(await host.locator(".foot .btn.primary").isDisabled(), "nobody to play with yet");
await picture(host, "lobby-alone");
const gil = await join(code, "Gil");
await gil.waitForSelector(".next-game");
await picture(gil, "guest");
await host.waitForSelector(".foot .btn.primary:not([disabled])");
await picture(host, "lobby-ready");
await host.reload();
await host.waitForSelector(".next-game", { timeout: 20000 });
await host.waitForSelector(".foot .btn.primary:not([disabled])", { timeout: 30000 });
await host.tap(".foot .btn.primary");
await host.waitForSelector(".setup");
assert.equal(await host.evaluate(() => location.hash), "#/g/last");
assert.equal(await host.locator(".link-up").count(), 0, "already linked");
await host.tap(".start .btn.primary");
for (const page of [host, gil]) await page.waitForSelector(".play");
done("a room opened for a game leads straight into it, even after a refresh");

await host.tap(".play .topbar .icon-btn >> nth=0");
await host.locator(".sheet .btn.quiet").last().tap();
await host.locator(".view > .foot .btn.quiet").tap();
await host.waitForSelector(".home");
await gil.waitForSelector(".you-are-in");
assert.equal(await gil.locator(".next-game").count(), 0, "the next game is open again");
await go(host, "#/g/impostor");
await host.waitForTimeout(500);
await host.tap(".start .btn.primary");
await gil.waitForSelector(".next-game");
await host.locator(".foot .pairs .btn.quiet").first().tap();
await host.waitForSelector(".home");
await gil.waitForFunction(() => !document.querySelector(".next-game"));
done("too few people leads back to the room, and changing your mind clears it");

assert.deepEqual([...host.errors, ...gil.errors], []);
await browser.close();
await site.close();
console.log(`no problems · screenshots in ${SHOTS}`);
