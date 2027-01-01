// The games that come alive with a phone each, and what happens when somebody leaves: Defuse It, Card Table, Broken Telephone,
// Murder Night, Cold Case, Two Alibis, The Interrogation and Who's the Mole?. Plays them in a room of three or four phones and photographs both sides.
// Uses server/, so nothing listens on the network (run npm install in server/ first).
// With --peer it connects phone to phone instead, which needs Google Chrome and internet.
//
//   npm run phones
//   npm run phones -- --lang pt --device "iPhone SE" --engine chromium
//   npm run phones -- --peer
import assert from "node:assert/strict";
import { args, go, launch, openRoom, padFits, scribble, serve, shot, SHOTS } from "./lib.js";

const { lang, device, engine, peer } = args({ lang: "en", device: "iPhone 13", engine: "webkit", peer: false });
const site = peer
  ? await serve()
  : await import("../../server/server.js").then(({ startServer }) => startServer({ port: 0, host: "127.0.0.1" })).then(({ port, close }) => ({ url: `http://127.0.0.1:${port}/`, close }));
const browser = await launch(peer ? "chrome" : engine);
const { host, guests, code } = await openRoom(browser, site.url, { guests: ["Gil", "Gus", "Bia"], lang: () => lang, device });
const phones = [host, ...guests];
const done = (what) => console.log(`✔ ${what}`);
const picture = async (page, name) => { await page.waitForTimeout(500); await shot(page, `phones-${lang}-${name}`); await tidy(page, name); };

async function tidy(page, name) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll(".stage button, .felt li")].some((el) => el.getBoundingClientRect().right > innerWidth + 1));
  assert.ok(await padFits(page), `${name}: part of the drawing pad is covered`);
  assert.ok(!wide, `${name} doesn't fit the screen`);
}
async function start(id, choose) {
  await go(host, `#/g/${id}`);
  await host.waitForSelector(".start");
  if (choose) await host.tap(choose);
  await picture(host, `${id}-setup`);
  await host.tap(".start .btn.primary");
  for (const page of phones) await page.waitForSelector(".play");
}
async function finish() {
  await host.tap(".play .topbar .icon-btn >> nth=0");
  await host.tap(`text=${{ en: "End this game", pt: "Encerrar o jogo", es: "Terminar el juego" }[lang]}`);
  await host.waitForTimeout(400);
  await picture(host, "over");
  await host.evaluate(() => { location.hash = "#/"; });
}

await start("defuse", 'fieldset:first-child button:has-text("' + (lang === "en" ? "Hard" : "Difícil") + '")');
await picture(guests[0], "defuse-ready");
await guests[0].tap(".foot .btn.primary");
for (const page of phones) await page.waitForSelector(".timer");
const tabs = await host.locator(".tabs .option").count();
assert.equal(tabs, 5);
for (let i = 0; i < tabs; i++) {
  await host.tap(`.tabs .option >> nth=${i}`);
  await picture(host, `defuse-bomb-${i}`);
}
assert.equal(await host.locator(".glyphs:not(.pad), .maze.print, .path, .switches.print").count(), 0);
// The host's phone holds the whole game, so look up the right wire and cut it.
const { wireAnswer } = await import("../../app/games/defuse.js");
const find = (value) => (value && typeof value === "object" ? (value.manual ? value : Object.values(value).map(find).find(Boolean)) : null);
const bomb = await host.evaluate(() => Object.values(localStorage).filter((text) => text.includes("manual")).map((text) => JSON.parse(text)));
const state = find(bomb);
await host.tap(`.tabs .option >> nth=${state.parts.findIndex((part) => part.kind === "wires")}`);
await host.tap(`.wires li:nth-child(${wireAnswer(state.manual.wires.rules, state.parts.find((part) => part.kind === "wires").wires) + 1}) button`);
await host.waitForSelector(".tabs .done");
await picture(host, "defuse-solved");
let pages = 0;
for (const [g, guest] of guests.entries()) {
  const own = await guest.locator(".tabs .option").count();
  for (let i = 0; i < Math.max(1, own); i++) {
    if (own) await guest.tap(`.tabs .option >> nth=${i}`);
    await picture(guest, `defuse-page-${g}${i}`);
    pages += 1;
  }
}
assert.equal(pages, 5);
done("Defuse It: the bomb is on one phone and its five pages are spread over the others");
for (let i = 0; i < 40 && !(await host.$(".tone-color")); i++) {
  const buttons = await host.$$(".view :is(.wires, .glyphs, .switches, .maze) button:not([disabled]), .big-button, .view > .foot .btn");
  await buttons[Math.floor(Math.random() * buttons.length)]?.tap();
  if (i % 4 === 3) await host.tap(`.tabs .option >> nth=${(i >> 2) % 5}`).catch(() => {});
}
await picture(host, "defuse-later");
await finish();

