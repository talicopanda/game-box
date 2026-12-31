import test from "node:test";
import assert from "node:assert/strict";
import { fit, GAMES, gameById } from "../app/games/index.js";
import { authorise, optionValues } from "../app/engine.js";
import { LANGS, mine, offers, seeded, table } from "./helpers.js";

const BLOCKS = new Set(["eyebrow", "title", "text", "note", "card", "secret", "buttons", "pick", "input", "dial", "order", "order-line", "people", "bars", "timer", "scores", "podium", "pair", "sides", "split", "teams", "hearts", "scale", "numbers", "answers", "chips", "crown", "embers", "starter", "fx", "matches", "path", "draw", "sketch", "wires", "glyphs", "switches", "big-button", "maze", "table", "hand", "rules", "tiles", "turn", "dice", "bid", "ring", "stock", "grid", "form", "field"]);

function assertCopy(value, where) {
  if (value == null || typeof value !== "object") return;
  if (Array.isArray(value)) return value.forEach((item, i) => assertCopy(item, `${where}[${i}]`));
  if (LANGS.some((lang) => lang in value)) {
    for (const lang of LANGS) {
      assert.ok(typeof value[lang] === "string" && value[lang].trim(), `${where} is missing ${lang}`);
      assert.doesNotMatch(value[lang], /undefined|null|NaN|\[object|\{\w+\}|TODO/, `${where} has a hole: ${value[lang]}`);
    }
    return;
  }
  Object.entries(value).forEach(([key, item]) => assertCopy(item, `${where}.${key}`));
}

function checkView(view, where) {
  assert.ok(view.blocks.length || view.waiting, `${where} is empty`);
  for (const block of view.blocks) {
    assert.ok(BLOCKS.has(block.t), `${where} uses unknown block ${block.t}`);
    assertCopy(block, `${where}/${block.t}`);
  }
}

// Bots that only know what their own screen offers. If they can always keep going, so can people.
async function play(game, n, seed, options, steps = 700) {
  const t = await table(game, n, { seed, options });
  const phases = new Set();
  for (let i = 0; i < steps && !t.state.over; i++) {
    phases.add(t.state.phase);
    const where = `${game.id} n=${n} seed=${seed} ${t.state.phase}`;
    const pending = t.pending();
    [...t.state.players.keys(), null].forEach((seat) => checkView(t.view(seat), `${where} seat=${seat}`));
    // With a phone each, anybody may have something to do at any moment.
    const free = game.phones === true ? [...t.state.players.keys()].filter((one) => mine(t.view(one), one).blocks.length) : [null];
    const crowd = pending.length ? pending : free;
    const seat = crowd[Math.floor(t.rng() * crowd.length)];
    const moves = offers(game.phones === true && !pending.length ? mine(t.view(seat), seat) : t.view(seat), t.rng);
    assert.ok(moves.length, `${where}: seat ${seat} is stuck`);
    const [type, value] = moves[Math.floor(t.rng() * moves.length)];
    assert.ok(t.act(seat, type, value), `${where}: ${type} ${JSON.stringify(value)} was refused`);
    JSON.parse(JSON.stringify(t.state));
  }
  checkView(t.view(null), `${game.id} end`);
  return { t, phases };
}

for (const game of GAMES) {
  test(`${game.id}: bots can play at every table size without getting stuck`, async () => {
    for (let n = game.min; n <= game.max; n++) await play(game, n, n * 7 + 1);
  });

  test(`${game.id}: every option value works`, async () => {
    for (const option of game.options ?? []) {
      const n = Math.min(game.max, 9);
      const values = option.type === "toggle" ? [true, false] : optionValues(option, n).map((entry) => entry.value);
      for (const value of values) await play(game, n, 5, { [option.id]: value }, 250);
    }
  });

  test(`${game.id}: catalogue entry is complete`, () => {
    for (const field of ["name", "tagline", "how", "options"]) assertCopy(game[field], `${game.id}.${field}`);
    for (const lang of LANGS) assert.ok(game.tagline[lang].length >= 60 && game.tagline[lang].length <= 120, `${game.id}: the ${lang} description should say how it plays, in 60 to 120 characters`);
    assert.equal(game.how.length, 3);
    assert.ok(game.min >= 2 && game.max >= game.min && game.vibes.length);
    assert.ok(game.best[0] >= game.min && game.best[1] <= game.max && game.best[0] <= game.best[1]);
  });

  test(`${game.id}: the host can end it at any time`, async () => {
    const t = await table(game, game.min);
    assert.ok(!t.act(0, "finish"), "guests can't end the game");
    assert.ok(t.act(null, "finish"));
    checkView(t.view(null), `${game.id} finish`);
  });
}

// What everyone else's screens would contain, as one string.
const screens = (t, seats) => seats.map((seat) => JSON.stringify(t.view(seat)) + JSON.stringify(t.secret(seat))).join("\n");
const all = (t) => t.state.players.map((_, i) => i);

test("impostor: the word never reaches the impostor's phone or the shared screen before the result", async () => {
  for (let seed = 1; seed < 30; seed++) {
    const t = await table(gameById("impostor"), 5, { seed });
    const [imp] = t.state.imps;
    const word = JSON.stringify(t.state.item.word);
    const safe = () => assert.ok(!screens(t, [imp, null]).includes(word), `leaked in ${t.state.phase}`);
    safe();
    all(t).forEach((seat) => t.act(seat, "seen"));
    assert.equal(t.state.phase, "clues");
    safe();
    t.act(null, "point");
    safe();
    t.act(null, "accuse", imp);
    assert.equal(t.state.phase, "steal");
    safe();
    t.act(null, "steal", false);
    assert.ok(screens(t, [null]).includes(word));
  }
});

test("impostor undercover: the odd one out is never told", async () => {
  const t = await table(gameById("impostor"), 5, { options: { mode: "undercover" } });
  const [imp] = t.state.imps;
  const other = all(t).find((seat) => seat !== imp);
  const shape = (seat) => { const [card] = t.view(seat).blocks; return JSON.stringify({ ...card, text: null }); };
  assert.equal(shape(imp), shape(other));
  assert.deepEqual(t.view(imp).blocks[0].text, t.state.item.near);
});

test("loop: the outsider never receives the word before guessing", async () => {
  const t = await table(gameById("loop"), 4, { seed: 3 });
  const word = JSON.stringify(t.state.item.word);
  assert.ok(!screens(t, [t.state.outsider, null]).includes(word));
  all(t).forEach((seat) => t.act(seat, "seen"));
  while (t.state.phase === "ask") {
    assert.ok(!screens(t, [t.state.outsider, null]).includes(word));
    t.act(null, "asked");
  }
});

test("question: nobody is told they had the odd question until the result", async () => {
  const t = await table(gameById("question"), 4, { seed: 2 });
  const { odd } = t.state;
  const fake = JSON.stringify(t.state.item.fake);
  assert.ok(screens(t, [odd]).includes(fake));
  assert.ok(!screens(t, all(t).filter((s) => s !== odd).concat(null)).includes(fake));
});

test("werewolf: roles stay on their own phones", async () => {
  const t = await table(gameById("werewolf"), 8, { seed: 4 });
  all(t).forEach((seat) => t.act(seat, "seen"));
  assert.equal(t.state.phase, "night");
  const wolves = all(t).filter((s) => t.state.roles[s] === "wolf");
  for (const seat of all(t).filter((s) => !wolves.includes(s)).concat(null)) {
    assert.doesNotMatch(JSON.stringify(t.view(seat)), /pack|alcateia/i);
  }
  const innocent = all(t).find((s) => t.state.roles[s] === "villager");
  const seer = t.state.roles.indexOf("seer");
  const doctor = t.state.roles.indexOf("doctor");
  for (const seat of all(t)) {
    t.act(seat, "pick", wolves.includes(seat) ? innocent : seat === seer ? wolves[0] : seat === doctor ? innocent : wolves[0]);
    if (seat === seer) assert.match(JSON.stringify(t.view(seat)), /is a werewolf/);
    t.act(seat, "sleep");
  }
  assert.equal(t.state.phase, "dawn");
  assert.equal(t.state.killed, null, "the doctor saved the victim");
  assert.ok(t.state.alive.every(Boolean));
});

test("werewolf: every game reaches a winner", async () => {
  const wins = { village: 0, wolves: 0, jester: 0 };
  for (let seed = 0; seed < 120; seed++) {
    const t = await table(gameById("werewolf"), 5 + (seed % 12), { seed, options: { jester: seed % 2 === 0, hunter: true } });
    for (let i = 0; i < 3000 && t.state.phase !== "end"; i++) {
      const [seat = null] = t.pending();
      const moves = offers(t.view(seat), t.rng);
      t.act(seat, ...moves[Math.floor(t.rng() * moves.length)]);
    }
    assert.equal(t.state.phase, "end", `seed ${seed} never ended`);
    wins[t.state.winner] += 1;
  }
  assert.ok(wins.village > 5 && wins.wolves > 5, JSON.stringify(wins));
});

test("thread: numbers stay private and out-of-order cards cost lives", async () => {
  const t = await table(gameById("thread"), 5, { seed: 9 });
  t.act(null, "deal");
  all(t).forEach((seat) => t.act(seat, "seen"));
  const cards = t.state.cards;
  assert.doesNotMatch(JSON.stringify(t.view(null)), /"n":\d/);
  const sorted = [...cards].sort((a, b) => a.n - b.n).map((c) => c.id);
  assert.ok(t.act(2, "order", sorted), "anyone may reorder");
  assert.ok(!t.act(2, "lock"), "only the host locks it");
  assert.ok(!t.act(null, "order", sorted.slice(1)), "an order must contain every card");
  t.act(null, "order", [...sorted.slice(1), sorted[0]]);
  t.act(null, "lock");
  t.act(null, "flipall");
  assert.equal(t.state.lives, 2);
  assert.deepEqual(t.state.slips, [sorted[0]]);
});

test("thread: one card in the wrong place is one mistake", async () => {
  const { misplaced } = await import("../app/games/thread.js");
  assert.equal(misplaced([1, 2, 3]), 0);
  assert.equal(misplaced([90, 10, 20, 30, 40]), 1);
  assert.equal(misplaced([62, 25, 53, 52, 74]), 2);
  assert.equal(misplaced([5, 4, 3, 2, 1]), 4);
});

test("dial: only the clue-giver knows the target, and closeness scores", async () => {
  const { pointsFor } = await import("../app/games/dial.js");
  assert.deepEqual([50, 54, 59, 64, 65].map((g) => pointsFor(50, g)), [4, 4, 3, 2, 0]);
  const t = await table(gameById("dial"), 4, { seed: 2 });
  const { psychic } = t.state;
  const guesser = (psychic + 1) % 4;
  assert.doesNotMatch(screens(t, [guesser, null]), /"target"/);
  t.act(psychic, "clue", "lukewarm");
  assert.doesNotMatch(screens(t, [guesser, null]), /"target"/);
  assert.ok(!t.act(psychic, "turn", 70), "the clue-giver can't touch the dial");
  assert.ok(t.act(guesser, "turn", 70));
  assert.ok(t.act(guesser, "lock"));
  assert.match(JSON.stringify(t.view(null)), /"target"/);
});

test("mind: debaters score for the people they convert", async () => {
  const t = await table(gameById("mind"), 5, { seed: 6 });
  const [pro, con] = t.state.duel;
  const crowd = all(t).filter((s) => s !== pro && s !== con);
  t.act(null, "open");
  crowd.forEach((s) => t.act(s, "vote", "no"));
  ["speak", "spoken", "speak", "spoken"].forEach((type) => assert.ok(t.act(null, type), type));
  crowd.forEach((s, i) => t.act(s, "vote", i < 2 ? "yes" : "no"));
  assert.equal(t.state.scores[pro], 3, "two converts plus the majority");
  assert.equal(t.state.scores[con], 0);
});

test("court: a split bench debates and can vote again once", async () => {
  const t = await table(gameById("court"), 2);
  t.act(null, "vote");
  t.act(0, "verdict", "guilty");
  assert.doesNotMatch(screens(t, [1, null]), /"verdict":|votes/, "votes stay hidden");
  assert.equal(t.state.phase, "vote");
  t.act(1, "verdict", "not_guilty");
  assert.match(JSON.stringify(t.view(null)), /divided/);
  t.act(null, "debate");
  while (t.state.phase === "debate") t.act(null, "more");
  t.act(null, "revote");
  t.act(0, "verdict", "guilty");
  t.act(1, "verdict", "guilty");
  assert.match(JSON.stringify(t.view(null)), /P1 had a change of heart/);
});

test("bet: a prediction never shows the hot seat's answer", async () => {
  const t = await table(gameById("bet"), 3);
  t.act(null, "begin");
  assert.deepEqual(t.pending()[0], t.state.subject, "the hot seat goes first");
  t.act(t.state.subject, "answer", "purple giraffes");
  assert.doesNotMatch(screens(t, [1, 2, null]), /purple giraffes/);
});

test("fishbowl: the same slips come back for all three laps", async () => {
  const t = await table(gameById("fishbowl"), 4, { options: { each: 2 } });
  all(t).forEach((seat) => t.act(seat, "slips", [`a${seat}`, `b${seat}`]));
  assert.equal(t.state.words.length, 8);
  t.act(null, "ready");
  for (let lap = 0; lap < 3; lap++) {
    t.act(null, "lap");
    const [seat] = t.pending();
    t.act(seat, "start");
    assert.doesNotMatch(JSON.stringify(t.view((seat + 1) % 4)), new RegExp(`"${t.state.words[t.state.bowl[0]]}"`), "guessers can't see the slip");
    for (let i = 0; i < 8; i++) assert.ok(t.act(seat, "got"));
    t.act(null, "next");
  }
  assert.ok(t.state.over);
  assert.equal(t.state.points.reduce((a, b) => a + b), 24);
});

test("missions: nobody shares a mission, and only the owner's phone shows it", async () => {
  const t = await table(gameById("missions"), 10, { seed: 8 });
  const ids = Object.values(t.state.missions).map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length);
  all(t).forEach((seat) => t.act(seat, "seen"));
  const mine = JSON.stringify(t.state.missions[3].prompt);
  assert.ok(!screens(t, all(t).filter((s) => s !== 3).concat(null)).includes(mine));
  assert.ok(!t.act(2, "claim", 3), "you can't claim for someone else");
  assert.ok(t.act(3, "claim", 3));
});

