// Plays every game on one shared phone in a real browser, screenshots each kind of
// screen, and reports anything stuck, cut off, covered up or throwing errors.
//
//   npm run play                                  every game, iPhone 13, English
// Games that need a phone each (Defuse It) are skipped here: see phones.js and decks.js.
//
//   npm run play -- --aloud                       the games that can be played without typing
//   npm run play -- --games peas,duel --lang pt --device "iPhone SE" --engine chromium
import { GAMES } from "../../app/games/index.js";
import { args, go, launch, padFits, phone, scribble, serve, shot, SHOTS } from "./lib.js";

const { games, lang, device, engine, turns, aloud } = args({ games: "", lang: "en", device: "iPhone 13", engine: "webkit", turns: 90, aloud: false });
const wanted = GAMES.filter((game) => game.phones !== true && (!aloud || game.aloud) && (!games || games.split(",").includes(game.id)));
const REROLL = /Swap|Trocar|Different|Outr|Shuffle|Sortear|Skip|Pular|Dismiss|Arquivar|Pick another|Escolher outro|Elegir otro|Cambiar|Otr[oa]|Saltar|Descartar|Barajar|Close enough|Quase igual|Casi igual/;
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

// Problems visible on the current screen.
const inspect = (page) => page.evaluate(() => {
  const found = [];
  const all = (selector) => [...document.querySelectorAll(selector)];
  if (document.documentElement.scrollWidth > innerWidth) found.push("scrolls sideways");
  for (const el of all(".stage .btn, .stage h1, .stage .option, .card p, .flip strong")) {
    if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== "inline") found.push(`text cut off: ${el.textContent.slice(0, 40)}`);
  }
  for (const el of all(".stage .title, .stage .option, .stage .btn, .stage .card, .stage .flip, .stage .paper, .stage .felt")) {
    const box = el.getBoundingClientRect();
    const y = box.top + box.height / 2;
    if (y < 0 || y > innerHeight - 110) continue;
    const hit = document.elementFromPoint(box.left + box.width / 2, y);
    if (hit && !el.contains(hit) && !hit.contains(el) && !hit.closest(".foot .btn")) found.push(`covered up: ${el.getAttribute("class")}`);
  }
  // A face-down card must show its back, not a blank front. This was live once.
  for (const el of all(".stage .flip:not(.open)")) {
    const box = el.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, Math.min(box.top + box.height / 2, innerHeight - 150));
    if (el.contains(hit) && !hit.closest(".flip-back") && hit !== el) found.push("a face-down card looks blank");
  }
  // A .foot background that escapes its box once hid whole screens.
  for (const el of all(".foot")) {
    if (parseFloat(getComputedStyle(el, "::before").height) > el.getBoundingClientRect().height + 60) found.push("a .foot background covers the screen");
  }
  return found;
});

const site = await serve();
let problems = 0;
const report = (id, what) => { problems += 1; console.log(`  ✖ ${id}: ${what}`); };

for (const game of wanted) {
  const browser = await launch(engine);
  const page = await phone(browser, site.url, { n: Math.max(game.min, Math.min(game.best[0], 7)), lang, device });
  await go(page, `#/g/${game.id}`);
  if (aloud) await page.locator(".toggle input").first().tap();
  await page.tap(".start .btn.primary");
  await page.waitForSelector(".play");
  const seen = new Set();
  for (let turn = 0; turn < Number(turns); turn++) {
    await page.waitForTimeout(40);
    const kind = await page.evaluate(() => {
      const special = document.querySelector(".stage .handoff");
      return special ? special.className : [...document.querySelectorAll(".view > *")].map((el) => (el.getAttribute("class") ?? el.tagName).split(" ")[0]).join("-") + document.querySelector(".play").className;
    });
    if (!seen.has(kind)) {
      seen.add(kind);
      await page.waitForTimeout(650); // let the entrance animation finish
      await shot(page, `${game.id}-${lang}-${String(seen.size).padStart(2, "0")}`);
      for (const problem of new Set(await inspect(page))) report(game.id, problem);
    }
    if (await page.$(".flip:not(.open)")) {
      await page.tap(".flip");
      if (await page.evaluate(() => { const side = document.querySelector(".flip-front"); return side.scrollHeight > side.clientHeight + 2; })) report(game.id, "text spills out of the secret card");
    }
    for (const [i, input] of (await page.$$(".stage .input input")).entries()) {
      await input.fill((await input.getAttribute("inputmode")) === "numeric" ? String(3 + i + turn) : pickOne(["Moonwalk", "Capybara", "Grandma's lasagne", "Bad karaoke"]));
    }
    if (!(await padFits(page))) report(game.id, "part of the drawing pad is covered");
    if (await page.$(".paper.live")) await scribble(page);
    const move = pickOne(await page.$$(".felt button:not([disabled])"));
    if (move && Math.random() < 0.8) { await move.tap(); continue; }
    const card = pickOne(await page.$$(".stage button.tile, .stage .field button"));
    if (card && (Math.random() < 0.5 || !(await page.$(".stage .foot .btn:not([disabled])")))) { await card.tap(); await page.waitForTimeout(320); continue; }
    // Tap options until the confirm button wakes up (some screens want more than one).
    const instant = await page.$(".options.instant");
    // Some instant screens also have a button, like "prove it". Press it now and then.
    const other = instant && (await page.$(".stage .foot .btn:not([disabled]):not(.quiet)"));
    if (other && Math.random() < 0.4) { await other.tap(); continue; }
    for (const option of (await page.$$(".stage .option:not([disabled])")).sort(() => Math.random() - 0.5)) {
      await option.tap();
      if (instant || (await page.$(".pick .btn.primary:not([disabled])"))) break;
    }
    if (instant) continue;
    const awake = await page.$$(".stage .foot .btn:not([disabled])");
    const buttons = [];
    for (const button of awake) if (!REROLL.test(await button.textContent())) buttons.push(button);
    if (!buttons.length && awake.length === 1) buttons.push(awake[0]); // "Swap roles" is the way on, not a reroll
    if (!buttons.length) { report(game.id, `stuck on "${kind}"`); break; }
    await pickOne(buttons).tap();
  }
  page.errors.forEach((error) => report(game.id, error));
  console.log(`${game.id}: ${seen.size} kinds of screen`);
  await browser.close();
}
site.close();
console.log(problems ? `${problems} problems` : "no problems", `· screenshots in ${SHOTS}`);
process.exitCode = problems ? 1 : 0;