await start("cards");
const [gil, gus, bia] = guests;
await gil.waitForSelector(".fan .playing");
const total = async () => Promise.all(phones.map((page) => page.locator(".fan .playing").count()));
assert.deepEqual(await total(), [5, 5, 5, 5]);
await gil.evaluate(() => scrollTo(0, 0));
const low = await gil.evaluate(() => document.querySelector(".fan .playing").getBoundingClientRect().bottom - innerHeight);
assert.ok(low < 0, "your own cards are off the screen");
await picture(gil, "cards-deal");
await gil.tap(".table-moves [aria-expanded]");
await picture(gil, "cards-more");
await gil.tap(".table-moves [aria-expanded]");
await gil.tap(".fan .playing >> nth=0");
await gil.tap(".fan .playing >> nth=1");
await picture(gil, "cards-chosen");
await gil.tap(".hand-moves .btn.primary");
await gus.waitForFunction(() => document.querySelectorAll(".played .playing").length === 3);
await gus.tap(".piles button >> nth=0");
await gus.waitForFunction(() => document.querySelectorAll(".fan .playing").length === 6);
await gus.tap(".fan .playing >> nth=0");
await gus.tap(".hand-moves .btn >> nth=1");
await bia.waitForSelector(".played .playing.down");
await bia.tap(".fan .playing >> nth=0");
await bia.tap(".hand-moves .btn >> nth=3");
await picture(bia, "cards-give");
await bia.tap(".give button >> nth=0");
await host.waitForFunction(() => document.querySelectorAll(".fan .playing").length === 6);
await picture(host, "cards-table");
await picture(gus, "cards-guest");
done("Card Table: played, drew, hid and gave cards from four phones");
await finish();

await start("cards", '.chip:has-text("' + (lang === "en" ? "President" : "Presidente") + '")');
await picture(gil, "cards-many");
await finish();

await start("telephone");
for (let turn = 0; turn < 4; turn++) {
  for (const [i, page] of phones.entries()) {
    await page.waitForSelector(turn % 2 ? ".paper.live" : ".input input");
    if (turn % 2) await scribble(page);
    else await page.fill(".input input", `Idea ${turn}${i}`);
    if (i === 1) await picture(page, `telephone-${turn}`);
    await page.tap(".foot .btn.primary:not([disabled])");
  }
}
await gil.waitForSelector(".card");
for (let i = 1; i < 4; i++) { await host.tap(".view > .foot .btn"); await picture(gus, `telephone-show-${i}`); }
await host.tap(".view > .foot .btn");
await picture(gus, "telephone-end");
done("Broken Telephone: four phrases went round four phones at once");
await finish();

await start("murder");
await host.tap(".view > .foot .btn");
for (const [i, page] of phones.entries()) { await page.waitForSelector(".note"); await picture(page, `murder-role-${i}`); await page.tap(".foot .btn.primary"); }
await gil.waitForSelector(".answers");
await picture(gil, "murder-talk");
await gil.tap(".pill");
await picture(gil, "murder-notes");
await gil.keyboard.press("Escape");
done("Murder Night: everyone got a part, and can look at it again");
await finish();

await start("cold");
await host.tap(".view > .foot .btn.primary");
const evidence = [];
for (const page of phones) { await page.waitForSelector(".view > .card"); evidence.push(await page.locator(".view > .card p").allTextContents()); await page.tap(".foot .btn.primary"); }
assert.equal(new Set(evidence.flat()).size, 6);
await gil.waitForSelector(".options.list");
await picture(gil, "cold-solve");
done("Cold Case: six clues, spread over four phones, none of them twice");
await finish();