test("likely: a tie crowns everyone involved", async () => {
  const t = await table(gameById("likely"), 4, { options: { mode: "secret" } });
  [1, 0, 1, 0].forEach((target, seat) => t.act(seat, "vote", target));
  assert.deepEqual(t.state.crowned, [0, 1]);
});

test("suspects: a tied ballot goes back to the table between the tied players only", async () => {
  const t = await table(gameById("impostor"), 4);
  all(t).forEach((seat) => t.act(seat, "seen"));
  t.act(null, "ballot");
  [1, 0, 1, 0].forEach((target, seat) => t.act(seat, "vote", target));
  assert.equal(t.state.phase, "accuse");
  assert.ok(!t.act(null, "accuse", 3));
  assert.ok(t.act(null, "accuse", 1));
});

test("engine: stale, forged and out-of-turn actions are ignored", async () => {
  const t = await table(gameById("likely"), 3, { options: { mode: "secret" } });
  const { key } = t.view(0);
  assert.ok(!t.act(0, "vote", 99), "unknown target");
  assert.ok(!t.act(0, "next"), "an action this screen doesn't offer");
  assert.ok(!t.act(0, "vote", 1, { key: "old" }), "stale screen");
  assert.ok(t.act(0, "vote", 1, { key }));
  assert.ok(!t.act(0, "vote", 2), "already voted");
  const before = structuredClone(t.state);
  t.act(1, "vote", 2);
  assert.equal(before.votes[1], undefined);
  assert.ok(!t.act(1, "__proto__", 2));
});

test("decks draw unseen cards first", async () => {
  const { createDeck } = await import("../app/engine.js");
  const items = Array.from({ length: 10 }, (_, i) => ({ id: `x${i}`, category: i < 5 ? "a" : "b" }));
  const deck = createDeck(items, { categories: ["a"], seen: ["x0", "x1"], rng: seeded(1) });
  assert.equal(deck.length, 5);
  assert.deepEqual(new Set(deck.slice(3).map((c) => c.id)), new Set(["x0", "x1"]));
});

test("small tables are covered: plenty of games at their best with 2, 3 and 4 people", () => {
  for (const count of [2, 3, 4]) {
    const great = GAMES.filter((game) => fit(game, count) === 2);
    assert.ok(great.length >= 7, `${count} people only have ${great.length}`);
  }
});

test("meld: nobody sees a word early, and near-identical spellings match", async () => {
  const t = await table(gameById("meld"), 2);
  t.act(0, "word", "Praia");
  assert.doesNotMatch(screens(t, [1, null]), /Praia/);
  t.act(1, "word", "Noite");
  assert.equal(t.state.phase, "reveal");
  t.act(null, "again");
  t.act(0, "word", "Férias");
  t.act(1, "word", "feria");
  assert.equal(t.state.phase, "match");
});

test("peas: guesses are scored against the other person's own answers", async () => {
  const { hits, ROUND } = await import("../app/games/peas.js");
  const t = await table(gameById("peas"), 2);
  for (let i = 0; i < ROUND; i++) t.act(0, "tap", 0);
  for (let i = 0; i < ROUND; i++) t.act(0, "tap", 1);
  assert.deepEqual(t.pending(), [1]);
  assert.doesNotMatch(JSON.stringify(t.view(1)), /picks|taps/);
  for (let i = 0; i < ROUND; i++) t.act(1, "tap", 1);
  for (let i = 0; i < ROUND; i++) t.act(1, "tap", i < 2 ? 0 : 1);
  assert.equal(hits(t.state, 0), 6);
  assert.equal(hits(t.state, 1), 2);
});

test("date: overlapping picks lock in, clashes go to the couple", async () => {
  const t = await table(gameById("date"), 2);
  const ids = t.state.menu.map((stage) => stage.map((item) => item.id));
  ids.forEach((stage) => t.act(0, "pick", [stage[0], stage[1]]));
  ids.forEach((stage, i) => t.act(1, "pick", i === 0 ? [stage[1], stage[2]] : [stage[2], stage[3]]));
  assert.equal(t.state.locked, ids[0][1]);
  t.act(null, "keep");
  assert.equal(t.state.locked, null);
  assert.ok(t.act(null, "settle", ids[1][3]));
  t.act(null, "flip");
  t.act(null, "flip");
  assert.equal(t.state.phase, "plan");
  assert.equal(t.state.plan.length, 4);
});

test("tall: only the storyteller knows whether it's true", async () => {
  const t = await table(gameById("tall"), 3);
  t.act(0, "ready");
  assert.match(screens(t, [0]), /Your orders/);
  assert.doesNotMatch(screens(t, [1, 2, null]), /Your orders|honest/);
  t.act(null, "vote");
  assert.deepEqual(t.pending(), [1, 2]);
  t.act(1, "judge", t.state.honest);
  t.act(2, "judge", !t.state.honest);
  assert.deepEqual(t.state.scores, [1, 1, 0]);
});

test("wheel: only exact pairs score", async () => {
  const t = await table(gameById("wheel"), 3);
  t.act(null, "close");
  [0, 0, 1].forEach((value, seat) => t.act(seat, "pick", value));
  assert.deepEqual(t.state.scores, [1, 1, 0]);
  t.act(null, "next");
  t.act(null, "close");
  [2, 2, 2].forEach((value, seat) => t.act(seat, "pick", value));
  assert.deepEqual(t.state.scores, [1, 1, 0], "three's a crowd");
});

test("duel: guessers never see the word, and it loses value with each miss", async () => {
  const t = await table(gameById("duel"), 4);
  t.act(null, "begin");
  const givers = t.pending();
  assert.equal(givers.length, 2);
  const others = all(t).filter((seat) => !givers.includes(seat));
  const word = JSON.stringify(t.state.item.word);
  givers.forEach((seat) => t.act(seat, "seen"));
  assert.ok(!screens(t, [...others, null]).includes(word));
  t.act(null, "miss");
  t.act(null, "got");
  assert.deepEqual(t.state.points, [0, 5]);
});

test("dead: only the storyteller can read the solution before the end", async () => {
  const t = await table(gameById("dead"), 4);
  const { teller } = t.state;
  const others = all(t).filter((seat) => seat !== teller);
  const secrets = [t.state.item.twist, t.state.item.solution].map((text) => JSON.stringify(text));
  const hidden = () => secrets.forEach((text) => assert.ok(!screens(t, [...others, null]).includes(text), `leaked in ${t.state.phase}`));
  hidden();
  t.act(teller, "ready");
  hidden();
  assert.ok(screens(t, [teller]).includes(secrets[1]), "the storyteller can check it again");
  assert.ok(!screens(t, [others[0]]).includes(JSON.stringify(t.state.item.clues[0])));
  assert.ok(!t.act(others[0], "clue"), "guessers can't take a clue");
  assert.ok(t.act(teller, "clue"));
  assert.ok(screens(t, [others[0]]).includes(JSON.stringify(t.state.item.clues[0])));
  t.act(teller, "clue");
  assert.ok(!t.act(teller, "clue"), "there are only two clues");
  t.act(teller, "solved", true);
  secrets.forEach((text) => assert.ok(screens(t, [null]).includes(text)));
});

test("auction: bids only go up, and a challenge is worth a point either way", async () => {
  const t = await table(gameById("auction"), 3);
  const first = t.state.turn;
  const second = (first + 1) % 3;
  assert.ok(!t.act(second, "bid", 4), "not their turn");
  assert.ok(!t.act(first, "challenge"), "nothing to challenge yet");
  assert.ok(t.act(first, "bid", 4));
  assert.ok(!t.act(second, "bid", 4), "must go higher");
  assert.ok(t.act(second, "challenge"));
  t.act(first, "start");
  assert.ok(!t.act(first, "count"), "you can't count your own answers");
  const { key } = t.view(second);
  for (let i = 0; i < 3; i++) assert.ok(t.act(second, "count", undefined, { key }), "quick taps all count");
  t.act(second, "uncount");
  t.act(second, "count");
  assert.equal(t.state.phase, "list");
  t.act(second, "count");
  assert.equal(t.state.phase, "result");
  assert.equal(t.state.scores[first], 1);
  t.act(null, "next");
  assert.equal(t.state.turn, second, "whoever lost starts");
  t.act(second, "bid", 8);
  t.act(null, "challenge");
  t.act(null, "start");
  t.act(null, "short");
  assert.equal(t.state.scores[(second + 1) % 3], 1);
});

