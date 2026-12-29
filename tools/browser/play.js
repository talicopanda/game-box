// Plays every game on one shared phone in a real browser, screenshots each kind of
// screen, and reports anything stuck, cut off, covered up or throwing errors.
//
//   npm run play                                  every game, iPhone 13, English
//   npm run play -- --games peas,duel --lang pt --device "iPhone SE" --engine chromium
import { GAMES } from "../../app/games/index.js";
import { args, go, launch, phone, serve, shot, SHOTS } from "./lib.js";

const { games, lang, device, engine, turns } = args({ games: "", lang: "en", device: "iPhone 13", engine: "webkit", turns: 90 });
const wanted = GAMES.filter((game) => !games || games.split(",").includes(game.id));
const REROLL = /Swap|Trocar|Different|Outr|Shuffle|Sortear|Skip|Pular|Dismiss|Arquivar|Pick another|Close enough|Foi quase/;
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

// Problems visible on the current screen.
const inspect = (page) => page.evaluate(() => {
  const found = [];
  const all = (selector) => [...document.querySelectorAll(selector)];
  if (document.documentElement.scrollWidth > innerWidth) found.push("scrolls sideways");
  for (const el of all(".stage .btn, .stage h1, .stage .option, .card p, .flip strong")) {
    if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== "inline") found.push(`text cut off: ${el.textContent.slice(0, 40)}`);
  }
  for (const el of all(".stage .title, .stage .option, .stage .btn, .stage .card, .stage .flip")) {
    const box = el.getBoundingClientRect();
    const y = box.top + box.height / 2;
    if (y < 0 || y > innerHeight - 110) continue;
    const hit = document.elementFromPoint(box.left + box.width / 2, y);
    if (hit && !el.contains(hit) && !hit.contains(el) && !hit.closest(".foot .btn")) found.push(`covered up: ${el.className}`);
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
  await page.click(".start .btn.primary");
  await page.waitForSelector(".play");
  const seen = new Set();
  for (let turn = 0; turn < Number(turns); turn++) {
    await page.waitForTimeout(40);
    const kind = await page.evaluate(() => {
      const special = document.querySelector(".stage .handoff");
      return special ? special.className : [...document.querySelectorAll(".view > *")].map((el) => el.className.split(" ")[0]).join("-") + document.querySelector(".play").className;
    });
    if (!seen.has(kind)) {
      seen.add(kind);
      await page.waitForTimeout(650); // let the entrance animation finish
      await shot(page, `${game.id}-${lang}-${String(seen.size).padStart(2, "0")}`);
      for (const problem of new Set(await inspect(page))) report(game.id, problem);
    }
    if (await page.$(".flip:not(.open)")) await page.click(".flip");
    for (const [i, input] of (await page.$$(".stage .input input")).entries()) {
      await input.fill((await input.getAttribute("inputmode")) === "numeric" ? String(3 + i + turn) : pickOne(["Moonwalk", "Capybara", "Grandma's lasagne", "Bad karaoke"]));
    }
    // Tap options until the confirm button wakes up (some screens want more than one).
    const instant = await page.$(".options.duo");
    for (const option of (await page.$$(".stage .option:not([disabled])")).sort(() => Math.random() - 0.5)) {
      await option.click();
      if (instant || (await page.$(".pick .btn.primary:not([disabled])"))) break;
    }
    if (instant) continue;
    const buttons = [];
    for (const button of await page.$$(".stage .foot .btn:not([disabled])")) if (!REROLL.test(await button.textContent())) buttons.push(button);
    if (!buttons.length) { report(game.id, `stuck on "${kind}"`); break; }
    await pickOne(buttons).click();
  }
  page.errors.forEach((error) => report(game.id, error));
  console.log(`${game.id}: ${seen.size} kinds of screen`);
  await browser.close();
}
site.close();
console.log(problems ? `${problems} problems` : "no problems", `· screenshots in ${SHOTS}`);
process.exitCode = problems ? 1 : 0;
