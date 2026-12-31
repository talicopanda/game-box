// The card, dice and shouting games on four phones: Not a Word, Last Card, Pass the Plate, Cat in the
// Bag, Liar's Dice, Two Faces, Trading Floor, Pig, Blind Auction, Stop!, Bingo, Minefield, No Echo and Charades. Plays each one, and checks that every phone shows its owner's cards and nobody else's.
// Uses server/, so nothing listens on the network (run npm install in server/ first).
//
//   npm run decks
//   npm run decks -- --games stop,bingo
//   npm run decks -- --lang pt --device "iPhone SE" --engine chromium
import assert from "node:assert/strict";
import { startServer } from "../../server/server.js";
import { args, go, launch, openRoom, shot, SHOTS } from "./lib.js";

const { lang, device, engine, games } = args({ lang: "en", device: "iPhone 13", engine: "webkit", games: "" });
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
    const spill = [...document.querySelectorAll(".tile, .grid > button, .field > *")].find((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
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

let s;
const play = {
  // Not a Word
  async quiet() {
    s = await start("quiet");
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
  },

  // Last Card
  async last() {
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
  },

  // Pass the Plate
  async plate() {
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
  },

  // Cat in the Bag
  async bag() {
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
  },

  // Liar's Dice
  async dice() {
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
  },

  // Two Faces
  async faces() {
    s = await start("faces");
    for (const [seat, page] of phones.entries()) { await page.waitForSelector(".tile"); assert.equal(await page.locator(".tile").count(), 2, `phone ${seat} shows its own two faces`); }
    await picture(phones[s.turn], "faces-turn");
    await picture(phones[(s.turn + 1) % 4], "faces-waiting");
    const actor = phones[s.turn];
    await actor.tap(".pick .option >> nth=2");
    s = await until((now) => now.phase === "react", "a face is claimed");
    const doubter = phones[(s.turn + 1) % 4];
    await picture(doubter, "faces-react");
    await doubter.tap(".btn.bad");
    s = await until((now) => now.phase === "lose", "somebody was wrong");
    await phones[s.loser].waitForSelector("button.tile");
    await picture(phones[s.loser], "faces-lose");
    await phones[s.loser].tap("button.tile >> nth=0");
    s = await until((now) => now.phase === "turn", "the next turn");
    // Whoever is next tries to take two, and is stopped.
    await phones[s.turn].tap(".pick .option >> nth=1");
    await until((now) => now.phase === "react", "asking for two");
    const guard = (s.turn + 1) % 4;
    await picture(phones[guard], "faces-stop");
    await phones[guard].tap(".btn.plain");
    await until((now) => now.phase === "block", "blocked");
    for (const [seat, page] of phones.entries()) if (seat !== guard) await page.tap(".btn.good");
    s = await until((now) => now.phase === "turn", "nobody argued");
    done("Two Faces: a claim, a doubt, a lost face and a block");
    await finish("faces");
  },

  // Trading Floor
  async market() {
    s = await start("market");
    for (const [seat, page] of phones.entries()) { await page.waitForSelector(".stock li"); assert.equal(await page.locator(".stock li").count(), s.hands[seat].filter(Boolean).length); }
    await picture(guests[0], "market-open");
    for (const page of phones) await page.tap(".stock li:first-child .stock-offer button >> nth=0");
    s = await until((now) => now.offers.every((offer) => offer?.n === 1), "everybody offers one");
    await picture(guests[1], "market-offers");
    await guests[1].tap("button.tile >> nth=0");
    s = await until((now) => now.got[2], "a swap");
    assert.equal(s.hands[2].reduce((a, b) => a + b), 9);
    await picture(guests[1], "market-swapped");
    done("Trading Floor: four offers at once and a blind swap");
    await finish("market");
  },

  // Pig
  async pig() {
    s = await start("pig");
    await picture(guests[0], "pig-hand");
    for (let i = 0; i < 2; i++) {
      const before = JSON.stringify(s.hands);
      for (const page of phones) await page.tap("button.tile >> nth=0");
      s = await until((now) => JSON.stringify(now.hands) !== before, "the cards move");
    }
    await guests[0].tap(".btn.primary");
    s = await until((now) => now.phase === "caught", "a false alarm");
    await picture(guests[1], "pig-caught");
    done("Pig: cards went round twice, then a false alarm");
    await finish("pig");
  },

  // Blind Auction
  async blind() {
    s = await start("blind");
    for (const page of phones) { await page.tap(".flip"); if (page === guests[0]) await picture(page, "blind-secret"); await page.tap(".btn.primary:not([disabled])"); }
    await until((now) => now.phase === "talk", "everybody looked");
    await picture(host, "blind-talk");
    await host.tap(".btn.primary");
    await until((now) => now.phase === "bid", "bidding");
    for (const [seat, page] of phones.entries()) { await page.waitForSelector(".pick .option"); await page.tap(`.pick .option >> nth=${[3, 3, 2, 0][seat]}`); if (seat === 1) await picture(page, "blind-bid"); await page.tap(".pick .btn.primary"); }
    s = await until((now) => now.phase === "reveal", "the box opens");
    assert.equal(s.winner, 2, "the two equal bids cancel out");
    await picture(guests[0], "blind-reveal");
    done("Blind Auction: a secret each, equal bids cancelled, and a box opened");
    await finish("blind");
  },

  // Stop!
  async stop() {
    s = await start("stop");
    const word = (n) => `${s.letter}${["ova", "ingo", "ana", "ester", "umbo"][n % 5]}`;
    for (const [seat, page] of phones.entries()) {
      const inputs = page.locator(".form input");
      for (let i = 0; i < 5; i++) if (seat === 1 || i < 3) await inputs.nth(i).fill(i === 1 ? "zzz" : word(i + (i ? seat : 0)));
      if (seat === 0) await picture(page, "stop-writing");
    }
    await guests[0].waitForSelector(".btn.bad");
    await picture(guests[0], "stop-ready");
    await guests[0].tap(".btn.bad");
    await until((now) => now.stopper === 1, "somebody says stop");
    // Still typing when it ends: what's on the screen counts.
    await guests[1].locator(".form input").nth(4).fill(word(4));
    await picture(guests[1], "stop-hurry");
    for (let i = 0; i < 130 && (await state()).phase === "write"; i++) await host.waitForTimeout(100);
    s = await until((now) => now.phase === "check", "time runs out");
    assert.equal(s.sheets[2][4], word(4), "the last word made it");
    await picture(host, "stop-check");
    await guests[2].tap(".option >> nth=0");
    await until((now) => now.struck[0].length === 1, "crossed out");
    await picture(host, "stop-struck");
    for (let i = 0; i < 5; i++) { await host.tap(".foot .btn.primary"); await until((now) => now.at > i || now.phase === "result", "the next category"); }
    await picture(guests[0], "stop-result");
    done("Stop!: four people typing, the last word saved, and an answer crossed out");
    await finish("stop");
  },

  // Bingo
  async bingo() {
    s = await start("bingo");
    for (let i = 0; i < 12; i++) {
      await host.locator(".btn.primary").evaluate((el) => el.click());
      s = await until((now) => now.out === i + 1, "the next ball");
      for (const [seat, page] of phones.entries()) {
        const at = s.cards[seat].indexOf(s.balls[i]);
        if (at < 0) continue;
        await page.tap(`.grid button >> nth=${at}`);
        await until((now) => now.marks[seat].includes(at), "marked");
      }
    }
    await picture(host, "bingo-host");
    await picture(guests[0], "bingo-card");
    done("Bingo: twelve balls, marked on four phones");
    await finish("bingo");
    await go(host, "#/g/bingo");
    await host.tap("fieldset:first-child button >> nth=1");
    await picture(host, "bingo-options");
    await host.tap(".start .btn.primary");
    await guests[0].waitForSelector(".grid.words");
    await guests[0].tap(".grid button >> nth=4");
    await guests[1].waitForSelector(".note");
    await picture(guests[0], "bingo-night");
    done("Bingo: tonight's version tells everybody what was spotted");
    await finish("bingo-night");
  },

  // Minefield
  async field() {
    s = await start("field");
    await picture(host, "field-teams");
    await host.tap(".btn.primary");
    s = await until((now) => now.phase === "clue", "the first clue");
    const [pink, blue] = s.teams;
    const marks = (page) => page.locator(".field i").count();
    for (const [seat, page] of phones.entries()) { await page.waitForSelector(".field"); assert.equal(await marks(page), [pink[0], blue[0]].includes(seat) ? 20 : 0, `phone ${seat} and the key`); }
    await picture(phones[pink[0]], "field-clue");
    await phones[pink[0]].tap("button.tile >> nth=1");
    s = await until((now) => now.phase === "guess", "guessing");
    const guesser = phones[pink[1]];
    const open = async (kind) => {
      const at = s.key.findIndex((one, i) => one === kind && !s.open.includes(i));
      await guesser.tap(`.field > * >> nth=${at}`);
      await until((now) => now.aim === at, "pointing");
      if (kind === 0) await picture(guesser, "field-aim");
      await guesser.tap(".btn.primary");
      s = await until((now) => now.open.includes(at), "opened");
    };
    await guesser.waitForSelector("button[aria-pressed]");
    assert.equal(await phones[blue[1]].locator(".field button").count(), 0, "the other team can't tap");
    await open(0);
    await picture(guesser, "field-guess");
    await picture(phones[blue[0]], "field-key");
    await open(1);
    await until((now) => now.phase === "over", "wrong word");
    await picture(guesser, "field-over");
    await guesser.tap(".btn.primary");
    s = await until((now) => now.phase === "clue", "the other team");
    await phones[blue[0]].tap("button.tile >> nth=0");
    s = await until((now) => now.phase === "guess", "blue guesses");
    const mine = s.key.indexOf(3);
    await phones[blue[1]].tap(`.field > * >> nth=${mine}`);
    await until((now) => now.aim === mine, "pointing at the mine");
    await phones[blue[1]].tap(".btn.primary");
    s = await until((now) => now.phase === "result", "boom");
    assert.deepEqual(s.points, [1, 0]);
    await picture(guests[0], "field-boom");
    done("Minefield: the key on two phones only, right and wrong words, and the mine");
    await finish("field");
  },

  // No Echo
  async echo() {
    s = await start("echo");
    const reader = phones[s.guesser];
    const writing = [0, 1, 2, 3].filter((seat) => seat !== s.guesser);
    const secret = s.item.word[lang];
    await picture(reader, "echo-guesser");
    for (const [i, seat] of writing.entries()) {
      await phones[seat].waitForSelector(".input input");
      assert.ok((await phones[seat].textContent(".play")).includes(secret));
      await phones[seat].fill(".input input", ["Qwerty", "qwerty", "Asteroid"][i]);
      if (!i) await picture(phones[seat], "echo-write");
      await phones[seat].tap(".foot .btn.primary");
    }
    s = await until((now) => now.phase === "check", "all the clues are in");
    assert.deepEqual(s.out, [0, 1], "the two equal clues cancel out");
    assert.ok(!(await reader.textContent(".play")).includes(secret), "the guesser can't see the word");
    const checker = phones[writing[2]];
    await checker.waitForSelector(".option");
    await picture(checker, "echo-check");
    await picture(phones[writing[0]], "echo-watch");
    await checker.tap(".foot .btn.primary");
    await until((now) => now.phase === "guess", "the clues are shown");
    await reader.waitForSelector(".wordlist li");
    assert.deepEqual(await reader.locator(".wordlist li").allTextContents(), ["Asteroid"]);
    await picture(reader, "echo-guess");
    await picture(phones[writing[0]], "echo-judge");
    await phones[writing[0]].tap(".btn.good");
    s = await until((now) => now.phase === "result", "right");
    assert.equal(s.won, 1);
    await picture(reader, "echo-result");
    done("No Echo: equal clues cancelled, and the guesser only saw the rest");
    await finish("echo");
  },

  // Charades
  async mime() {
    s = await start("mime");
    await host.tap(".btn.primary");
    s = await until((now) => now.phase === "up", "the first turn");
    const seat = s.teams[0][0];
    await phones[seat].waitForSelector(".options.list");
    await picture(phones[seat], "mime-level");
    await picture(phones[(seat + 1) % 4], "mime-next");
    await phones[seat].tap(".option >> nth=2");
    s = await until((now) => now.phase === "live", "the clock starts");
    await phones[seat].waitForSelector(".flip");
    await picture(phones[seat], "mime-closed");
    await phones[seat].tap(".flip");
    assert.equal(await phones[seat].textContent(".flip-front strong"), s.item.word[lang]);
    await picture(phones[seat], "mime-word");
    for (const [i, page] of phones.entries()) if (i !== seat) assert.ok(!(await page.textContent(".play")).includes(s.item.word[lang]), `phone ${i} can't see the word`);
    await picture(phones[(seat + 1) % 4], "mime-guess");
    await phones[seat].tap(".btn.good");
    s = await until((now) => now.points[0] === 3, "3 points");
    await phones[seat].waitForSelector(".flip:not(.open)");
    done("Charades: the word on one phone only, and a hard one is worth 3");
    await finish("mime");
  },
};
for (const [id, run] of Object.entries(play)) if (!games || games.split(",").includes(id)) await run();

assert.deepEqual(phones.flatMap((page) => page.errors), []);
await browser.close();
await site.close();
console.log(`no problems · screenshots in ${SHOTS}`);
