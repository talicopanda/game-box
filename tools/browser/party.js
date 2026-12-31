// The write, draw and vote games, on four phones at once: Last Laugh, Red-Handed, Fine Art, Out of
// Context, Patent Pending and Fifty-Fifty. Every phone taps whatever it is offered for a few rounds.
// Uses server/ (run npm install there first).
//
//   npm run party
//   npm run party -- --lang pt --device "iPhone SE"
import assert from "node:assert/strict";
import { startServer } from "../../server/server.js";
import { args, go, launch, openRoom, scribble, shot, SHOTS } from "./lib.js";

const { lang, device, engine } = args({ lang: "en", device: "iPhone 13", engine: "webkit" });
const site = await startServer({ port: 0, host: "127.0.0.1" });
const browser = await launch(engine);
const { host, guests } = await openRoom(browser, `http://127.0.0.1:${site.port}/`, { guests: ["Gil", "Gus", "Bia"], lang: () => lang, device });
const phones = [host, ...guests];
let typed = 0;

// One tap, line or drawing. Says whether there was anything to do.
async function move(page) {
  if (await page.$(".flip:not(.open)")) await page.tap(".flip");
  const input = await page.$(".stage .input input");
  if (input && !(await input.inputValue())) await input.fill(`Answer number ${++typed}`);
  if (await page.$(".paper.live")) await scribble(page);
  const options = await page.$$(".stage .option:not([disabled])");
  if (options.length) await options[Math.floor(Math.random() * options.length)].tap();
  const button = await page.$(".stage .foot .btn.primary:not([disabled])");
  if (!button) return false;
  await button.tap();
  await page.waitForTimeout(330);
  return true;
}

for (const id of ["laugh", "hands", "gallery", "twist", "pitch", "half"]) {
  await go(host, `#/g/${id}`);
  await host.waitForTimeout(600);
  await host.tap(".start .btn.primary");
  for (const page of phones) await page.waitForSelector(".play");
  const seen = new Set();
  let idle = 0;
  for (let turn = 0; turn < 26; turn++) {
    let moved = false;
    for (const [i, page] of phones.entries()) {
      const kind = `${i ? "guest" : "host"}-${await page.evaluate(() => [...document.querySelectorAll(".view > *")].map((el) => (el.getAttribute("class") ?? el.tagName).split(" ")[0]).join("-"))}`;
      if (i < 2 && !seen.has(kind)) {
        seen.add(kind);
        await page.waitForTimeout(500);
        await shot(page, `party-${lang}-${id}-${String(seen.size).padStart(2, "0")}`);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${id} scrolls sideways`);
      }
      moved = (await move(page)) || moved;
    }
    idle = moved ? 0 : idle + 1;
    assert.ok(idle < 4, `${id}: nobody has anything to do`);
  }
  await host.tap('[aria-label="Menu"]');
  await host.locator(".sheet .btn.quiet").last().tap();
  await host.waitForSelector(".podium");
  await host.waitForTimeout(400);
  await host.locator(".foot .btn.quiet").last().tap();
  await host.waitForSelector(".home");
  console.log(`✔ ${id}: ${seen.size} kinds of screen, and nobody got stuck`);
}
assert.deepEqual(phones.flatMap((page) => page.errors), []);
await browser.close();
await site.close();
console.log(`no problems · screenshots in ${SHOTS}`);
