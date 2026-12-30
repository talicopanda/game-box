// The card and dice games on four phones: Not a Word, Last Card, Pass the Plate, Cat in the Bag
// and Liar's Dice. Plays each one, and checks that every phone shows its owner's cards and nobody else's.
// Uses server/, so nothing listens on the network (run npm install in server/ first).
//
//   npm run decks
//   npm run decks -- --lang pt --device "iPhone SE" --engine chromium
import assert from "node:assert/strict";
import { startServer } from "../../server/server.js";
import { args, go, launch, openRoom, shot, SHOTS } from "./lib.js";

const { lang, device, engine } = args({ lang: "en", device: "iPhone 13", engine: "webkit" });
const site = await startServer({ port: 0, host: "127.0.0.1" });
const browser = await launch(engine);
const { host, guests } = await openRoom(browser, `http://127.0.0.1:${site.port}/`, { guests: ["Gil", "Gus", "Bia"], lang: () => lang, device });
const phones = [host, ...guests];
const done = (what) => console.log(`✔ ${what}`);

async function picture(page, name) {
  await page.waitForTimeout(500);
  await shot(page, `decks-${lang}-${name}`);
  const problem = await page.evaluate(() => {
    if (document.documentElement.scrollWidth > innerWidth) return "is wider than the screen";
    const cut = [...document.querySelectorAll(".stage button, .tile, .die")].find((el) => { const box = el.getBoundingClientRect(); return box.right > innerWidth + 1 || box.left < -1; });
    if (cut) return `cuts off "${cut.textContent}"`;
    const spill = [...document.querySelectorAll(".tile")].find((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
    return spill && `has text spilling out of "${spill.textContent}"`;
  });
  assert.ok(!problem, `${name} ${problem}`);
}
// The host's phone holds the whole game.
const state = () => host.evaluate(() => {
  const find = (value) => (value && typeof value === "object" ? (Array.isArray(value.players) && value.phase ? value : Object.values(value).map(find).find(Boolean)) : null);
  return Object.values(localStorage).map((text) => { try { return find(JSON.parse(text)); } catch { return null; } }).find(Boolean);
});
// Waits for the game, then as long as a person would: a different button within 300 ms counts as a slip.
async function until(check, what) {
  for (let i = 0; i < 60; i++) { const s = await state(); if (s && check(s)) { await host.waitForTimeout(350); return s; } await host.waitForTimeout(100); }
  assert.fail(`never happened: ${what}`);
}
async function start(id) {
  await go(host, `#/g/${id}`);
  await host.waitForSelector(".start");
  await picture(host, `${id}-setup`);
  await host.tap(".start .btn.primary");
  for (const page of phones) await page.waitForSelector(".play");
  return until((s) => s.phase, "the game starts");
}
async function finish(name) {
  await host.tap(".play .topbar .icon-btn >> nth=0");
  await host.tap(`text=${{ en: "End this game", pt: "Encerrar o jogo", es: "Terminar el juego" }[lang]}`);
  await host.waitForTimeout(400);
  await picture(host, `${name}-over`);
  await host.evaluate(() => { location.hash = "#/"; });
}
const labels = (page, where) => page.locator(`${where} .tile`).evaluateAll((all) => all.map((el) => el.querySelector("b").textContent));

// Not a Word
let s = await start("quiet");
for (const [seat, page] of phones.entries()) {
  await page.waitForSelector(".tile");
  assert.deepEqual(await labels(page, ".tiles"), s.hands[seat].map(String), "each phone shows only its own numbers");
}
await picture(guests[0], "quiet-ready");
for (const page of phones) await page.tap(".foot .btn.primary, .btn.primary");
s = await until((now) => now.phase === "live", "everyone is ready");
const order = s.hands.map(([n], seat) => ({ n, seat })).sort((a, b) => a.n - b.n);
for (const [i, { seat }] of order.entries()) {
  await phones[seat].tap(`.btn.primary:has-text("${order[i].n}")`);
  if (i === 1) await picture(phones[order[3].seat], "quiet-live");
  if (i < 3) await until((now) => now.top === order[i].n, "the number lands");
}
await until((now) => now.phase === "done", "level 1 is finished");
await picture(guests[1], "quiet-done");
await host.tap(".btn.primary");
await until((now) => now.level === 2 && now.phase === "ready", "level 2");
for (const page of phones) { await page.waitForFunction(() => document.querySelectorAll(".tile").length === 2); await page.tap(".btn.primary"); }
s = await until((now) => now.phase === "live", "level 2 is live");
// The highest of the lowest cards goes first, over everybody else's: exactly one life goes.
const [last] = s.hands.map((hand, seat) => ({ n: hand[0], seat })).sort((a, b) => b.n - a.n);
await phones[last.seat].tap(`.btn.primary:has-text("${last.n}")`);
s = await until((now) => now.phase === "oops", "a life is lost");
assert.equal(s.lives, s.most - 1);
await picture(guests[0], "quiet-oops");
done("Not a Word: own numbers only, a level finished and a mistake");
await finish("quiet");

// Last Card
s = await start("last");
for (const [seat, page] of phones.entries()) { await page.waitForSelector(".tile"); assert.equal(await page.locator(".tiles:last-of-type .tile").count(), s.hands[seat].length); }
await picture(phones[s.turn], "last-turn");
await picture(phones[(s.turn + 1) % 4], "last-waiting");
let wild = false;
let caught = false;
for (let i = 0; i < 260; i++) {
  s = await state();
  if (s.phase === "result") break;
  const page = phones[s.turn];
  const before = JSON.stringify([s.turn, s.hands, s.drew, s.wild, s.discard.length, s.debt]);
  await page.waitForSelector(".turn.mine");
  if (s.wild) {
    if (!wild) await picture(page, "last-wild");
    wild = true;
    await page.tap("button.tile >> nth=0");
  } else {
    const card = page.locator("button.tile");
    if (s.risk != null && s.risk !== s.turn && !caught) { await picture(page, "last-catch"); caught = true; }
    if (await card.count()) await card.first().tap();
    else await page.locator(".foot .btn, .btn").last().tap();
  }
  await until((now) => JSON.stringify([now.turn, now.hands, now.drew, now.wild, now.discard.length, now.debt]) !== before, "the turn counts");
}
s = await until((now) => now.phase === "result", "somebody runs out of cards");
await picture(guests[2], "last-result");
done(`Last Card: a whole round${wild ? ", with a wild card" : ""}${caught ? " and someone to catch" : ""}`);
await finish("last");

// Pass the Plate
s = await start("plate");
for (let i = 0; i < 8; i++) {
  s = await state();
  for (const [seat, page] of phones.entries()) {
    await page.waitForFunction((n) => document.querySelectorAll("button.tile").length === n, s.hands[seat].length);
    if (seat === 1 && [0, 5].includes(i)) await picture(page, `plate-pick-${i}`);
    await page.tap("button.tile >> nth=0");
  }
  await until((now) => now.phase === "result" || now.hands[0].length < s.hands[0].length, "the plates move on");
}
await guests[0].waitForSelector(".answers");
await picture(guests[0], "plate-result");
done("Pass the Plate: a whole round of picking at the same time");
await finish("plate");

// Cat in the Bag
s = await start("bag");
const giver = phones[s.giver];
await giver.waitForSelector("button.tile");
await picture(giver, "bag-hand");
await giver.tap("button.tile >> nth=0");
await giver.waitForSelector(".pick .option");
await host.waitForTimeout(350);
await picture(giver, "bag-who");
await giver.tap(".pick .option >> nth=0");
await giver.waitForFunction(() => document.querySelectorAll("button.tile").length === 7);
await host.waitForTimeout(350);
await picture(giver, "bag-claim");
await giver.tap("button.tile >> nth=5");
s = await until((now) => now.phase === "answer", "the animal is named");
const taker = phones[s.to];
await taker.waitForSelector(".btn.good");
for (const page of phones) assert.equal(await page.locator(".tiles.l .tile b").textContent(), "?");
await picture(taker, "bag-answer");
await taker.tap(".btn.quiet");
await until((now) => now.phase === "give" && now.seen.length === 2, "the card is passed on");
await taker.waitForSelector(".pick .option");
assert.equal(await taker.locator(".pick .option").count(), 2);
await host.waitForTimeout(350);
await taker.tap(".pick .option >> nth=0");
await taker.waitForFunction(() => document.querySelectorAll("button.tile").length === 7);
await host.waitForTimeout(350);
await taker.tap("button.tile >> nth=1");
s = await until((now) => now.phase === "answer", "the animal is named again");
await phones[s.to].tap(".btn.bad");
await until((now) => now.phase === "reveal", "the card is turned over");
await picture(guests[1], "bag-reveal");
done("Cat in the Bag: passed, peeked, passed on and turned over");
await finish("bag");

// Liar's Dice
s = await start("dice");
for (const [seat, page] of phones.entries()) {
  await page.waitForSelector(".dice .die");
  assert.deepEqual(await page.locator(".dice .die").evaluateAll((all) => all.map((el) => Number(el.getAttribute("aria-label")))), s.dice[seat], "each phone shows only its own dice");
}
await picture(phones[s.turn], "dice-first");
for (let i = 0; i < 3; i++) {
  s = await state();
  const page = phones[s.turn];
  await page.waitForSelector(".bid .btn.primary:not([disabled])");
  if (i) await page.tap(".bid-count button >> nth=1");
  if (i === 2) await picture(page, "dice-bid");
  await page.tap(".bid .btn.primary");
  await until((now) => now.turn !== s.turn, "the bid counts");
}
s = await state();
await picture(phones[(s.turn + 1) % 4], "dice-waiting");
await phones[s.turn].tap(".btn.bad");
await until((now) => now.phase === "show", "the dice are shown");
await picture(guests[0], "dice-show");
done("Liar's Dice: own dice only, three bids and a call");
await finish("dice");

assert.deepEqual(phones.flatMap((page) => page.errors), []);
await browser.close();
await site.close();
console.log(`no problems · screenshots in ${SHOTS}`);