test("fibs: the ballot never says who wrote what, or which one is true", async () => {
  const t = await table(gameById("fibs"), 4);
  t.act(0, "lie", "  a bag of spoons. ");
  assert.doesNotMatch(screens(t, [1, 2, 3, null]), /spoons/i);
  assert.ok(t.act(1, "lie", t.state.item.truth.pt.toUpperCase()));
  assert.deepEqual(t.pending(), [1, 2, 3], "the truth isn't accepted as a lie");
  assert.match(JSON.stringify(t.view(1)), /Too close/);
  assert.doesNotMatch(screens(t, [2, 3, null]), /Too close/);
  t.act(1, "lie", "Bag of spoons");
  t.act(2, "lie", "seventeen violins");
  t.act(3, "lie", "warm gravel");
  assert.equal(t.state.phase, "vote");
  const labels = t.state.ballot.map((entry) => entry.label);
  assert.equal(labels.filter((label) => /spoons/i.test(label)).length, 1, "matching lies are merged");
  assert.doesNotMatch(screens(t, [0, 1, 2, 3, null]), /"real"|"by":\[/);
  const spoons = labels.findIndex((label) => /spoons/i.test(label));
  const real = t.state.ballot.findIndex((entry) => entry.real);
  assert.ok(!t.act(0, "vote", spoons), "you can't vote for your own lie");
  t.act(0, "vote", real);
  t.act(1, "vote", real);
  t.act(2, "vote", spoons);
  t.act(3, "vote", spoons);
  assert.deepEqual(t.state.scores, [4, 4, 0, 0]);
});

test("fibs: every answer on the ballot is the same kind of text, in the host's language", async () => {
  for (const lang of LANGS) {
    for (const n of [2, 5]) {
      const t = await table(gameById("fibs"), n, { seed: n });
      for (let seat = 0; seat < n; seat++) t.act(seat, "lie", `warm gravel ${seat}`, { lang });
      for (let seat = 0; seat < n; seat++) {
        const { options } = t.view(seat).blocks.find((block) => block.t === "pick");
        for (const option of options) assert.deepEqual([Object.keys(option), typeof option.value, typeof option.label], [["value", "label"], "number", "string"]);
      }
      const { truth } = t.state.item;
      const real = t.state.ballot.findIndex((entry) => entry.real);
      assert.equal(t.state.ballot[real].label.toLowerCase(), truth[lang].replace(/[.!]+$/, "").toLowerCase());
      for (let seat = 0; seat < n; seat++) assert.ok(t.act(seat, "vote", real));
      assert.deepEqual(t.state.scores, Array(n).fill(2));
      assert.equal(t.view(null).blocks.find((block) => block.big).text.pt.toLowerCase(), truth.pt.replace(/[.!]+$/, "").toLowerCase(), "the reveal is still in everyone's language");
    }
  }
});

test("typed answers and orders of the wrong kind are refused, not a crash", () => {
  const view = (block) => ({ private: true, blocks: [{ do: "go", max: 10, ...block }] });
  const send = (block, value) => authorise(view(block), { type: "go", value }, { seat: 0 })?.value ?? null;
  const odd = [{ toString: null }, { toString: 1 }, {}, [[]], null, true];
  for (const value of odd) {
    assert.equal(send({ t: "input" }, value), null);
    assert.deepEqual(send({ t: "form", fields: ["a", "b"] }, [value, " hi "]), ["", "hi"]);
    assert.equal(send({ t: "order", items: [{ id: 1 }, { id: 2 }] }, [value, 2]), null);
  }
  assert.equal(send({ t: "input" }, " hi "), "hi");
  assert.equal(send({ t: "input", mode: "number" }, 42), "42");
  assert.deepEqual(send({ t: "order", items: [{ id: 1 }, { id: 2 }] }, [2, 1]), [2, 1]);
});

test("ballpark: closest wins, backers share, and both number styles are understood", async () => {
  const { parse } = await import("../app/games/ballpark.js");
  assert.deepEqual(["1.665", "1,665", "1665", "2,5", "2.5", "12"].map(parse), [1665, 1665, 1665, 2.5, 2.5, 12]);
  const t = await table(gameById("ballpark"), 3);
  const { answer } = t.state.item;
  const waiting = screens(t, [1, 2, null]);
  t.act(0, "guess", String(answer + 3));
  assert.deepEqual(screens(t, [1, 2, null]), waiting.replaceAll('"waiting":[0,1,2]', '"waiting":[1,2]'), "a guess changes nothing on other screens");
  t.act(1, "guess", String(answer + 50));
  t.act(2, "guess", String(answer + 90));
  assert.equal(t.state.phase, "back");
  t.act(0, "back", 0);
  t.act(1, "back", 0);
  t.act(2, "back", 2);
  assert.deepEqual(t.state.scores, [3, 1, 0]);
});

test("inside: the insider and the answerer know the word, and nobody else learns who", async () => {
  const t = await table(gameById("inside"), 5, { seed: 4 });
  const { host, insider } = t.state;
  const rest = all(t).filter((seat) => seat !== host && seat !== insider);
  const word = JSON.stringify(t.state.item.word);
  const safe = () => {
    assert.ok(!screens(t, [...rest, null]).includes(word), `word leaked in ${t.state.phase}`);
    assert.doesNotMatch(screens(t, [host, ...rest, null]), /You're the insider/);
  };
  safe();
  all(t).forEach((seat) => t.act(seat, "seen"));
  safe();
  assert.ok(all(t).every((seat) => t.secret(seat)), "having a card to look at gives nothing away");
  t.act(host, "start");
  safe();
  assert.ok(!t.act(rest[0], "found", true));
  t.act(host, "found", true);
  t.act(null, "point");
  assert.ok(!t.act(null, "accuse", host), "the answerer is no suspect");
  t.act(null, "accuse", insider);
  assert.equal(t.state.scores[insider], 0);
  assert.equal(t.state.scores[host], 1);
});

test("decks can be narrowed by difficulty, together with category", async () => {
  const { createDeck } = await import("../app/engine.js");
  for (const id of ["dead", "auction"]) {
    const t = await table(gameById(id), 2, { options: { levels: [3], categories: ["home", "true"] } });
    assert.ok(t.state.deck.length >= 3);
    assert.ok(t.state.deck.every((item) => item.level === 3 && ["home", "true"].includes(item.category)));
    assert.match(JSON.stringify(t.view(t.pending()[0] ?? null)), /Hard/);
  }
  const unrated = [{ id: "a" }, { id: "b" }];
  assert.equal(createDeck(unrated, { levels: [1] }).length, 2, "games without ratings ignore the filter");
});

const scribble = { p: [100, 100, 200, 200] };

test("artist: the fake never receives the word, never starts, and can only draw one line", async () => {
  for (let seed = 1; seed < 20; seed++) {
    const t = await table(gameById("artist"), 5, { seed });
    const { fake, order } = t.state;
    const word = JSON.stringify(t.state.item.word);
    const safe = () => assert.ok(!screens(t, [fake, null]).includes(word), `leaked in ${t.state.phase}`);
    assert.notEqual(order[0], fake);
    all(t).forEach((seat) => t.act(seat, "seen"));
    assert.ok(!t.act(order[0], "line", [scribble, scribble]), "one line means one line");
    assert.ok(!t.act(order[1], "line", [scribble]), "not their turn");
    while (t.state.phase === "draw") { safe(); assert.ok(t.act(order[t.state.lines.length % 5], "line", [{ ...scribble, c: 99 }])); }
    assert.equal(t.state.lines[0].c, t.state.players[order[0]].color, "the ink is the player's, whatever the phone says");
    t.act(null, "point");
    t.act(null, "accuse", fake);
    assert.equal(t.state.phase, "steal");
    safe();
    t.act(null, "steal", seed % 2 === 0);
    assert.equal(t.state.scores[fake], seed % 2 === 0 ? 2 : 0);
  }
});

test("engine: drawings that are broken or too big are refused", async () => {
  const t = await table(gameById("telephone"), 3, { options: { style: "one" } });
  t.act(0, "write", "a cat");
  for (const bad of [null, [], "x", [{ p: [1] }], [{ p: [1, 2, 3] }], [{ p: [-1, 5] }], [{ p: [1.5, 2] }], [{ p: ["1", 2] }], Array(81).fill(scribble), [{ p: Array(4000).fill(5) }]]) assert.ok(!t.act(1, "sketch", bad), JSON.stringify(bad)?.slice(0, 40));
  assert.ok(t.act(1, "sketch", [{ ...scribble, junk: "x".repeat(99) }]));
  assert.doesNotMatch(JSON.stringify(t.state), /xxx/);
});

test("artist: the longest possible game still fits in one relay message", async () => {
  const t = await table(gameById("artist"), 10, { options: { laps: 3 } });
  all(t).forEach((seat) => t.act(seat, "seen"));
  const longest = [{ p: Array(800).fill(1000) }];
  assert.ok(!t.act(null, "line", [{ p: Array(802).fill(1000) }]));
  while (t.state.phase === "draw") assert.ok(t.act(null, "line", longest));
  assert.ok(JSON.stringify(t.view(null)).length < 128 * 1024);
});

test("telephone: you only ever see the step just before yours", async () => {
  const t = await table(gameById("telephone"), 5, { options: { style: "all" } });
  for (let turn = 0; turn < 5; turn++) {
    for (const seat of all(t)) {
      const screen = JSON.stringify(t.view(seat));
      const seen = [...screen.matchAll(/phrase-(\d)-(\d)/g)].map(([, step]) => Number(step));
      assert.ok(seen.every((step) => step === turn - 1), `turn ${turn} saw ${seen}`);
      if (turn % 2) assert.ok(t.act(seat, "sketch", [scribble]));
      else assert.ok(t.act(seat, "write", `phrase-${turn}-${seat}`));
    }
  }
  assert.equal(t.state.phase, "show");
  t.state.books.forEach((book) => assert.equal(new Set(book.entries.map((entry) => entry.seat)).size, 5, "everyone touches every phrase once"));
});

test("same: herds score, ties don't, and the black sheep can't win", async () => {
  const play = async (words, options) => {
    const t = await table(gameById("same"), words.length, { options });
    words.forEach((word, seat) => t.act(seat, "word", word));
    return t;
  };
  const herd = await play(["The Moon", "moon", "Moon!", "sun"]);
  herd.act(null, "count");
  assert.deepEqual(herd.state.scores, [1, 1, 1, 0]);
  assert.equal(herd.state.sheep, 3);
  const tie = await play(["a cat", "cat", "dog", "dog"]);
  tie.act(null, "count");
  assert.deepEqual(tie.state.scores, [0, 0, 0, 0]);
  const merged = await play(["soda", "coke", "coke", "tea", "tea"]);
  const index = (label) => merged.state.groups.findIndex((group) => group.label === label);
  merged.act(null, "merge", [index("soda"), index("coke")]);
  merged.act(null, "count");
  assert.deepEqual(merged.state.scores, [1, 1, 1, 0, 0]);
  const odd = await play(["a1", "b2", "c3", "c3"], { mode: "different" });
  odd.act(null, "count");
  assert.deepEqual(odd.state.scores, [1, 1, 0, 0]);

  const sheep = await play(["x1", "x1", "x1", "y2"], { goal: 4 });
  sheep.state.scores = [3, 0, 0, 9];
  sheep.act(null, "count");
  sheep.act(null, "next");
  assert.ok(sheep.state.over);
  assert.equal(sheep.view(null).blocks.find((block) => block.t === "podium").items[0].seat, 0);
});

test("same: answers stay hidden until everyone has written one", async () => {
  const t = await table(gameById("same"), 3);
  t.act(0, "word", "purple giraffes");
  assert.doesNotMatch(screens(t, [1, 2, null]), /purple giraffes/);
});

test("murder: every character stays on their own phone, and the culprit is always at the table", async () => {
  for (const story of ["murder_001", "murder_002", "murder_003"]) {
    for (let n = 4; n <= 7; n++) {
      const t = await table(gameById("murder"), n, { seed: n, options: { story } });
      const who = t.state.cast.indexOf(t.state.story.culprit);
      assert.ok(who >= 0);
      const role = (seat) => t.state.story.cast[t.state.cast[seat]];
      t.act(null, "read");
      for (let act = 0; act < 3; act++) {
        const check = () => all(t).forEach((seat) => {
          const others = screens(t, all(t).filter((s) => s !== seat).concat(null));
          for (const text of [role(seat).secret, ...role(seat).acts]) assert.ok(!others.includes(JSON.stringify(text)), `${story} leaked ${seat} in ${t.state.phase}`);
          role(seat).acts.slice(act + 1).forEach((text) => assert.ok(!screens(t, [seat]).includes(JSON.stringify(text)), "no reading ahead"));
        });
        check();
        all(t).forEach((seat) => t.act(seat, "seen"));
        assert.equal(t.state.phase, "talk");
        check();
        t.state.story.evidence.slice(act + 1).flat().forEach((text) => assert.ok(!screens(t, [null]).includes(JSON.stringify(text))));
        t.act(null, "read");
      }
      assert.equal(t.state.phase, "accuse");
      all(t).forEach((seat) => t.act(seat, "accuse", seat === who ? (who + 1) % n : who));
      assert.ok(t.state.caught);
      assert.equal(t.state.scores[who], 0);
    }
  }
});

// What the person with the bomb should do next, worked out from the manual alone.
async function defuseStep(t) {
  const { route, wireAnswer } = await import("../app/games/defuse.js");
  const { defuser, manual, parts, open } = t.state;
  const part = parts[open];
  const act = (type, value) => assert.ok(t.act(defuser, type, value), `${part.kind} ${type} ${value}`);
  if (part.kind === "wires") act("cut", wireAnswer(manual.wires.rules, part.wires));
  if (part.kind === "signs") {
    const [row, ...more] = manual.signs.rows.filter((signs) => part.signs.every((sign) => signs.includes(sign)));
    assert.equal(more.length, 0, "only one row may fit");
    row.filter((sign) => part.signs.includes(sign)).forEach((sign) => act("sign", sign));
  }
  if (part.kind === "switches") {
    const { on } = manual.switches.patterns.find(({ lamp }) => lamp === part.lamp);
    on.forEach((up, i) => (part.batteries > 2 ? !up : up) && act("flip", i));
    act("set");
  }
  if (part.kind === "button") {
    const row = manual.button.rows.find(({ color }) => color === part.color);
    const digit = part.number % 2 ? row.odd : row.even;
    t.now = t.state.endsAt - (100 + digit) * 1000 + 300;
    act("push", "push");
  }
  if (part.kind === "maze") {
    const { open: walls } = manual.maze.maps.find(({ star }) => star === part.star);
    const path = route(walls, part.at, part.goal);
    path.slice(1).forEach((cell, i) => act("move", { 1: "right", "-1": "left", 5: "down", "-5": "up" }[cell - path[i]]));
  }
}

test("defuse: following the manual always works, for every bomb", async () => {
  for (let seed = 0; seed < 150; seed++) {
    const t = await table(gameById("defuse"), 2 + (seed % 3), { seed, options: { level: 3 } });
    t.act(1, "start");
    for (let i = 0; i < 5; i++) await defuseStep(t);
    assert.equal(t.state.phase, "end", `seed ${seed}`);
    assert.ok(t.state.safe);
    assert.equal(t.state.strikes, 0);
  }
});

test("defuse: the bomb and the manual never meet on one screen", async () => {
  for (let seed = 0; seed < 20; seed++) {
    const t = await table(gameById("defuse"), 3, { seed, options: { level: 3 } });
    t.act(0, "start");
    const kinds = (seat) => t.view(seat).blocks.filter((block) => ["wires", "glyphs", "switches", "big-button", "maze", "path"].includes(block.t));
    for (const { kind } of t.state.parts) {
      t.act(0, "open", kind);
      assert.ok(kinds(0).every((block) => block.do && !block.open), "no walls, no rules on the bomb");
      assert.doesNotMatch(JSON.stringify(t.view(0)), /"want"|"digit"|"order"|"open":\[/);
      [1, 2].forEach((seat) => { t.act(seat, "open", kind); assert.ok(kinds(seat).every((block) => !block.do)); });
    }
    assert.equal(kinds(null).length, 0, "nothing on the shared screen");
    const pages = [1, 2].map((seat) => t.view(seat).blocks.find((block) => block.t === "pick").options.map((option) => option.value));
    assert.equal(new Set(pages.flat()).size, 5, "between them, the experts have every page");
    assert.ok(!t.act(1, "cut", 0), "experts can't touch the bomb");
  }
});

test("defuse: three mistakes or no time ends it, and a phone can't end it early", async () => {
  const t = await table(gameById("defuse"), 2);
  t.act(0, "start");
  t.act(0, "open", "signs");
  const wrong = t.state.parts[t.state.open].order[1];
  t.act(1, "timeup");
  assert.equal(t.state.phase, "live", "the clock is still running");
  for (let i = 0; i < 3; i++) assert.ok(t.act(0, "sign", wrong));
  assert.equal(t.state.phase, "end");
  assert.ok(!t.state.safe);
  t.act(1, "next");
  assert.equal(t.state.defuser, 1, "roles swap");
  t.act(0, "start");
  t.now = t.state.endsAt;
  assert.ok(t.act(0, "timeup"));
  assert.equal(t.state.phase, "end");
});

test("cards: every game deals, no card is ever lost or doubled, and hands stay private", async () => {
  const { DEALS, makeDeck } = await import("../app/games/cards.js");
  assert.equal(makeDeck({}).length, 52);
  for (const [seed, kind] of Object.keys(DEALS).entries()) {
    const t = await table(gameById("cards"), 4, { seed: seed + 1, options: { kind, hands: true } });
    const count = () => {
      const { pile, discard, table: laid, hands } = t.state;
      const ids = [...pile, ...discard, ...laid.map((card) => card.id), ...hands.flat()];
      assert.equal(new Set(ids).size, ids.length, `${kind}: a card was doubled`);
      return ids.length;
    };
    const size = count();
    if (kind === "hearts") assert.deepEqual(t.state.hands.map((hand) => hand.length), [13, 13, 13, 13]);
    for (let i = 0; i < 300; i++) {
      const seat = i % 4;
      const moves = offers({ blocks: t.view(seat).blocks.filter((block) => block.t !== "buttons") }, t.rng);
      const [type, value] = moves[Math.floor(t.rng() * moves.length)];
      assert.ok(t.act(seat, type, value), `${kind}: ${type} ${JSON.stringify(value)}`);
      assert.equal(count(), size, kind);
      const hidden = [...t.state.pile, ...t.state.hands[seat], ...t.state.table.filter((card) => !card.up).map((card) => card.id)];
      const others = screens(t, all(t).filter((s) => s !== seat).concat(null));
      hidden.forEach((id) => assert.ok(!others.includes(`"${id}"`), `${kind}: ${id} was visible`));
    }
  }
});

test("cards: you can't play or give away a card you don't hold", async () => {
  const t = await table(gameById("cards"), 3, { options: { hands: true } });
  const [mine, theirs] = t.state.hands;
  assert.ok(!t.act(0, "hand", { move: "play", cards: [theirs[0]] }));
  assert.ok(!t.act(0, "hand", { move: "play", cards: [mine[0], mine[0]] }));
  assert.ok(!t.act(0, "hand", { move: "give", cards: [mine[0]], to: 0 }));
  assert.ok(!t.act(0, "hand", { move: "steal", cards: [mine[0]] }));
  assert.ok(t.act(0, "hand", { move: "give", cards: [mine[0]], to: 1 }));
  assert.ok(t.state.hands[1].includes(mine[0]));
  assert.ok(!t.act(0, "ask"), "only the host deals again");
});

const spoken = GAMES.filter((game) => game.aloud);

test("out loud: every game that asks people to type says so, unless writing is the game", () => {
  assert.deepEqual(spoken.map((game) => game.id).sort(), ["ballpark", "bet", "dial", "echo", "fibs", "half", "laugh", "meld", "question", "same", "stop"]);
  for (const game of spoken) assert.equal(game.options[0].id, "aloud", game.id);
});

test("out loud: nobody types, and switching at any moment never gets a game stuck", async () => {
  for (const game of spoken) for (let seed = 1; seed < 12; seed++) {
    const n = game.min + (seed % (game.max - game.min + 1));
    const t = await table(game, n, { seed, options: { aloud: seed % 2 === 0 } });
    let score = 0;
    for (let i = 0; i < 300 && !t.state.over; i++) {
      const where = `${game.id} n=${n} seed=${seed} ${t.state.phase}`;
      if (t.rng() < 0.08) {
        assert.ok(!t.act(0, "aloud"), "guests can't switch");
        const before = t.state.aloud;
        assert.ok(t.act(null, "aloud"));
        assert.equal(t.state.aloud, !before);
      }
      const [seat = null] = t.pending();
      const view = t.view(seat);
      checkView(view, where);
      if (t.state.aloud) assert.ok(!view.blocks.some((block) => block.t === "input"), `${where} still asks for typing`);
      const moves = offers(view, t.rng);
      assert.ok(t.act(seat, ...moves[Math.floor(t.rng() * moves.length)]), where);
      const total = (t.state.scores ?? []).reduce((a, b) => a + b, 0);
      assert.ok(total >= score, `${where}: switching lost points`);
      score = total;
    }
  }
});

test("out loud: the game scores what the table taps", async () => {
  const start = (id, n, options) => table(gameById(id), n, { options: { aloud: true, ...options } });
  const same = await start("same", 4);
  assert.deepEqual(same.pending(), []);
  assert.ok(!same.act(null, "herd", [0]), "a herd is at least two");
  assert.ok(!same.act(null, "herd", [0, 0]));
  assert.ok(same.act(null, "herd", [0, 1, 3]));
  assert.deepEqual(same.state.scores, [1, 1, 0, 1]);
  assert.equal(same.state.sheep, 2);

  const guess = await start("ballpark", 3);
  assert.ok(!screens(guess, [0, null]).replace(/\D/g, " ").split(/\s+/).includes(String(guess.state.item.answer)), "the answer waits for the tap");
  guess.act(null, "reveal");
  guess.act(null, "closest", [0, 2]);
  assert.deepEqual(guess.state.scores, [2, 0, 2]);

  const meld = await start("meld", 2);
  meld.act(null, "miss");
  meld.act(null, "miss");
  meld.act(null, "hit");
  assert.equal(meld.state.best, 3);
});

test("out loud: only the reader sees the truth in Fibs, and earns a point per person fooled", async () => {
  const t = await table(gameById("fibs"), 4, { options: { aloud: true } });
  const truth = JSON.stringify(t.state.item.truth).slice(1, -1).split('"')[3];
  assert.deepEqual(t.pending(), [0]);
  assert.ok(screens(t, [0]).toLowerCase().includes(truth.toLowerCase()));
  assert.ok(!screens(t, [1, 2, 3, null]).toLowerCase().includes(`"${truth.toLowerCase()}"`));
  t.act(0, "voted");
  assert.ok(!t.act(null, "found", [0]), "the reader can't find their own truth");
  t.act(null, "found", [2]);
  assert.deepEqual(t.state.scores, [2, 0, 2, 0]);
  t.act(null, "next");
  assert.deepEqual(t.pending(), [1], "someone else reads next");
});

test("out loud: in Wrong Question the odd one out still isn't told", async () => {
  const t = await table(gameById("question"), 4, { seed: 2, options: { aloud: true } });
  const { odd } = t.state;
  const [fake, real] = [t.state.item.fake, t.state.item.real].map((text) => JSON.stringify(text));
  const others = all(t).filter((seat) => seat !== odd);
  const shape = (seat) => { const view = structuredClone(t.view(seat).blocks); view[1].text = null; return JSON.stringify(view); };
  assert.equal(shape(odd), shape(others[0]));
  all(t).forEach((seat) => t.act(seat, "ready"));
  assert.equal(t.state.phase, "table");
  assert.ok(!screens(t, [odd, null]).includes(real));
  assert.ok(!screens(t, [...others, null]).includes(fake));
  t.act(null, "show");
  assert.ok(!screens(t, [...others, null]).includes(fake));
});

const has = (t, seats, text) => screens(t, seats).includes(JSON.stringify(text));

test("cold: every clue is dealt once, stays with its owner, and wrong accusations run out", async () => {
  const { cluesOf } = await import("../app/games/cold.js");
  for (let n = 2; n <= 6; n++) {
    const t = await table(gameById("cold"), n, { seed: n });
    for (let round = 0; round < 3; round++) {
      const hands = all(t).map((seat) => cluesOf(t.state, seat).map((clue) => clue.text));
      assert.equal(new Set(hands.flat()).size, 6);
      assert.ok(hands.every((hand) => hand.length), "nobody is left without evidence");
      t.act(null, "deal");
      const check = () => hands.forEach((hand, seat) => hand.forEach((text) => {
        assert.ok(!has(t, all(t).filter((other) => other !== seat).concat(null), text), `n=${n} leaked in ${t.state.phase}`);
      }));
      check();
      all(t).forEach((seat) => t.act(seat, "seen"));
      check();
      assert.ok(!has(t, [null, ...all(t)], t.state.item.solution));
      const wrong = t.state.item.suspects.map((_one, i) => i).filter((i) => i !== t.state.item.culprit);
      t.act(null, "accuse", wrong[0]);
      assert.equal(t.state.phase, "solve");
      assert.ok(!t.act(null, "accuse", wrong[0]), "already ruled out");
      t.act(null, "accuse", round ? t.state.item.culprit : wrong[1]);
      assert.equal(t.state.phase, "result");
      t.act(null, "next");
    }
    assert.equal(t.state.solved, 2);
  }
});

test("alibi: the suspect outside can't read the questions on their own phone", async () => {
  const t = await table(gameById("alibi"), 4);
  t.act(null, "plan");
  const { questions } = t.state.item;
  const hidden = (seats) => questions.forEach((question) => assert.ok(!has(t, seats, question)));
  hidden([0, 1, 2, 3, null]);
  t.act(null, "first");
  hidden([1]);
  assert.ok(has(t, [2], questions[0]));
  t.act(null, "second");
  [true, true, false, true, false].forEach((same) => t.act(null, "mark", same));
  assert.deepEqual(t.state.scores, [3, 3, 2, 2]);
});

test("interrogation: neither side sees the other's file, and every verdict scores right", async () => {
  const cases = { "true true": [0, 2], "true false": [2, 0], "false true": [0, 0], "false false": [1, 1] };
  const met = new Set();
  for (let seed = 1; seed < 30; seed++) for (const verdict of [true, false]) {
    const t = await table(gameById("interrogation"), 2, { seed });
    const { item, guilty } = t.state;
    t.act(null, "prep");
    const check = () => {
      [...item.file, ...item.traces.guilty, ...item.traces.innocent].forEach((fact) => assert.ok(!has(t, [0, null], fact), "the suspect saw the detectives' file"));
      if (!guilty) item.scene.forEach((fact) => assert.ok(!has(t, [0, null], fact), "an innocent suspect can't know this"));
      [item.guilty, item.innocent, ...item.truth].forEach((fact) => assert.ok(!has(t, [1, null], fact)));
    };
    check();
    assert.ok(!has(t, [0], guilty ? item.innocent : item.guilty), "only the version that happened");
    t.act(0, "seen");
    t.act(1, "seen");
    check();
    const [mine, wrong] = guilty ? [item.traces.guilty, item.traces.innocent] : [item.traces.innocent, item.traces.guilty];
    for (let i = 0; i <= 10; i++) {
      check();
      mine.forEach((fact, at) => assert.equal(has(t, [1], fact), i >= [3, 7][at], `evidence ${at} after ${i} questions`));
      wrong.forEach((fact) => assert.ok(!has(t, [1], fact), "evidence from the other version"));
      assert.equal(t.act(null, "asked"), i < 10, "ten and no more");
    }
    t.act(null, "judge");
    t.act(1, "verdict", verdict);
    if (t.state.phase === "leak") { assert.deepEqual(t.state.scores, [1, 1]); const caught = seed % 2 === 0; t.act(null, "leak", caught); assert.deepEqual(t.state.scores, caught ? [1, 2] : [2, 1]); }
    else assert.deepEqual(t.state.scores, cases[`${guilty} ${verdict}`]);
    assert.equal(has(t, [null], item.real), !guilty, "an innocent case still gets solved");
    met.add(`${guilty} ${verdict}`);
  }
  assert.equal(met.size, 4);
});

test("mole: crews always fit, nobody is exposed before the end, and only moles can sabotage", async () => {
  const { CREWS, molesFor, needed } = await import("../app/games/mole.js");
  const wins = { loyal: 0, moles: 0 };
  for (let n = 4; n <= 10; n++) {
    CREWS[n].forEach((crew) => assert.ok(crew <= n - molesFor(n) , `${n} people can't send an honest crew of ${crew}`));
    for (let seed = 1; seed < 12; seed++) {
      const t = await table(gameById("mole"), n, { seed });
      const moles = [...t.state.moles];
      const honest = all(t).filter((seat) => !moles.includes(seat));
      const safe = () => assert.doesNotMatch(screens(t, [...honest, null]), /"A mole"|Working with you|"ruin"|"moles"/, `n=${n} exposed in ${t.state.phase}`);
      safe();
      all(t).forEach((seat) => t.act(seat, "seen"));
      while (t.state.phase !== "end") {
        safe();
        if (t.state.phase === "crew") {
          const { leader } = t.state;
          assert.ok(!t.act((leader + 1) % n, "crew", all(t).slice(0, 2)), "only the leader picks");
          const size = CREWS[n][t.state.log.length];
          const pick = [...all(t)].sort(() => t.rng() - 0.5).slice(0, size);
          assert.ok(t.act(leader, "crew", pick));
        } else if (t.state.phase === "vote") {
          const { vetoes } = t.state;
          if (t.rng() < 0.4) assert.equal(t.act(null, "veto"), vetoes > 0);
          else t.act(null, "send");
        } else if (t.state.phase === "mission") {
          const need = needed(t.state);
          const { crew } = t.state;
          let bad = 0;
          for (const seat of crew) {
            if (!moles.includes(seat)) assert.ok(!t.act(seat, "move", "ruin"));
            const ruin = moles.includes(seat) && t.rng() < 0.7;
            bad += ruin;
            assert.ok(t.act(seat, "move", ruin ? "ruin" : "help"));
          }
          assert.equal(t.state.log.at(-1), bad < need);
        } else t.act(null, "next");
      }
      const loyal = t.state.log.filter(Boolean).length === 3;
      wins[loyal ? "loyal" : "moles"] += 1;
      assert.ok(all(t).every((seat) => t.state.scores[seat] === (moles.includes(seat) !== loyal ? 1 : 0)));
    }
  }
  assert.ok(wins.loyal > 3 && wins.moles > 3, JSON.stringify(wins));
});

test("agenda: goals stay private until each one is revealed", async () => {
  const t = await table(gameById("agenda"), 4);
  t.act(null, "deal");
  const goal = (seat) => t.state.agendas[seat].prompt;
  const hidden = (seat) => assert.ok(!has(t, all(t).filter((other) => other !== seat).concat(null), goal(seat)), `leaked in ${t.state.phase}`);
  const before = goal(1);
  t.act(1, "swap");
  assert.notDeepEqual(goal(1), before);
  assert.ok(!t.act(1, "swap"), "one swap each");
  all(t).forEach(hidden);
  all(t).forEach((seat) => t.act(seat, "seen"));
  all(t).forEach(hidden);
  t.act(null, "recap");
  t.act(null, "guess");
  all(t).forEach(hidden);
  t.act(null, "show");
  [1, 2, 3].forEach(hidden);
  t.act(null, "mark", 3);
  [[1, 1], [2, 0], [3, 3]].forEach(([, points]) => { t.act(null, "show"); t.act(null, "mark", points); });
  assert.deepEqual(t.state.scores, [3, 1, 0, 3]);
});

test("double: one topic leaves two suspects, two topics settle it", async () => {
  const { makeSpies } = await import("../app/games/double.js");
  const words = (n, w) => Array.from({ length: n }, (_, i) => `${w}${i}`);
  for (let seed = 1; seed < 40; seed++) {
    const spies = makeSpies(words(12, "spy"), words(30, "topic"), seeded(seed));
    assert.equal(spies.length, 6);
    const topics = spies.flatMap((spy) => spy.topics);
    assert.equal(new Set(topics).size, 9);
    new Set(topics).forEach((topic) => assert.equal(topics.filter((other) => other === topic).length, 2));
    spies.forEach((a, i) => spies.slice(i + 1).forEach((b) => assert.ok(a.topics.filter((topic) => b.topics.includes(topic)).length <= 1)));
  }
});

test("double: identities stay secret, and a mistake hands the win to the other spy", async () => {
  const start = async (seed) => {
    const t = await table(gameById("double"), 2, { seed });
    t.act(null, "deal");
    t.act(0, "seen");
    t.act(1, "seen");
    return t;
  };
  const t = await start(3);
  assert.notEqual(t.state.secret[0], t.state.secret[1]);
  const shared = JSON.stringify(t.view(null));
  assert.equal(shared, JSON.stringify(t.view(0)).replace('"seat":0', '"seat":null'), "the dinner screen gives nothing away");
  assert.doesNotMatch(JSON.stringify(t.secret(0)), new RegExp(`"en":"${t.state.spies[t.state.secret[1]].name.en}"`));
  assert.ok(t.act(1, "stop"));
  assert.equal(t.state.stopper, 1);
  assert.ok(!t.act(0, "claim", "caught"), "only whoever stopped it");
  t.act(1, "claim", "caught");
  t.act(1, "accuse", t.state.secret[0]);
  assert.deepEqual(t.state.scores, [0, 2]);
  const wrong = await start(4);
  wrong.act(null, "stop");
  wrong.act(null, "who", 0);
  wrong.act(0, "claim", "caught");
  wrong.act(0, "accuse", wrong.state.secret[0]);
  assert.deepEqual(wrong.state.scores, [0, 2]);
  const done = await start(5);
  done.act(0, "stop");
  done.act(0, "claim", "done");
  assert.ok(!done.act(0, "judge", true), "you can't judge your own mission");
  done.act(1, "judge", true);
  assert.deepEqual(done.state.scores, [2, 0]);
});

test("quiet: hands stay private, mistakes cost one life, and near-simultaneous plays both count", async () => {
  const start = async (n, seed) => {
    const t = await table(gameById("quiet"), n, { seed });
    all(t).forEach((seat) => t.act(seat, "ready"));
    return t;
  };
  const t = await start(3, 2);
  assert.equal(t.state.phase, "live");
  const hands = t.state.hands.map(([n]) => n);
  all(t).forEach((seat) => assert.ok(!screens(t, all(t).filter((one) => one !== seat).concat(null)).includes(`"value":${hands[seat]}`)));
  const order = all(t).sort((a, b) => hands[a] - hands[b]);
  assert.ok(!t.act(order[0], "play", hands[order[1]]), "only your own lowest");
  const { key } = t.view(order[1]);
  assert.ok(t.act(order[0], "play", hands[order[0]]));
  assert.ok(t.act(order[1], "play", hands[order[1]], { key }), "sent a moment before the first one arrived");
  t.act(order[2], "play", hands[order[2]]);
  assert.equal(t.state.phase, "done");
  t.act(0, "next");
  all(t).forEach((seat) => t.act(seat, "ready"));
  const { lives } = t.state;
  const last = all(t).sort((a, b) => t.state.hands[b][0] - t.state.hands[a][0])[0];
  const n = t.state.hands[last][0];
  t.act(last, "play", n);
  assert.equal(t.state.phase, "oops");
  assert.equal(t.state.lives, lives - 1);
  assert.ok(t.state.hands.flat().every((other) => other > n));
});

test("quiet: a peek needs everybody, and the climb can be finished", async () => {
  const t = await table(gameById("quiet"), 2, { seed: 5, options: { length: "full" } });
  t.act(0, "ready"); t.act(1, "ready");
  t.act(0, "peek");
  assert.equal(t.state.phase, "live");
  t.act(1, "peek");
  assert.equal(t.state.peeks, 0);
  t.act(1, "on");
  for (let i = 0; i < 500 && !t.state.over; i++) {
    if (t.state.phase === "done") t.act(0, "next");
    if (t.state.phase === "ready") all(t).forEach((seat) => t.act(seat, "ready"));
    if (t.state.phase !== "live") continue;
    const seat = all(t).filter((one) => t.state.hands[one].length).sort((a, b) => t.state.hands[a][0] - t.state.hands[b][0])[0];
    assert.ok(t.act(seat, "play", t.state.hands[seat][0]));
  }
  assert.ok(t.state.won);
});

test("regift: wrapped gifts never reach a screen, and everyone always has one", async () => {
  for (let seed = 1; seed < 15; seed++) {
    const t = await table(gameById("regift"), 3 + (seed % 6), { seed });
    t.act(null, "hide");
    for (let i = 0; i < 200 && !t.state.over; i++) {
      assert.ok(t.state.piles.every((pile) => pile.length), "nobody is left without a gift");
      if (t.state.phase === "offer") {
        t.state.piles.flat().forEach((gift) => assert.ok(!has(t, all(t).concat(null), gift.name), "a wrapped gift was named"));
        const other = all(t).find((seat) => seat !== t.state.to);
        assert.ok(!t.act(other, "take"), "only the person it's for");
      }
      const [type, value] = { new: ["wrap"], offer: [t.rng() < 0.7 ? "take" : "doubt"], check: ["blame", t.rng() < 0.5 ? t.state.to : t.state.giver] }[t.state.phase];
      assert.ok(t.act(null, type, value));
    }
    assert.ok(t.state.over);
    assert.equal(Math.max(...t.state.marks), 3);
  }
});

test("plate: every combination scores as the cards say", async () => {
  const { dessertPoints, FOOD, platePoints } = await import("../app/games/plate.js");
  const points = (...trays) => trays.map((_tray, i) => platePoints(trays.map((tray) => tray.map((kind, j) => `${kind}-${j}`)), i));
  assert.deepEqual(points(["sauce", "skewer3", "skewer1"], []), [10, 0]);
  assert.deepEqual(points(["skewer3", "sauce"], []), [3, 0], "sauce only helps the next one");
  assert.deepEqual(points(["dumpling", "dumpling", "dumpling"], ["taco", "taco", "taco"]), [9, 5]);
  assert.deepEqual(points(["pizza", "pizza", "pizza", "pizza"], ["pizza", "pizza"]), [10, 0]);
  assert.deepEqual(points(["lemonade2"], ["lemonade1", "lemonade1"], ["lemonade1"], []), [6, 6, 3, 0]);
  assert.deepEqual(points(["popcorn", "popcorn"], []), [8, 0]);
  assert.deepEqual(points(["popcorn", "popcorn"], ["popcorn"]), [2, 1]);
  assert.deepEqual([0, 1, 2].map((seat) => dessertPoints([3, 1, 2], seat)), [6, -3, 0]);
  assert.equal(dessertPoints([1, 1], 0), 0);
  const size = Object.values(FOOD).reduce((sum, { n }) => sum + n, 0);
  for (const [n, hand] of [[2, 10], [3, 9], [4, 8], [5, 7], [6, 6]]) assert.ok(n * hand * 3 <= size, `${n} people run out of snacks`);
});

test("plate: picks stay secret, can change until everyone is in, and hands really move", async () => {
  const t = await table(gameById("plate"), 4, { seed: 3 });
  const before = structuredClone(t.state.hands);
  t.act(0, "pick", before[0][0]);
  assert.ok(t.act(0, "pick", before[0][1]), "changed their mind");
  assert.ok(!t.act(1, "pick", before[0][2]), "not in your hand");
  before[0].forEach((id) => assert.ok(!screens(t, [1, 2, 3, null]).includes(`"${id}"`), "someone else's hand leaked"));
  [1, 2, 3].forEach((seat) => t.act(seat, "pick", before[seat][0]));
  assert.deepEqual(t.state.hands[1], before[0].filter((id) => id !== before[0][1]));
  assert.deepEqual(t.state.trays[0], [before[0][1]]);
  assert.ok(!t.act(0, "pick", before[0][2]), "a late tap on a card that moved on");
});

test("last: cards are never lost, hands stay private, and only legal cards go down", async () => {
  const { makeDeck, playable, read } = await import("../app/games/last.js");
  assert.equal(new Set(makeDeck()).size, 108);
  let rounds = 0;
  for (let seed = 1; seed < 25; seed++) {
    const t = await table(gameById("last"), 2 + (seed % 7), { seed, options: { stack: seed % 2 === 0 } });
    for (let i = 0; i < 400; i++) {
      const { pile, discard, hands, turn } = t.state;
      const cards = [...pile, ...discard, ...hands.flat()];
      assert.equal(new Set(cards).size, 108);
      assert.equal(cards.length, 108);
      if (t.state.phase === "result") { rounds += 1; assert.equal(hands[t.state.winner].length, 0); t.act(0, "next"); continue; }
      all(t).forEach((seat) => {
        const others = screens(t, all(t).filter((one) => one !== seat).concat(null));
        hands[seat].forEach((id) => assert.ok(!others.includes(`"${id}"`), "a hand leaked"));
        if (seat !== turn) assert.ok(!hands[seat].some((id) => t.act(seat, "play", id)), "out of turn");
      });
      const illegal = hands[turn].find((id) => !playable(t.state, id));
      if (illegal) assert.ok(!t.act(turn, "play", illegal));
      const moves = offers({ blocks: t.view(turn).blocks }, t.rng);
      // Mostly play when they can, like a person would.
      const [type, value] = (t.rng() < 0.9 && moves.find(([move]) => move === "play")) || moves[Math.floor(t.rng() * moves.length)];
      assert.ok(t.act(turn, type, value), `${type} ${value}`);
      if (t.state.wild && t.state.turn === turn) t.act(turn, "color", "blue");
    }
    assert.ok(read(t.state.discard.at(-1)).color);
  }
  assert.ok(rounds > 20, `only ${rounds} rounds finished`);
});

test("last: skips, reverses, piling up and getting caught", async () => {
  const set = async (n, patch) => { const t = await table(gameById("last"), n, {}); Object.assign(t.state, { color: "red", discard: ["red-5-0"], turn: 0, ...patch }); return t; };
  const filler = () => ["green-1-1", "green-2-2", "green-3-3"];
  let t = await set(3, { hands: [["red-skip-20", ...filler()], filler(), filler()] });
  t.act(0, "play", "red-skip-20");
  assert.equal(t.state.turn, 2);
  t = await set(3, { hands: [["red-turn-21", ...filler()], filler(), filler()] });
  t.act(0, "play", "red-turn-21");
  assert.equal(t.state.turn, 2);
  t = await set(2, { hands: [["red-turn-21", ...filler()], filler()] });
  t.act(0, "play", "red-turn-21");
  assert.equal(t.state.turn, 0, "with two people, a reverse is a skip");

  t = await set(3, { hands: [["red-two-22", ...filler()], ["blue-two-22", ...filler()], filler()] });
  t.act(0, "play", "red-two-22");
  t.act(1, "play", "blue-two-22");
  assert.equal(t.state.debt, 4);
  assert.ok(!t.act(2, "draw"));
  t.act(2, "take");
  assert.equal(t.state.hands[2].length, 7);
  assert.equal(t.state.turn, 0);

  t = await set(3, { hands: [["red-7-7", "blue-8-8"], filler(), filler()] });
  t.act(0, "play", "red-7-7");
  assert.equal(t.state.risk, 0);
  assert.ok(t.act(2, "catch", 0), "anybody can catch them");
  assert.equal(t.state.hands[0].length, 3);
  t = await set(3, { hands: [["red-7-7", "blue-8-8"], filler(), filler()] });
  t.act(0, "play", "red-7-7");
  assert.ok(t.act(0, "call"));
  assert.ok(!t.act(2, "catch", 0), "too late");
});

test("bag: only the people who peeked know the card, and four of a kind loses", async () => {
  let ended = 0;
  for (let seed = 1; seed < 25; seed++) {
    const t = await table(gameById("bag"), 2 + (seed % 6), { seed });
    for (let i = 0; i < 400 && !t.state.over; i++) {
      const { phase, giver, to, card, hands, seen } = t.state;
      if (phase === "give") {
        if (card == null) t.act(giver, "card", hands[giver][Math.floor(t.rng() * hands[giver].length)]);
        else {
          const real = JSON.stringify(t.view(giver).blocks.find((block) => block.label?.en === "What it really is").items[0].name);
          all(t).filter((seat) => !seen.includes(seat)).forEach((seat) => assert.ok(!JSON.stringify(t.view(seat).blocks).includes(real), "the card leaked"));
          if (to == null) { assert.ok(!t.act(giver, "to", giver)); t.act(giver, "to", all(t).find((seat) => !seen.includes(seat))); }
          else t.act(giver, "claim", Math.floor(t.rng() * 7));
        }
      } else if (phase === "answer") {
        assert.ok(!t.act(giver, "answer", true), "you can't answer yourself");
        if (t.rng() < 0.3 && t.act(to, "peek")) continue;
        const value = t.rng() < 0.5;
        const honest = Math.floor(card / 8) === t.state.claim;
        t.act(to, "answer", value);
        assert.equal(t.state.victim, honest === value ? giver : to);
      } else t.act(null, "next");
    }
    if (t.state.over) ended += 1;
  }
  assert.ok(ended > 20, `${ended} games ended`);
});

test("dice: only your own dice are on your screen, bids only go up, and the right person pays", async () => {
  const { bids, matching } = await import("../app/games/dice.js");
  for (let seed = 1; seed < 30; seed++) {
    const t = await table(gameById("dice"), 2 + (seed % 7), { seed, options: { wild: seed % 2 === 0 } });
    for (let i = 0; i < 1500 && !t.state.over; i++) {
      if (t.state.phase === "show") { t.act(null, "next"); continue; }
      const { turn, bid, left } = t.state;
      all(t).forEach((seat) => {
        const shown = t.view(seat).blocks.filter((block) => block.t === "dice" && !block.big).flatMap((block) => block.items.flatMap((row) => row.faces));
        assert.deepEqual(shown, t.state.dice[seat]);
      });
      if (bid) assert.ok(!t.act(turn, "bid", `${bid.n}x${bid.face}`));
      if (bid && (t.rng() < 0.4 || !bids(t.state).length)) {
        const holds = matching(t.state, bid.face) >= bid.n;
        t.act(turn, "liar");
        assert.equal(t.state.loser, holds ? turn : bid.seat);
        assert.equal(t.state.left[t.state.loser], left[t.state.loser] - 1);
      } else assert.ok(t.act(turn, "bid", bids(t.state)[Math.floor(t.rng() * Math.min(6, bids(t.state).length))]));
    }
    assert.ok(t.state.over);
    assert.equal(t.state.left.filter(Boolean).length, 1);
  }
});

test("a double tap can't land on whatever replaced the button", async () => {
  const { deliberate } = await import("../app/lib.js");
  assert.ok(deliberate({ type: "play", value: 1 }, 1000));
  assert.ok(!deliberate({ type: "play", value: 2 }, 1150));
  assert.ok(deliberate({ type: "play", value: 2 }, 1400));
  assert.ok(deliberate({ type: "count" }, 5000) && deliberate({ type: "count" }, 5050), "counting fast is fine");
});

test("faces: cards are never lost, faces stay private, and every game ends", async () => {
  const wins = [];
  for (let seed = 1; seed < 60; seed++) {
    const t = await table(gameById("faces"), 2 + (seed % 5), { seed });
    for (let i = 0; i < 4000 && t.state.phase !== "result"; i++) {
      const { hands, lost, deck, drawn = [], coins } = t.state;
      assert.equal(new Set([...hands.flat(), ...lost.flat(), ...deck, ...drawn]).size, 15);
      assert.ok(coins.every((n) => n >= 0), "nobody owes coins");
      all(t).forEach((seat) => {
        const others = screens(t, all(t).filter((one) => one !== seat).concat(null));
        [...hands[seat], ...(t.state.turn === seat ? drawn : [])].forEach((card) => assert.ok(!others.includes(`"${card}"`), "a hidden face leaked"));
      });
      const free = all(t).filter((one) => mine(t.view(one), one).blocks.length);
      const seat = free[Math.floor(t.rng() * free.length)];
      const moves = offers(mine(t.view(seat), seat), t.rng);
      assert.ok(t.act(seat, ...moves[Math.floor(t.rng() * moves.length)]));
    }
    assert.equal(t.state.phase, "result", `seed ${seed} never ended`);
    wins.push(t.state.winner);
  }
  assert.ok(new Set(wins).size > 3);
});

test("faces: lies, true claims, blocks and refunds", async () => {
  const set = async (hands, patch = {}) => { const t = await table(gameById("faces"), hands.length, {}); Object.assign(t.state, { hands, turn: 0, coins: hands.map(() => 3), deck: ["lion-2", "lion-1", "fox-2"], ...patch }); return t; };
  const plain = ["turtle-0", "turtle-1"];
  let t = await set([["fox-0", "fox-1"], plain, ["turtle-2", "snake-2"]]);
  t.act(0, "move", "three");
  t.act(1, "lie");
  assert.equal(t.state.loser, 0, "no lion there");
  assert.ok(!t.act(1, "drop", "turtle-0"), "only the loser chooses");
  t.act(0, "drop", "fox-0");
  assert.deepEqual([t.state.coins[0], t.state.turn], [3, 1], "no coins for a caught lie");

  t = await set([["lion-0", "fox-1"], plain, ["turtle-2", "snake-2"]]);
  t.act(0, "move", "three");
  t.act(1, "pass");
  t.act(2, "lie");
  t.act(2, "drop", "turtle-2");
  assert.equal(t.state.coins[0], 6);
  assert.equal(t.state.hands[0].length, 2, "a proven face is swapped for a new one");

  t = await set([["fox-0", "fox-1"], plain, ["turtle-2", "snake-2"]]);
  t.act(0, "move", "bite");
  t.act(0, "target", 1);
  assert.equal(t.state.coins[0], 0);
  assert.ok(!t.act(2, "stop", "turtle"), "only the one bitten can stop it");
  t.act(2, "lie");
  t.act(0, "drop", "fox-0");
  assert.equal(t.state.coins[0], 3, "a caught bite costs nothing");

  t = await set([["snake-0", "fox-1"], ["fox-0", "lion-0"], plain]);
  t.act(0, "move", "bite");
  t.act(0, "target", 1);
  t.act(1, "stop", "turtle");
  t.act(2, "lie");
  t.act(1, "drop", "fox-0");
  assert.equal(t.state.loser, 1);
  t.act(1, "drop", "lion-0");
  assert.equal(t.state.hands[1].length, 0, "a caught block still leaves the bite");

  t = await set([["snake-0", "fox-1"], ["turtle-0", "lion-0"], plain.map((card) => card.replace("0", "2"))]);
  t.act(0, "move", "bite");
  t.act(0, "target", 1);
  t.act(1, "lie");
  t.act(1, "drop", "lion-0");
  assert.equal(t.state.phase, "react");
  assert.ok(!t.act(1, "lie"), "already proven");
  assert.ok(!t.act(2, "pass"), "nobody else has a say now");
  t.act(1, "stop", "turtle");
  t.act(0, "pass");
  t.act(2, "pass");
  assert.deepEqual([t.state.hands[1].length, t.state.turn], [1, 1]);

  t = await set([plain, ["fox-0", "lion-0"]], { coins: [10, 0] });
  assert.deepEqual(offers(t.view(0), t.rng).map(([type, value]) => [type, value]), [["move", "unmask"]], "ten coins force an unmasking");
});

test("market: goods are never lost, offers hide what they are, and stale swaps are refused", async () => {
  const { SET } = await import("../app/games/market.js");
  for (let n = 3; n <= 8; n++) {
    const t = await table(gameById("market"), n, { seed: n });
    const sums = () => t.state.hands[0].map((_n, kind) => t.state.hands.reduce((sum, hand) => sum + hand[kind], 0)).filter(Boolean);
    for (let i = 0; i < 300 && t.state.phase === "trade"; i++) {
      assert.deepEqual(sums(), Array(n).fill(SET));
      t.state.hands.forEach((hand) => assert.equal(hand.reduce((a, b) => a + b), SET));
      const seat = Math.floor(t.rng() * n);
      const moves = offers(mine(t.view(seat), seat), t.rng);
      t.act(seat, ...moves[Math.floor(t.rng() * moves.length)]);
    }
  }
  const t = await table(gameById("market"), 3, {});
  t.state.hands = [[5, 4, 0, 0, 0, 0, 0, 0], [4, 5, 0, 0, 0, 0, 0, 0], [0, 0, 9, 0, 0, 0, 0, 0]];
  t.act(0, "offer", "1:4");
  const [floor] = t.view(1).blocks;
  assert.ok(!JSON.stringify(floor).includes("🍫"), "what's offered is a secret");
  const old = `0:${t.state.offers[0].id}`;
  assert.ok(!t.act(1, "swap", old), "you need an offer of the same size");
  t.act(1, "offer", "0:3");
  assert.ok(!t.act(1, "swap", old));
  t.act(1, "offer", "0:4");
  t.act(0, "offer", "1:0");
  assert.ok(!t.act(1, "swap", old), "withdrawn just in time");
  t.act(0, "offer", "1:4");
  assert.ok(!t.act(0, "ring"));
  t.act(1, "swap", `0:${t.state.offers[0].id}`);
  assert.deepEqual(t.state.hands[0].slice(0, 2), [9, 0]);
  assert.ok(!t.act(1, "ring") || t.state.winner === 1);
  assert.ok(t.state.phase === "result" || t.act(0, "ring"));
});

test("pig: cards keep moving, and no screen gives away the first nose", async () => {
  const t = await table(gameById("pig"), 4, {});
  const deal = [["0-0", "0-1", "0-2", "0-3"], ["1-0", "1-1", "2-0", "2-1"], ["1-2", "1-3", "3-0", "3-1"], ["2-2", "2-3", "3-2", "3-3"]];
  t.state.hands = structuredClone(deal);
  const quiet = [1, 2, 3, null].map((seat) => JSON.stringify(t.view(seat)));
  t.act(0, "nose", 1);
  assert.deepEqual([1, 2, 3, null].map((seat) => JSON.stringify(t.view(seat))), quiet, "the others must notice by themselves");
  [1, 2, 3].forEach((seat) => t.act(seat, "pass", deal[seat][0]));
  assert.deepEqual(t.state.hands.map((hand) => hand.length), [4, 4, 4, 4]);
  assert.equal(new Set(t.state.hands.flat()).size, 16);
  assert.ok(t.state.hands[2].includes("1-0"), "it went to the next person");
  t.act(2, "nose", 1);
  assert.ok(!t.act(2, "nose", 1));
  t.act(3, "nose", 1);
  assert.deepEqual([t.state.phase, t.state.loser, t.state.letters], ["caught", 1, [0, 1, 0, 0]]);
  t.act(1, "next");
  t.state.hands = structuredClone(deal);
  t.act(1, "nose", 2);
  assert.ok(t.state.early && t.state.loser === 1, "a false alarm costs a letter");
  t.state.letters[1] = 5;
  t.act(0, "next");
  assert.ok(t.state.over);
});

test("blind: everyone sees one thing, nobody sees the last, and equal bids cancel out", async () => {
  const { winnerOf } = await import("../app/games/blind.js");
  assert.equal(winnerOf({ 0: 50, 1: 50, 2: 30 }), 2);
  assert.equal(winnerOf({ 0: 50, 1: 50, 2: 0 }), null);
  assert.equal(winnerOf({ 0: 0, 1: 10, 2: 20 }), 2);
  for (let n = 3; n <= 8; n++) {
    const t = await table(gameById("blind"), n, { seed: n });
    const { box } = t.state;
    all(t).forEach((seat) => {
      const seen = box.filter((item) => screens(t, [seat]).includes(item.name.en));
      assert.equal(seen.length, 1);
      assert.ok(seen[0] !== box.at(-1));
    });
    assert.ok(!box.some((item) => screens(t, [null]).includes(item.name.en)));
    all(t).forEach((seat) => t.act(seat, "seen"));
    t.act(null, "open");
    assert.ok(!t.act(0, "bid", 110), "you can't bid more than you have");
    all(t).forEach((seat) => t.act(seat, "bid", seat === 0 ? 30 : 0));
    assert.equal(t.state.scores[0], Math.max(0, 70 + box.reduce((sum, item) => sum + item.worth, 0)));
  }
});

test("stop: typing is saved, stop leaves ten seconds, and points follow the table", async () => {
  const t = await table(gameById("stop"), 3, { options: { aloud: false, size: 4 } });
  t.state.letter = "B";
  const { step } = t.state;
  t.act(0, "write", ["Bruno", "", "", ""]);
  assert.ok(!t.act(0, "stop"), "not finished yet");
  t.act(0, "write", ["Bruno", "a Boat", "Banana", "Bean"]);
  assert.equal(t.state.step, step, "typing never redraws the screen");
  assert.ok(!screens(t, [1, 2, null]).includes("Bruno"));
  t.act(1, "write", ["bruno ", "Cat", "", "Bus"]);
  assert.ok(t.act(0, "stop"));
  assert.equal(t.state.endsAt, t.now + 10_000);
  t.act(1, "timeup");
  assert.equal(t.state.phase, "write", "a phone with a fast clock can't end it early");
  t.act(2, "write", ["", "", "Berry", ""]);
  t.now += 10_000;
  t.act(1, "timeup");
  assert.equal(t.state.phase, "check");
  assert.ok(t.state.struck[1].includes(1), "Cat doesn't start with B");
  t.act(2, "strike", "0:1");
  assert.deepEqual(t.state.struck[0].sort(), [0, 2]);
  t.act(2, "strike", "0:0");
  for (let at = 0; at < 4; at++) t.act(null, "on", at);
  assert.deepEqual(t.state.scores, [5 + 10 + 10 + 10, 5 + 0 + 0 + 10, 10]);
});

test("stop: on one phone it's shouting, or pen and paper", async () => {
  let t = await table(gameById("stop"), 3, {});
  assert.equal(t.state.phase, "shout");
  t.act(null, "first", 2);
  assert.deepEqual(t.state.scores, [0, 0, 1]);
  t = await table(gameById("stop"), 3, { options: { aloud: false } });
  t.act(null, "paper");
  assert.equal(t.state.phase, "paper");
  const before = t.state.letter;
  t.act(null, "next");
  assert.notEqual(t.state.letter, before);
});

test("bingo: cards are fair, only called numbers count, and false alarms wait", async () => {
  const { complete, lines } = await import("../app/games/bingo.js");
  assert.equal(lines(5).length, 12);
  const t = await table(gameById("bingo"), 6, { seed: 4 });
  for (const card of t.state.cards) {
    assert.equal(new Set(card).size, 25);
    card.forEach((n, at) => assert.ok(at === 12 ? n === 0 : Math.floor((n - 1) / 15) === at % 5, `${n} is in the wrong column`));
  }
  assert.ok(!t.act(1, "mark", "0:1"), "not called yet");
  assert.ok(!t.act(1, "ball", 0), "only one person calls");
  t.act(0, "ball", 0);
  assert.ok(!t.act(0, "ball", 0), "a double tap draws once");
  t.act(1, "bingo");
  assert.equal(t.state.phase, "play");
  assert.ok(!t.act(1, "bingo"), "sitting out");
  while (!complete(t.state, 1)) {
    t.act(0, "ball", t.state.out);
    const at = t.state.cards[1].indexOf(t.state.balls[t.state.out - 1]);
    if (at >= 0) assert.ok(t.act(1, "mark", `${at}:1`));
  }
  assert.ok(t.act(1, "bingo"));
  assert.equal(t.state.winner, 1);
});

test("bingo: tonight's version announces what people spot", async () => {
  const t = await table(gameById("bingo"), 3, { options: { mode: "night" } });
  assert.equal(t.state.cards[0].length, 9);
  t.act(0, "mark", "3:1");
  assert.ok(screens(t, [2]).includes(t.state.deck[t.state.cards[0][3]].prompt.en));
  for (let at = 0; at < 9; at++) if (at !== 3) t.act(0, "mark", `${at}:1`);
  t.act(0, "bingo");
  assert.equal(t.state.phase, "result");
});

test("field: only clue-givers ever see what a closed word is", async () => {
  for (let seed = 1; seed < 40; seed++) {
    const n = 2 + (seed % 11);
    const t = await table(gameById("field"), n, { seed, options: { mode: seed % 3 ? "teams" : "together", size: seed % 2 ? 20 : 24 } });
    for (let i = 0; i < 200; i++) {
      const { phase, teams, round, open, key } = t.state;
      if (["clue", "guess", "over"].includes(phase)) {
        const givers = teams.filter((team) => team.length).map((team) => team[(round - 1) % team.length]);
        for (const seat of all(t).filter((one) => !givers.includes(one)).concat(null)) {
          assert.equal(t.secret(seat), null);
          const board = t.view(seat).blocks.find((block) => block.t === "field");
          assert.ok(board.items.every((item) => open.includes(item.value) === ("kind" in item)), `${phase}: seat ${seat} sees the key`);
        }
        assert.equal(key.filter((kind) => kind === 3).length, 1);
      }
      const [seat = null] = t.pending();
      const moves = offers(t.view(seat), t.rng);
      assert.ok(t.act(seat, ...moves[Math.floor(t.rng() * moves.length)]));
    }
  }
});

test("field: right, wrong, the mine, the last word, and stopping", async () => {
  const deal = async (n, options) => {
    const t = await table(gameById("field"), n, { options });
    if (t.state.phase === "teams") t.act(null, "begin");
    t.at = (kind) => t.state.key.findIndex((one, i) => one === kind && !t.state.open.includes(i));
    t.pick = (kind, seat = null) => { const at = t.at(kind); t.act(seat, "aim", at); return t.act(seat, "open", at); };
    return t;
  };
  let t = await deal(4);
  const [pink, blue] = t.state.teams;
  assert.ok(!t.act(pink[1], "clue", 2), "only the clue-giver");
  t.act(pink[0], "clue", 2);
  assert.equal(t.state.tries, 3);
  for (const seat of [pink[0], ...blue]) assert.ok(!t.act(seat, "aim", 0), "not their turn to tap");
  assert.ok(!t.act(pink[1], "stop", null), "open at least one");
  const at = t.at(0);
  assert.ok(!t.act(pink[1], "open", at), "point first");
  assert.ok(t.pick(0, pink[1]));
  assert.ok(!t.act(pink[1], "open", at), "already open");
  assert.ok(t.act(pink[1], "stop", at));
  assert.equal(t.state.phase, "over");
  t.act(pink[1], "next");
  assert.deepEqual(t.pending(), [blue[0]]);
  t.act(blue[0], "clue", 1);
  t.pick(2);
  assert.equal(t.state.phase, "over");
  t.act(null, "next");
  t.act(pink[0], "clue", 1);
  t.pick(3);
  assert.deepEqual([t.state.phase, t.state.points], ["result", [0, 1]], "the mine hands it to the other team");
  t.act(null, "again");
  assert.deepEqual([t.state.team, t.pending()], [1, [blue[1]]], "the other team starts, with a new clue-giver");
  t.act(blue[1], "clue", 7);
  for (let i = 0; i < 7; i++) t.pick(1);
  assert.deepEqual(t.state.points, [0, 2]);

  t = await deal(2);
  assert.equal(t.state.mode, "together");
  for (let i = 0; i < 6; i++) {
    t.act(t.pending()[0], "clue", 1);
    t.pick(2);
    if (i < 5) t.act(null, "next");
  }
  assert.deepEqual([t.state.phase, t.state.winner], ["result", 1], "the clock took its last word");
});

test("echo: the guesser never sees the word, or a clue before it's checked", async () => {
  for (let seed = 1; seed < 40; seed++) {
    const t = await table(gameById("echo"), 3 + (seed % 8), { seed, options: { aloud: seed % 4 === 0 } });
    for (let i = 0; i < 150 && !t.state.over; i++) {
      const { phase, guesser, item, clues, out, sheets } = t.state;
      if (phase !== "result") {
        const seen = screens(t, [guesser, null]);
        assert.ok(!seen.includes(JSON.stringify(item.word)), `the word leaked in ${phase}`);
        const hidden = phase === "guess" ? clues.filter((_clue, at) => out.includes(at)).map(({ text }) => text) : Object.values(sheets).flat();
        hidden.forEach((text) => assert.ok(!seen.includes(`"${text}"`), `a clue leaked in ${phase}`));
        assert.ok(!t.pending().includes(guesser));
      }
      const [seat = null] = t.pending();
      const moves = offers(t.view(seat), t.rng);
      assert.ok(t.act(seat, ...moves[Math.floor(t.rng() * moves.length)]));
    }
  }
});

test("echo: matching clues cancel, the checker can overrule, and a miss costs two", async () => {
  const { echoes } = await import("../app/games/echo.js");
  const beach = { en: "Beach", pt: "Praia", es: "Playa" };
  const clues = (...texts) => texts.map((text, seat) => ({ seat, text }));
  assert.deepEqual(echoes(clues("Sand", "the sand", "waves", "Wave", "sun"), beach), [0, 1, 2, 3]);
  assert.deepEqual(echoes(clues("sol", "praia", "calor"), beach), [1], "the word itself is no clue");

  const t = await table(gameById("echo"), 4, { options: { total: 5 } });
  t.state.guesser = 0;
  t.state.item = { word: beach };
  assert.ok(!t.act(0, "clue", "sand"), "the guesser doesn't write");
  ["sand", "Sand", "sun"].forEach((text, i) => t.act(i + 1, "clue", text));
  assert.deepEqual([t.state.phase, t.state.out, t.pending()], ["check", [0, 1], [3]]);
  assert.ok(!t.act(1, "strike", "2:1"), "one person checks");
  t.act(3, "strike", "1:0");
  t.act(3, "show");
  assert.ok(screens(t, [0]).includes("Sand"));
  assert.ok(!t.act(0, "end", "got"), "the guesser can't award it");
  assert.ok(t.act(2, "end", "wrong"));
  assert.deepEqual([t.state.used, t.state.won], [2, 0]);
  t.act(1, "next");
  assert.equal(t.state.guesser, 1, "someone else guesses");
});

test("games that pass one phone around say so, and explain what a phone each changes", async () => {
  for (const game of GAMES) {
    if (game.phones) {
      assert.ok(!game.passes, game.id);
      if (game.phones === "best") assertCopy(game.onePhone, `${game.id}.onePhone`);
      assert.equal(Boolean(game.onePhone), game.phones === "best", game.id);
      continue;
    }
    let most = 0;
    for (let seed = 1; seed < 5; seed++) {
      const t = await table(game, game.best[0], { seed });
      let hands = new Set();
      for (let i = 0; i < 150 && !t.state.over; i++) {
        const [seat = null] = t.pending();
        if (seat == null) hands = new Set();
        else most = Math.max(most, hands.add(seat).size);
        const moves = offers(t.view(seat), t.rng);
        t.act(seat, ...moves[Math.floor(t.rng() * moves.length)]);
      }
    }
    assert.equal(Boolean(game.passes), most > 1, `${game.id}: up to ${most} people hold the phone in a row`);
  }
});

test("mime: the word stays with the actor, everyone gets their turns, and words don't repeat", async () => {
  for (let n = 2; n <= 16; n++) for (const mode of ["teams", "all", "together"]) {
    const t = await table(gameById("mime"), n, { seed: n, options: { mode } });
    const acted = Array(n).fill(0);
    const seen = new Set();
    for (let i = 0; i < 2000 && !t.state.over; i++) {
      const [seat = null] = t.pending();
      if (t.state.phase === "live") {
        const word = JSON.stringify(t.state.item.word);
        assert.ok(!screens(t, all(t).filter((one) => one !== seat).concat(null)).includes(word), "the word leaked");
        assert.ok(!seen.has(t.state.item.id) || seen.size > 50, "a word came back too soon");
        seen.add(t.state.item.id);
        t.act(seat, ...(t.rng() < 0.3 ? ["timeup"] : offers(t.view(seat), t.rng).filter(([type]) => type !== "timeup")[Math.floor(t.rng() * 2)]));
        continue;
      }
      if (t.state.phase === "up") acted[seat] += 1;
      const moves = offers(t.view(seat), t.rng).filter(([type]) => type !== "mix");
      assert.ok(t.act(seat, ...moves[Math.floor(t.rng() * moves.length)]));
    }
    assert.ok(t.state.over, `${n} ${mode} never ends`);
    assert.ok(Math.min(...acted) >= 1, `${n} ${mode}: someone never acted`);
  }
});

test("mime: points follow the difficulty, and in a free-for-all both sides score", async () => {
  let t = await table(gameById("mime"), 4, {});
  t.act(null, "begin");
  let [actor] = t.pending();
  t.act(actor, "level", 3);
  assert.equal(t.state.item.level, 3);
  t.act(actor, "got");
  t.act(actor, "skip");
  t.act(actor, "got");
  assert.deepEqual(t.state.points, [6, 0]);
  assert.equal(t.state.pos, 4, "four words dealt, so they won't come back another night");
  assert.ok(t.state.deck.slice(0, 4).every((item) => item.level === 3));

  t = await table(gameById("mime"), 3, {});
  assert.equal(t.state.mode, "all");
  [actor] = t.pending();
  const guesser = (actor + 1) % 3;
  t.act(actor, "level", 2);
  assert.ok(!t.act(actor, "by", actor), "you can't guess your own");
  t.act(actor, "by", guesser);
  assert.deepEqual([t.state.scores[actor], t.state.scores[guesser]], [2, 2]);
});

test("laugh: nobody knows who wrote what before the result, and authors can't vote", async () => {
  const t = await table(gameById("laugh"), 5, { options: { vote: "secret" } });
  assert.equal(t.state.duels.length, 5);
  for (const seat of all(t)) for (let i = 0; i < 2; i++) {
    assert.ok(!screens(t, all(t).filter((one) => one !== seat).concat(null)).includes(`joke-${seat}`), "an answer leaked");
    assert.ok(t.act(seat, "joke", `joke-${seat}`));
  }
  const { seats } = t.state.duels[0];
  assert.deepEqual(t.pending(), all(t).filter((seat) => !seats.includes(seat)));
  const [first, ...others] = t.pending();
  for (const name of seats.map((seat) => `P${seat}`)) assert.ok(!JSON.stringify(t.view(first)).includes(name), "a name on the ballot");
  [first, ...others].forEach((seat) => t.act(seat, "vote", 0));
  assert.equal(t.state.scores[seats[0]], 4, "three votes, and one more for getting them all");
  assert.equal(t.state.scores[seats[1]], 0);
});

test("laugh: on one phone hands decide, a tie is shared, and round three is for everyone", async () => {
  const t = await table(gameById("laugh"), 4, {});
  for (let round = 1; round < 3; round++) {
    while (t.pending().length) t.act(t.pending()[0], "joke", "ha");
    for (let duel = 0; duel < 4; duel++) {
      assert.deepEqual(t.pending(), []);
      const before = [...t.state.scores];
      const { seats } = t.state.duels[duel];
      t.act(null, "winner", duel ? [1] : [0, 1]);
      assert.deepEqual(seats.map((seat) => t.state.scores[seat] - before[seat]), duel ? [0, 2] : [1, 1]);
      t.act(null, "next");
    }
  }
  assert.equal(t.state.duels.length, 1);
  assert.deepEqual([...t.state.duels[0].seats].sort(), [0, 1, 2, 3]);
});

test("gallery: only the artist knows the real title, and points go to eyes, artist and liars", async () => {
  const t = await table(gameById("gallery"), 4, { options: { style: "one" } });
  const real = t.state.pieces[0].item.phrase;
  assert.deepEqual(t.pending(), [0]);
  assert.ok(!screens(t, [1, 2, 3, null]).includes(real.en));
  t.act(0, "paint", [{ c: 0, p: [1, 1, 500, 500] }]);
  assert.deepEqual(t.pending(), [1, 2, 3]);
  t.act(1, "title", real.pt);
  assert.ok(t.pending().includes(1), "the real title isn't a lie");
  t.act(1, "title", "zebra crossing");
  t.act(2, "title", "Zebra crossing!");
  t.act(3, "title", "wet paint");
  const { ballot } = t.state;
  assert.equal(ballot.length, 4, "the same lie twice counts once, so the box adds one");
  for (const seat of [0, 1, 2, 3, null]) assert.ok(!JSON.stringify(t.view(seat)).includes("\"real\""));
  const at = (find) => ballot.findIndex(find);
  const mine = at((entry) => entry.by.includes(1));
  assert.ok(!t.act(1, "vote", mine), "nobody can pick their own");
  t.act(1, "vote", at((entry) => entry.real));
  t.act(2, "vote", at((entry) => entry.by.includes(3)));
  t.act(3, "vote", mine);
  assert.deepEqual(t.state.scores, [1, 3, 1, 1]);
});

test("hands: the faker never gets the order before everyone, and points follow the accusations", async () => {
  for (let seed = 1; seed < 30; seed++) {
    const t = await table(gameById("hands"), 5, { seed });
    const { faker } = t.state;
    const secret = () => JSON.stringify(t.state.item.prompt.en).slice(1, -1);
    const honest = all(t).filter((seat) => seat !== faker);
    const order = (wrong) => {
      assert.ok(!screens(t, [faker, null]).includes(secret()), "the order leaked");
      assert.ok(honest.every((seat) => JSON.stringify(t.view(seat)).includes(secret())));
      all(t).forEach((seat) => t.act(seat, "ready"));
      assert.ok(!screens(t, [faker]).includes(secret()) && !JSON.stringify(t.view(null)).includes(secret()), "the order leaked while they act");
      t.act(null, "show");
      assert.ok(screens(t, [faker]).includes(secret()));
      t.act(null, "point");
      if (wrong != null) assert.ok(!t.state.cleared.includes(wrong));
      t.act(null, "accuse", wrong ?? faker);
    };
    if (seed % 2) {
      order(honest[0]);
      assert.equal(t.state.phase, "miss");
      t.act(null, "more");
      order(null);
      assert.deepEqual(t.state.scores, all(t).map(() => 1), "one for the wrong accusation, then one each");
    } else {
      order(honest[0]); t.act(null, "more"); order(honest[1]); t.act(null, "more"); order(honest[2]);
      assert.equal(t.state.phase, "result");
      assert.equal(t.state.scores[faker], 5);
      assert.ok(honest.every((seat) => t.state.scores[seat] === 0));
    }
  }
});

test("twist: answers travel to somebody else, who stays unknown until the vote is over", async () => {
  const t = await table(gameById("twist"), 4, { options: { vote: "secret" } });
  all(t).forEach((seat) => t.act(seat, "answer", `said-${seat}`));
  for (const post of t.state.posts) {
    assert.notEqual(post.victim, post.writer);
    assert.ok(JSON.stringify(t.view(post.writer)).includes(`said-${post.victim}`));
    assert.ok(!screens(t, all(t).filter((seat) => seat !== post.writer).concat(null)).includes(`said-${post.victim}`));
  }
  all(t).forEach((seat) => t.act(seat, "twist", `asked-by-${seat}`));
  for (let i = 0; i < 4; i++) {
    assert.ok(!JSON.stringify(t.view(null)).includes("Twisted by"));
    t.act(null, "turn");
  }
  const { posts } = t.state;
  assert.ok(!t.act(posts[0].writer, "vote", 0), "not your own");
  t.act(posts[0].writer, "vote", 1);
  posts.slice(1).forEach((post) => t.act(post.writer, "vote", 0));
  const expected = [0, 0, 0, 0];
  expected[posts[0].writer] += 3;
  expected[posts[1].writer] += 1;
  expected[posts[0].victim] += 1;
  assert.deepEqual(t.state.scores, expected);
});

test("half: an even split is worth three, any split one, and votes stay secret", async () => {
  const round = async (votes, n = votes.length + 1) => {
    const t = await table(gameById("half"), n, { options: { style: "one" } });
    t.act(0, "end", "on Tuesdays.");
    votes.forEach((vote, i) => {
      if (i) assert.ok(!screens(t, all(t).concat(null)).includes("\"seats\""), "votes show too early");
      t.act(i + 1, "vote", vote);
    });
    assert.equal(t.state.phase, "result");
    assert.ok(JSON.stringify(t.view(null)).includes("on Tuesdays") && !JSON.stringify(t.view(null)).includes("____"));
    return t.state.scores[0];
  };
  assert.equal(await round(["yes", "no", "yes", "no"]), 3);
  assert.equal(await round(["yes", "no", "yes"]), 3, "as even as three people can be");
  assert.equal(await round(["yes", "yes", "yes", "no"]), 1);
  assert.equal(await round(["no", "no", "no"]), 0);
  const t = await table(gameById("half"), 5, { options: { aloud: true } });
  t.act(null, "thumbs", 2);
  assert.equal(t.state.scores[0], 3);
});

test("half: every offer has one gap and ends in a question", async () => {
  const { items } = (await table(gameById("half"), 3)).content;
  for (const { id, prompt } of items) for (const lang of LANGS) {
    assert.equal(prompt[lang].split("____").length, 2, `${id} ${lang}`);
    assert.match(prompt[lang], /\?$/, `${id} ${lang}`);
  }
});

test("pitch: two inventors share a problem and can't vote, and everyone gets their turn", async () => {
  const t = await table(gameById("pitch"), 5, { options: { vote: "secret" } });
  const ink = [{ c: 0, p: [1, 1, 500, 500] }];
  const invented = new Set();
  for (let round = 0; round < 3; round++) {
    const pair = t.pending();
    assert.equal(pair.length, 2);
    assert.equal(t.state.stands[0].item.id, t.state.stands[1].item.id);
    pair.forEach((seat) => { invented.add(seat); t.act(seat, "sketch", ink); t.act(seat, "name", `thing-${seat}`); });
    assert.ok(t.act(t.state.stands[0].seat, "turn"), "whoever is pitching can move on");
    t.act(null, "turn");
    assert.deepEqual(t.pending(), all(t).filter((seat) => !pair.includes(seat)));
    const before = t.state.scores[t.state.stands[1].seat];
    t.pending().forEach((seat) => t.act(seat, "vote", 1));
    assert.equal(t.state.scores[t.state.stands[1].seat], before + 3);
    t.act(null, "next");
  }
  assert.equal(invented.size, 5);
});
