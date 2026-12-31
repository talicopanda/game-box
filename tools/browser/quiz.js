// "Help us choose": answers a few questions, checks the suggestions and what can be done with them.
//
//   npm run quiz
//   npm run quiz -- --lang es --device "iPhone SE"
import assert from "node:assert/strict";
import { GAMES } from "../../app/games/index.js";
import { args, go, launch, phone, serve, shot, SHOTS } from "./lib.js";

const { lang, device, engine } = args({ lang: "en", device: "iPhone 13", engine: "webkit" });
const site = await serve();
const browser = await launch(engine);
const done = (what) => console.log(`✔ ${what}`);
const boxes = (page) => page.locator(".box").evaluateAll((all) => all.map((el) => el.hash.slice(4)));
const picture = async (page, name) => {
  await page.waitForTimeout(500);
  await shot(page, `quiz-${lang}-${name}`);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".pickers .btn, .quiz-options button, .chip")].every((el) => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= innerWidth + 1)), `${name} doesn't fit`);
};
const answer = async (page, n) => { await page.waitForSelector(".quiz-options button"); await page.tap(`.quiz-options button >> nth=${n}`); };

// Nobody has typed any names, so it asks everything.
const page = await phone(browser, site.url, { lang, device });
await picture(page, "home");
await page.tap(".help");
await page.waitForSelector(".quiz");
assert.equal(await page.locator(".quiz-steps i").count(), 5);
await picture(page, "1-count");
await answer(page, 0); // two people
await picture(page, "2-who");
await answer(page, 0); // a couple
await picture(page, "3-mood");
await page.tap(".quiz .btn.quiet >> nth=0"); // back
await answer(page, 0);
await answer(page, 3); // a good conversation
await picture(page, "4-phones");
await answer(page, 0); // one phone
await picture(page, "5-time");
await answer(page, 0); // quick
await page.waitForSelector(".matched");
await page.waitForFunction(() => !document.querySelector(".sheet"));
await page.waitForTimeout(700);
const first = await boxes(page);
assert.equal(first.length, 6);
const games = first.map((id) => GAMES.find((game) => game.id === id));
assert.ok(games.every((game) => game.min <= 2 && game.phones !== true) && games.slice(0, 3).every((game) => game.vibes.includes("talk")), first.join());
await picture(page, "6-results");
done(`a couple who wants to talk gets ${first.slice(0, 3).join(", ")}`);

await page.tap(".more-row .btn.plain");
await page.waitForFunction(() => document.querySelectorAll(".box").length === 12);
assert.deepEqual((await boxes(page)).slice(0, 6), first, "more go underneath");
await page.locator(".more-row").scrollIntoViewIfNeeded();
await picture(page, "7-more");
const shown = await boxes(page);
await page.tap(".roll");
await page.waitForFunction(() => location.hash.startsWith("#/g/"), null, { timeout: 9000 });
assert.ok(shown.includes(await page.evaluate(() => location.hash.slice(4))), "the picker only picks from the suggestions");
await page.waitForTimeout(600);
await page.tap(".setup .topbar .icon-btn");
await page.waitForSelector(".matched");
await page.waitForTimeout(600);
assert.deepEqual(await boxes(page), shown, "still there after looking at a game");
done("showing more, picking at random and coming back all keep the suggestions");

await page.evaluate(() => scrollTo(0, 0));
await page.tap(".matched .chip >> nth=0");
await answer(page, 3); // five people: no longer a couple
await page.waitForFunction(() => !document.querySelector(".sheet"));
await page.waitForTimeout(700);
assert.ok((await boxes(page)).every((id) => GAMES.find((game) => game.id === id).max >= 5));
await picture(page, "8-changed");
await page.tap(".more-row .btn.quiet");
await page.waitForFunction((n) => document.querySelectorAll(".box").length === n, GAMES.length);
assert.equal(await page.locator(".matched").count(), 0);
done("one answer can change on its own, and every game is one tap away");

// With names already in, it doesn't ask how many.
const known = await phone(browser, site.url, { n: 4, lang, device });
await go(known, "#/loud");
await known.waitForTimeout(600);
await known.tap(".help");
await known.waitForSelector(".quiz");
assert.equal(await known.locator(".quiz-steps i").count(), 4);
for (const n of [1, 0, 1, 1]) await answer(known, n);
await known.waitForSelector(".matched");
await known.waitForTimeout(1200);
assert.ok((await boxes(known)).every((id) => GAMES.find((game) => game.id === id).crowd.includes("family")));
await picture(known, "9-family");
done("known answers aren't asked, and it works from any shelf");

// Nobody has to answer everything.
const lazy = await phone(browser, site.url, { lang, device });
await lazy.tap(".help");
await lazy.waitForSelector(".quiz");
assert.equal(await lazy.locator(".enough").count(), 0, "nothing to go on yet");
await lazy.tap(".skip");
await lazy.tap(".skip");
await answer(lazy, 1); // lying to each other
await picture(lazy, "10-enough");
await lazy.tap(".enough");
await lazy.waitForSelector(".matched");
await lazy.waitForTimeout(900);
assert.ok((await boxes(lazy)).every((id) => GAMES.find((game) => game.id === id).vibes.includes("bluff")));
assert.equal(await lazy.locator(".chip.blank").count(), 4);
await picture(lazy, "11-one-answer");
await lazy.tap(".matched .chip >> nth=0");
await answer(lazy, 0); // now there are two
await lazy.waitForFunction(() => document.querySelectorAll(".chip.blank").length === 3);
await lazy.waitForTimeout(900);
await lazy.tap(".matched .chip >> nth=2");
await lazy.tap(".skip"); // and the mood doesn't matter after all
await lazy.waitForFunction(() => document.querySelectorAll(".chip.blank").length === 4);
await lazy.waitForTimeout(900);
await lazy.tap(".matched .chip >> nth=0");
await lazy.tap(".skip");
await lazy.waitForFunction((n) => document.querySelectorAll(".box").length === n, GAMES.length);
done("one answer is enough, any can be added or taken back, and none means every game");

assert.deepEqual([...page.errors, ...known.errors, ...lazy.errors], []);
await browser.close();
site.close();
console.log(`no problems · screenshots in ${SHOTS}`);
