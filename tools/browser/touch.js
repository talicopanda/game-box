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

// The shelf: the picker, going into a game and back, and no sliding sideways.
for (const filter of ["", "loud", "couples", "", "", ""]) {
  await go(page, `#/${filter}`);
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    scrollTo(0, 0);
    window.__roll = [];
    const watch = () => {
      const lit = document.querySelector(".box.lit")?.getBoundingClientRect();
      if (lit) __roll.push({ id: document.querySelector(".box.lit").hash, y: (lit.top + lit.bottom) / 2 / innerHeight });
      if (location.hash.startsWith("#/g/")) window.__rolled = location.hash; else requestAnimationFrame(watch);
    };
    window.__rolled = null;
    watch();
  });
  await page.tap(".roll");
  await page.waitForFunction(() => window.__rolled, null, { timeout: 8000 });
  const { seen, picked } = await page.evaluate(() => ({ seen: __roll, picked: __rolled }));
  // The shelf may start below the screen, so give it a moment to come into view.
  const late = seen.slice(Math.floor(seen.length * 0.12));
  assert.ok(late.every(({ y }) => y > 0.02 && y < 0.98), `on ${filter || "all"}, the highlight left the screen`);
  assert.ok(new Set(seen.map(({ id }) => id)).size > 3, "it should run past a few games");
  assert.equal(seen.at(-1).id, picked, "it opens the one it landed on");
  await page.waitForSelector(".setup");
  await page.waitForTimeout(500);
  await page.tap(".setup .topbar .icon-btn");
  await page.waitForSelector(".home");
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => location.hash), `#/${filter}`, "back to the same shelf");
  const y = await page.evaluate((id) => { const box = document.querySelector(`.box[href="${id}"]`).getBoundingClientRect(); return (box.top + box.bottom) / 2 / innerHeight; }, picked);
  assert.ok(y > 0 && y < 1, "back to the same place on it");
}
done("the page follows the picker, and coming back finds the same place on the shelf");
assert.deepEqual(await page.evaluate(() => { const wide = document.createElement("div"); wide.style.cssText = "width:3000px;height:1px"; document.body.append(wide); scrollTo(90, scrollY); const x = scrollX; wide.remove(); return [x, getComputedStyle(document.documentElement).touchAction]; }).then(([x, touch]) => [x, touch.split(" ").sort()]), [0, ["pan-y", "pinch-zoom"]]);
done("the page can't slide sideways");

await go(page, "#/");
await page.waitForTimeout(500);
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

// The shelf: a new order on every visit, the same one while browsing.
const shelf = () => page.locator(".shelf >> nth=0").locator(".box-name").allTextContents();
const all = () => page.locator(".box").evaluateAll((boxes) => boxes.map((box) => box.hash));
await page.evaluate(() => localStorage.setItem("gamebox.crew", "[]"));
await page.goto(`${site.url}?nosw&shelf#/`);
await page.waitForSelector(".shelf");
const [favorites, first] = [await shelf(), await all()];
await go(page, "#/g/bingo");
await page.waitForSelector(".cover");
await go(page, "#/");
await page.waitForSelector(".shelf");
assert.deepEqual(await all(), first, "the same after looking at a game");
await page.evaluate(() => {
  const now = Date.now;
  const see = (state) => { Object.defineProperty(document, "visibilityState", { value: state, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); };
  see("hidden"); see("visible"); // a quick look at a message
  window.quick = [...document.querySelectorAll(".box")].map((box) => box.hash);
  see("hidden"); Date.now = () => now() + 2 * 3600 * 1000; see("visible");
});
await page.waitForTimeout(100);
assert.deepEqual(await page.evaluate(() => window.quick), first, "the same after a quick look at a message");
const later = await all();
assert.notDeepEqual(later, first, "another one after two hours away");
await page.reload();
await page.waitForSelector(".shelf");
assert.notDeepEqual(await all(), later, "another one on the next visit");
assert.deepEqual((await all()).sort(), first.sort(), "no game is missing or doubled");
assert.deepEqual((await shelf()).sort(), favorites.sort(), "the favorites stay on top");
done("the shelf has a new order on every visit, and holds still while browsing");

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