await start("alibi");
await host.tap(".view > .foot .btn.primary");
await host.waitForSelector(".timer");
await host.tap(".view > .foot .btn.primary");
await gus.waitForSelector(".path");
assert.equal(await gil.locator(".path").count(), 0);
await picture(gil, "alibi-outside");
await picture(gus, "alibi-questions");
done("Two Alibis: the suspect outside can't see the questions");
// Three more pairs, until it's the host who waits outside.
const press = (page, where = ".view > .foot .btn") => page.tap(`${where} >> nth=0`);
await gus.tap(".view > .foot .btn");
for (let round = 1; round < 4; round++) {
  for (let i = 0; i < 5; i++) { await host.waitForSelector(".btn.good"); await press(host); }
  await host.waitForSelector(".tone-color");
  await press(host);
  await host.waitForSelector(".crown");
  await press(host);
  await host.waitForSelector(".timer");
  await press(host);
  if (round < 3) { const inside = round === 1 ? gil : gus; await inside.waitForSelector(".path"); await press(inside); }
}
await gus.waitForSelector(".path");
assert.equal(await host.locator(".path, .view .btn").count(), 0);
await picture(host, "alibi-host-outside");
await gus.tap(".view > .foot .btn");
await host.waitForSelector(".btn.good");
done("Two Alibis: with the host outside, a guest calls them back in");
await finish();

await start("interrogation");
await host.tap(".view > .foot .btn.primary");
for (const page of phones.slice(0, 4)) { await page.waitForSelector(".view > .path"); }
await picture(host, "interrogation-suspect");
await picture(gil, "interrogation-file");
for (const page of phones) await page.tap(".foot .btn.primary");
await gil.waitForSelector(".pill");
for (let i = 0; i < 3; i++) { await gil.tap(".foot .btn.primary"); await gil.waitForTimeout(350); }
await gil.waitForSelector(".view > .path li");
assert.equal(await host.locator(".view > .path").count(), 0, "the suspect only hears that something came in");
await picture(gil, "interrogation-evidence");
await picture(host, "interrogation-heard");
for (let i = 0; i < 4; i++) { await gil.tap(".foot .btn.primary"); await gil.waitForTimeout(350); }
await gil.waitForFunction(() => document.querySelectorAll(".view > .path li").length === 2);
await gil.tap(".pill");
await picture(gil, "interrogation-peek");
await gil.keyboard.press("Escape");
await gil.waitForTimeout(400);
await gil.tap(".foot .btn.quiet");
await gil.waitForSelector(".options.sides");
await gil.tap(".option >> nth=1");
await gil.tap(".pick .btn.primary");
await host.waitForSelector(".tone-color");
if (await host.locator(".foot .btn").count() > 1) { await picture(host, "interrogation-leak"); await host.tap(".foot .btn >> nth=0"); }
await gil.waitForSelector(".scores");
await picture(gil, "interrogation-end");
done("The Interrogation: new evidence after three and seven questions, for the detectives only");
await finish();

await start("mole");
for (const page of phones) { await page.waitForSelector(".flip"); await page.tap(".flip"); await page.tap(".foot .btn.primary:not([disabled])"); }
await gil.waitForSelector(".pick");
const leads = await Promise.all(guests.map((page) => page.locator(".option:not([disabled])").count()));
const leader = guests[leads.findIndex((count) => count > 0)] ?? host;
await leader.tap(".option >> nth=0");
await leader.tap(".option >> nth=1");
await leader.tap(".pick .btn.primary");
await host.waitForSelector(".btn.good");
await host.tap(".btn.good");
for (const page of phones.slice(0, 2)) { await page.waitForSelector(".options.sides"); await page.tap(".option >> nth=0"); await page.tap(".pick .btn.primary"); }
await bia.waitForSelector(".tone-color");
await picture(bia, "mole-report");
done("Who's the Mole?: only the crew acts, and everyone sees how it went");
await finish();

await start("cards");
await bia.context().close();
phones.pop();
await host.tap('[aria-label="Menu"]');
await host.tap("text=/Bia (is offline|se desconectou|se desconectó)/", { timeout: 25000 });
await host.waitForTimeout(600);
assert.ok((await host.locator(".fan .playing").count()) > 0);
const own = await host.locator(".fan .playing").evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")));
await picture(host, "empty-cards");
await host.tap(".banner.lost .btn");
const theirs = await host.locator(".fan .playing").evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")));
assert.ok(theirs.length && !theirs.some((card) => own.includes(card)));
await host.tap(".banner.lost .btn");
assert.deepEqual(await host.locator(".fan .playing").evaluateAll((all) => all.map((el) => el.getAttribute("aria-label"))), own);
done("a phone died: the host kept their own cards, and can play the other hand");
await finish();

