// Checks what play.js can't: dragging, undo, resuming after a refresh, offline mode,
// and the forward from /couples/.
//
//   npm run touch
//   npm run touch -- --engine webkit      (skips the offline check, which needs Chromium)
import assert from "node:assert/strict";
import { args, go, launch, phone, serve, shot } from "./lib.js";

const { engine } = args({ engine: "chromium" });
const site = await serve();
const browser = await launch(engine);
const page = await phone(browser, site.url, { n: 5 });
const done = (what) => console.log(`✔ ${what}`);
const next = ".foot .btn.primary:not([disabled])";
// Playwright can't scroll with a finger, so ask whether the page would let one.
const still = (selector) => page.evaluate((what) => ["touchstart", "touchmove"].every((kind) => !document.querySelector(what).dispatchEvent(new Event(kind, { bubbles: true, cancelable: true }))), selector);
const begin = async (id) => { await go(page, `#/g/${id}`); await page.tap(".start .btn.primary"); };

await begin("thread");
await page.tap(next);
for (let i = 0; i < 5; i++) { await page.tap(".handoff .btn"); await page.tap(".flip"); await page.tap(next); }
await page.tap(".handoff.middle .btn");
const order = () => page.evaluate(() => [...document.querySelectorAll(".order-item")].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((el) => el.querySelector(".person-name").textContent));
await page.waitForSelector(".order-item");
await page.waitForTimeout(700);
const [a, b, c, ...rest] = await order();
const box = await page.locator(".order-item", { hasText: a }).boundingBox();
await page.mouse.move(box.x + 80, box.y + 20);
await page.mouse.down();
await page.mouse.move(box.x + 80, box.y + 150, { steps: 10 });
await page.mouse.up();
await page.waitForTimeout(400);
assert.deepEqual(await order(), [b, c, a, ...rest]);
done("dragging reorders players");
await page.reload();
await page.waitForSelector(".order-item");
await page.waitForTimeout(400);
assert.deepEqual(await order(), [b, c, a, ...rest]);
done("a refresh goes back to the same game");
await page.tap('[aria-label="Menu"]');
await page.tap("text=Pause and see other games");
await page.waitForSelector(".resume");

await begin("dial");
await page.tap(".handoff .btn");
await page.fill(".input input", "tepid");
await page.tap(".input .btn.primary");
await page.tap(".handoff .btn");
await page.waitForTimeout(700);
const dial = await page.locator(".dial svg").boundingBox();
await page.mouse.move(dial.x + dial.width / 2, dial.y + 40);
await page.mouse.down();
await page.mouse.move(dial.x + dial.width * 0.8, dial.y + dial.height * 0.4, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(250);
const value = Number(await page.getAttribute(".dial svg", "aria-valuenow"));
assert.ok(value > 60 && value < 90, `dial at ${value}`);
assert.ok(await still(".dial svg"));
done("the dial follows a finger, and the page stays still");

await begin("artist");
for (let i = 0; i < 30 && !(await page.$(".paper.live")); i++) {
  if (await page.$(".flip:not(.open)")) await page.tap(".flip");
  await page.locator(`.handoff .btn, ${next}`).first().tap();
  await page.waitForTimeout(400);
}
assert.ok(await still(".paper.live"));
done("the page stays still under a finger that draws");

await begin("court");
await page.tap("text=Vote in secret");
await page.tap(".handoff .btn");
await page.tap(".option >> nth=0");
await page.tap(".pick .btn.primary");
assert.equal(await page.textContent(".handoff h1"), "Beto");
await page.tap('[aria-label="Menu"]');
await page.tap("text=Undo the last answer");
await page.waitForFunction(() => document.querySelector(".handoff h1")?.textContent === "Ana");
done("undo hands the phone back");

await begin("same");
await page.tap(".handoff .btn");
await page.fill(".input input", "Typing is slow");
await page.tap(".input .btn.primary");
await page.tap('[aria-label="Menu"]');
await page.waitForTimeout(400);
await shot(page, "aloud-menu");
await page.tap("text=Play out loud, no typing");
await page.waitForSelector(".pick");
assert.equal(await page.locator(".input, .handoff").count(), 0);
await page.waitForTimeout(500);
await shot(page, "aloud-same");
assert.ok(await page.isDisabled(".pick .btn.primary"));
await page.tap(".option >> nth=0");
await page.tap(".option >> nth=1");
await page.tap(".pick .btn.primary");
await page.waitForSelector(".scores em");
await page.reload();
await page.waitForSelector(".scores");
await page.tap(".foot .btn.primary");
await page.waitForSelector(".pick");
await go(page, "#/g/same");
await page.waitForSelector(".toggle input");
assert.ok(await page.locator(".toggle input").first().isChecked());
done("switching to out loud in the middle of a game works, and is remembered");

await page.goto(`${site.url}couples/`);
await page.waitForSelector(".couples-head");
assert.deepEqual(page.errors, []);
done("/couples/ forwards to the couples shelf");

if (engine === "chromium") {
  const context = await browser.newContext();
  const fresh = await context.newPage();
  await fresh.goto(site.url);
  await fresh.evaluate(() => navigator.serviceWorker.ready);
  await fresh.waitForTimeout(1500);
  await context.setOffline(true);
  await fresh.reload();
  await fresh.waitForSelector(".shelf");
  done("the shelf opens with no network");
}
await browser.close();
site.close();
