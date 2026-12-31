import test from "node:test";
import assert from "node:assert/strict";
import { GAMES } from "../app/games/index.js";
import { ANSWERS, choices, questions, suggest } from "../app/match.js";

const every = function* () {
  for (const count of [2, 3, 4, 5, 6, 8, 12, 16]) for (const who of choices("who", { count })) for (const mood of ANSWERS.mood) for (const phones of ANSWERS.phones) for (const time of ANSWERS.time) yield { count, who, mood, phones, time };
};

test("match: every game says who else it suits", () => {
  for (const game of GAMES) assert.ok(Array.isArray(game.crowd) && game.crowd.every((one) => ["family", "new"].includes(one)), game.id);
});

test("match: every set of answers finds games that can really be played", () => {
  for (const answers of every()) {
    const where = JSON.stringify(answers);
    const games = suggest(GAMES, answers);
    assert.ok(games.length >= 4, `${where}: only ${games.length}`);
    for (const game of games) {
      assert.ok(answers.count >= game.min && answers.count <= game.max, `${where}: ${game.id}`);
      if (answers.phones === "one") assert.notEqual(game.phones, true, `${where}: ${game.id} needs a phone each`);
      if (answers.who === "family") assert.ok(game.crowd.includes("family"), `${where}: ${game.id} isn't for children`);
    }
  }
});

test("match: the first suggestions follow the mood, and different answers give different games", () => {
  const tops = new Map();
  for (const answers of every()) {
    const games = suggest(GAMES, answers);
    const [first] = games;
    tops.set(first.id, (tops.get(first.id) ?? 0) + 1);
    if (answers.mood !== "any" && answers.time !== "long" && games.some((game) => game.vibes.includes(answers.mood))) assert.ok(games.slice(0, 3).some((game) => game.vibes.includes(answers.mood)), JSON.stringify(answers));
  }
  assert.ok(tops.size >= 18, `only ${tops.size} games ever come first`);
});

test("match: luck only reorders equals, and known answers aren't asked again", () => {
  const answers = { count: 5, who: "friends", mood: "bluff", phones: "one", time: "quick" };
  const a = suggest(GAMES, answers, GAMES.map(() => 0));
  const b = suggest(GAMES, answers, GAMES.map((_g, i) => (i * 0.37) % 1));
  assert.deepEqual(a.map((g) => g.id).sort(), b.map((g) => g.id).sort());
  assert.deepEqual(questions({ count: 4, phones: "each" }), ["who", "mood", "time"]);
  assert.ok(!choices("who", { count: 4 }).includes("couple"));
});

test("match: any mix of answers is enough, even one, or none", () => {
  const full = { count: [2, 5, 9], who: ANSWERS.who, mood: ANSWERS.mood, phones: ANSWERS.phones, time: ANSWERS.time };
  let mixes = [{}];
  for (const [id, values] of Object.entries(full)) mixes = mixes.flatMap((mix) => [mix, ...values.filter((value) => choices(id, mix).includes(value) || id === "count").map((value) => ({ ...mix, [id]: value }))]);
  for (const mix of mixes) {
    const games = suggest(GAMES, mix);
    assert.ok(games.length >= 4, `${JSON.stringify(mix)}: ${games.length}`);
    if (mix.phones === "one") assert.ok(games.every((game) => game.phones !== true));
    if (mix.who === "couple") assert.ok(games.every((game) => game.min <= 2), "a couple is two people");
  }
  assert.equal(suggest(GAMES, {}).length, GAMES.length);
  assert.ok(suggest(GAMES, { mood: "bluff" }).slice(0, 6).every((game) => game.vibes.includes("bluff")));
});