// Gus goes home. Liar's Dice asks the host to play his turn; Last Card just skips him.
const leave = async (name) => {
  await go(host, "#/room");
  await host.tap(`.room-list [aria-label$=" ${name}"], .room-list [aria-label="Remove ${name}"]`);
  await go(host, "#/play");
  await host.waitForSelector(".play");
};
await start("dice");
await leave("Gus");
for (let i = 0; i < 12 && !(await host.$(".banner.lost")); i++) {
  const page = (await host.$(".bid .btn.primary:not([disabled])")) ? host : gil;
  await page.waitForSelector(".bid .btn.primary:not([disabled])");
  await page.tap(".bid .btn.primary");
}
await picture(host, "empty-dice");
assert.equal(await host.locator(".bid").count(), 0);
// Changing screens takes a picture of the old one. Keep a note of whose dice are in it.
const dice = (page) => page.evaluate(() => [...document.querySelectorAll(".view .dice:not(.big) .die")].map((die) => die.getAttribute("aria-label")).join(""));
await host.evaluate(() => {
  window.__seen = [];
  const note = () => __seen.push([...document.querySelectorAll(".view .dice:not(.big) .die")].map((die) => die.getAttribute("aria-label")).join(""));
  const real = document.startViewTransition?.bind(document);
  if (real) document.startViewTransition = (draw) => { note(); return real(async () => { note(); await draw(); note(); }); };
});
const secret = await host.evaluate(() => { const { game } = JSON.parse(localStorage.getItem("gamebox.room")); return game.state.dice.map((all) => all.join("")); });
const [ours, , gone] = secret;
const lobbyAndBack = async () => { await go(host, "#/room"); await host.waitForSelector(".room-badge"); await go(host, "#/play"); await host.waitForSelector(".banner.lost"); await host.waitForTimeout(600); };
const step = async () => { await host.tap(".banner.lost .btn"); await host.waitForSelector(".bid"); };
await step();
assert.equal(await dice(host), gone);
await host.tap(".banner.lost .btn");
assert.equal(await dice(host), ours);
await lobbyAndBack();
assert.equal(await dice(host), ours);
if (await host.evaluate(() => Boolean(document.startViewTransition))) assert.ok((await host.evaluate(() => __seen)).includes(ours), "no picture was taken, so this proves nothing");
if (ours !== gone) assert.ok(!(await host.evaluate(() => __seen)).includes(gone), "someone else's dice were in the picture of the old screen");
await step();
await lobbyAndBack();
assert.equal(await dice(host), ours, "coming back from the lobby starts at your own screen");
// The offer stays in sight on a long page, and stepping in starts at the top.
await host.evaluate(() => { document.querySelector(".view").style.paddingBottom = "1200px"; scrollTo(0, 700); });
await host.waitForTimeout(200);
const at = await host.locator(".banner.lost").boundingBox();
assert.ok(at.y >= 0 && at.y < 60, "the banner scrolled away");
await step();
assert.equal(await host.evaluate(() => scrollY), 0);
await picture(host, "empty-dice-playing");
await host.tap(".bid .btn.primary");
await host.waitForFunction(() => !document.querySelector(".banner"));
done("Liar's Dice: somebody left, and the host played their turn");
await finish();
const back = await gus.waitForSelector(".btn.quiet");
await back.tap();
await go(gus, `#/join/${code}`);
await gus.tap(".me-form .btn");
await gus.waitForSelector(".play .view", { timeout: 30000 }); // his seat was kept
await start("last");
await leave("Gus");
const turnOf = (page) => page.locator(".turn.mine").count();
const skipped = async () => /isn't playing|não está jogando|no está jugando/.test((await host.locator(".note").allTextContents()).join());
for (let i = 0; i < 20 && !(await skipped()); i++) {
  const page = (await turnOf(host)) ? host : gil;
  await page.locator(".view .foot .btn:not(.good):not(.bad)").first().tap();
  await page.waitForTimeout(400);
}
assert.ok(await skipped());
await picture(host, "empty-last");
assert.equal(await host.locator(".banner").count(), 0);
assert.equal((await turnOf(host)) + (await turnOf(gil)), 1, "it is always somebody's turn who is here");
done("Last Card: somebody left, and their turn is skipped");

assert.deepEqual(phones.flatMap((page) => page.errors), []);
await browser.close();
await site.close();
console.log(`no problems · screenshots in ${SHOTS}`);
