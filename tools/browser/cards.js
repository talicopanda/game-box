// Face-down cards must show their back, and look the same for everyone: a different
// colour would give the impostor away before the card is even opened.
//
//   npm run cards
import assert from "node:assert/strict";
import { go, launch, phone, serve } from "./lib.js";

const site = await serve();
for (const engine of ["webkit", "chromium"]) {
  const browser = await launch(engine);
  const page = await phone(browser, site.url, { n: 3 });
  await go(page, "#/g/impostor");
  await page.tap(".start .btn.primary");
  const looks = new Set();
  for (let i = 0; i < 3; i++) {
    await page.tap(".handoff .btn");
    await page.waitForTimeout(1100);
    const side = () => page.evaluate(() => {
      const box = document.querySelector(".flip").getBoundingClientRect();
      return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2).closest(".flip-back, .flip-front")?.className.split(" ")[0];
    });
    assert.equal(await side(), "flip-back");
    looks.add((await page.locator(".flip").screenshot()).toString("base64"));
    await page.tap(".flip");
    await page.waitForTimeout(800);
    assert.equal(await side(), "flip-front");
    await page.tap(".foot .btn.primary");
    await page.waitForTimeout(200);
  }
  assert.equal(looks.size, 1, "closed cards look different from each other");
  console.log(`✔ ${engine}: cards start face down, all alike, and turn over`);
  await browser.close();
}
site.close();
