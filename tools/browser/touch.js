// Checks what play.js can't: dragging, undo, resuming after a refresh, offline mode,
// the forward from /couples/ and the untouched /birthday/ page.
//
//   npm run touch
//   npm run touch -- --engine webkit      (skips the offline check, which needs Chromium)
import assert from "node:assert/strict";
import { args, go, launch, phone, serve } from "./lib.js";

const { engine } = args({ engine: "chromium" });
const site = await serve();
const browser = await launch(engine);
const page = await phone(browser, site.url, { n: 5 });
const done = (what) => console.log(`✔ ${what}`);
const next = ".foot .btn.primary:not([disabled])";
const begin = async (id) => { await go(page, `#/g/${id}`); await page.click(".start .btn.primary"); };

await begin("thread");
await page.click(next);
for (let i = 0; i < 5; i++) { await page.click(".handoff .btn"); await page.click(".flip"); await page.click(next); }
await page.click(".handoff.middle .btn");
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
await page.click('[aria-label="Menu"]');
await page.click("text=Pause and see other games");
await page.waitForSelector(".resume");

await begin("dial");
await page.click(".handoff .btn");
await page.fill(".input input", "tepid");
await page.click(".input .btn.primary");
await page.click(".handoff .btn");
await page.waitForTimeout(700);
const dial = await page.locator(".dial svg").boundingBox();
await page.mouse.move(dial.x + dial.width / 2, dial.y + 40);
await page.mouse.down();
await page.mouse.move(dial.x + dial.width * 0.8, dial.y + dial.height * 0.4, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(250);
const value = Number(await page.getAttribute(".dial svg", "aria-valuenow"));
assert.ok(value > 60 && value < 90, `dial at ${value}`);
done("the dial follows a finger");

await begin("court");
await page.click("text=Vote in secret");
await page.click(".handoff .btn");
await page.click(".option >> nth=0");
await page.click(".pick .btn.primary");
assert.equal(await page.textContent(".handoff h1"), "Beto");
await page.click('[aria-label="Menu"]');
await page.click("text=Undo the last answer");
await page.waitForFunction(() => document.querySelector(".handoff h1")?.textContent === "Ana");
done("undo hands the phone back");

await page.goto(`${site.url}couples/`);
await page.waitForSelector(".couples-head");
await page.goto(`${site.url}birthday/`);
await page.waitForSelector(".start-panel");
assert.deepEqual(page.errors, []);
done("/couples/ forwards and /birthday/ still works");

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
