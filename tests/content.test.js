import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { tooClose } from "../app/games/fibs.js";
import { GAMES } from "../app/games/index.js";
import { LANGS } from "./helpers.js";

const dir = new URL("../content/", import.meta.url);
const files = (await readdir(dir)).filter((file) => file.endsWith(".json"));

// The translated fields every item must have.
const FIELDS = {
  impostor: ["word", "near"], loop: ["word"], question: ["real", "fake"], thread: ["theme", "low", "high"], dial: ["left", "right"],
  court: ["title", "scenario", "question"], fishbowl: ["word"], peas: ["a", "b"], date: ["idea"], dead: ["title", "riddle", "twist", "solution"], sketch: ["word"], murder: ["title", "reminder"], cold: ["title", "scene", "question", "hint", "solution"], alibi: ["crime", "alibi"], interrogation: ["crime", "guilty", "innocent", "secret"], mole: ["plan", "win", "fail"], regift: ["name"], blind: ["name"], field: ["word"], mime: ["word"], twist: ["ask", "who"], fibs: ["fact", "truth"],
};

function assertTranslated(field, where) {
  for (const lang of LANGS) assert.ok(typeof field?.[lang] === "string" && field[lang].trim(), `${where} is missing "${lang}"`);
}

test("every game's content file exists, and none are orphaned", () => {
  assert.deepEqual(files.sort(), [...new Set(GAMES.map((game) => game.content).filter(Boolean))].sort());
});

for (const file of files) {
  test(`content/${file} is valid`, async () => {
    const data = JSON.parse(await readFile(new URL(file, dir), "utf8"));
    assert.equal(file, `${data.game}.json`);
    const categories = new Map((data.categories ?? []).map((category) => [category.id, 0]));
    (data.categories ?? []).forEach((category) => assertTranslated(category.name, `category ${category.id}`));
    const ids = new Set();
    const texts = new Set();
    for (const item of data.items) {
      assert.ok(!ids.has(item.id), `duplicate id ${item.id}`);
      ids.add(item.id);
      const fields = FIELDS[data.game] ?? ["prompt"];
      fields.forEach((field) => assertTranslated(item[field], `${item.id} ${field}`));
      const text = JSON.stringify(fields.map((field) => item[field].en));
      assert.ok(!texts.has(text), `${item.id} repeats ${text}`);
      texts.add(text);
      if (item.deeper) assertTranslated(item.deeper, `${item.id} deeper`);
      (item.debate_prompts ?? []).forEach((prompt, i) => assertTranslated(prompt, `${item.id} debate_prompts[${i}]`));
      if (data.categories) {
        assert.ok(categories.has(item.category), `${item.id} has unknown category ${item.category}`);
        categories.set(item.category, categories.get(item.category) + 1);
      }
    }
    for (const [id, count] of categories) assert.ok(count >= 5, `category ${id} is too small to play on its own`);
    (data.defaultDebatePrompts ?? []).forEach((prompt, i) => assertTranslated(prompt, `defaultDebatePrompts[${i}]`));
    if (data.items.some((item) => item.level != null)) {
      for (const item of data.items) assert.ok([1, 2, 3].includes(item.level), `${item.id} needs a level from 1 to 3`);
      for (const id of categories.keys()) for (const level of [1, 2, 3]) {
        assert.ok(data.items.filter((item) => item.category === id && item.level === level).length >= 3, `${id} needs three cards at level ${level}`);
      }
    }
    if (data.game === "dead") {
      for (const item of data.items) {
        assert.equal(item.clues.length, 2, item.id);
        item.clues.forEach((clue, i) => assertTranslated(clue, `${item.id} clues[${i}]`));
      }
    }
    if (data.game === "murder") {
      for (const item of data.items) {
        assert.equal(item.cast.length, 7, item.id);
        assert.ok(item.culprit < 4, `${item.id}: a table of four needs the murderer`);
        item.cast.forEach((role, i) => {
          for (const field of ["name", "job", "who", "secret"]) assertTranslated(role[field], `${item.id} cast[${i}] ${field}`);
          assert.equal(role.acts.length, 3, `${item.id} cast[${i}]`);
          role.acts.forEach((text) => assertTranslated(text, `${item.id} cast[${i}] act`));
          assert.equal(/You are the murderer/.test(role.secret.en) && /Você matou/.test(role.secret.pt) && /Mataste/.test(role.secret.es), i === item.culprit, `${item.id} cast[${i}] must know what they did`);
        });
        assert.equal(item.evidence.length, 3, item.id);
        assert.equal(item.solution.length, 2, item.id);
        [...item.scene, ...item.evidence.flat(), ...item.solution].forEach((text) => assertTranslated(text, item.id));
      }
    }
    if (data.game === "cold") {
      for (const item of data.items) {
        assert.equal(item.suspects.length, item.level === 3 ? 5 : 4, item.id);
        assert.equal(item.clues.length, 6, item.id);
        assert.ok(item.suspects[item.culprit], item.id);
        item.suspects.forEach((one, i) => { assertTranslated(one.name, `${item.id} suspects[${i}]`); assertTranslated(one.about, `${item.id} suspects[${i}]`); });
        item.clues.forEach((clue, i) => { assertTranslated(clue.kind, `${item.id} clues[${i}]`); assertTranslated(clue.text, `${item.id} clues[${i}]`); });
        const innocent = item.suspects.map((_one, i) => String(i)).filter((i) => Number(i) !== item.culprit);
        assert.deepEqual(Object.keys(item.proof).sort(), innocent, `${item.id} needs a proof for each innocent, and none for the culprit`);
        const proofs = Object.values(item.proof);
        assert.ok(proofs.flat().every((clue) => item.clues[clue]), item.id);
        assert.ok(proofs.filter((clues) => new Set(clues.map((clue) => clue % 2)).size === 2).length >= 2, `${item.id}: with two players, both must be needed`);
      }
      assert.ok(new Set(data.items.map((item) => item.culprit)).size > 2, "the culprit is always in the same place");
    }
    if (data.game === "regift") {
      assert.ok(data.items.length >= 40);
      assert.equal(new Set(data.items.map((item) => item.emoji)).size, data.items.length, "two gifts look the same");
    }
    if (data.game === "field") {
      for (const lang of LANGS) {
        const words = data.items.map((item) => item.word[lang]);
        assert.equal(new Set(words).size, words.length, `two cards read the same in ${lang}`);
        words.forEach((word) => assert.ok(word.length <= 10 && !/\s/.test(word), `${word} doesn't fit on the board`));
      }
    }
    if (data.game === "alibi") {
      for (const item of data.items) {
        assert.equal(item.questions.length, 5, item.id);
        item.questions.forEach((question, i) => assertTranslated(question, `${item.id} questions[${i}]`));
      }
    }
    if (data.game === "interrogation") {
      for (const item of data.items) for (const field of ["file", "truth"]) {
        assert.equal(item[field].length, 3, item.id);
        item[field].forEach((fact, i) => assertTranslated(fact, `${item.id} ${field}[${i}]`));
      }
      for (const item of data.items) {
        assertTranslated(item.real, `${item.id} real`);
        for (const [field, facts] of [["scene", item.scene], ["guilty traces", item.traces.guilty], ["innocent traces", item.traces.innocent]]) {
          assert.equal(facts.length, 2, `${item.id} ${field}`);
          facts.forEach((fact, i) => assertTranslated(fact, `${item.id} ${field}[${i}]`));
        }
      }
    }
    if (data.game === "agenda") {
      data.plans.forEach((plan, i) => { assertTranslated(plan.title, `plans[${i}]`); assert.equal(plan.questions.length, 4); plan.questions.forEach((question) => assertTranslated(question, `plans[${i}]`)); });
    }
    if (data.game === "double") {
      for (const [field, least] of [["covers", 12], ["spies", 10], ["topics", 20]]) {
        assert.ok(data[field].length >= least, field);
        assert.equal(new Set(data[field].map((text) => text.en)).size, data[field].length, `${field} repeats itself`);
        data[field].forEach((text, i) => assertTranslated(text, `${field}[${i}]`));
      }
    }
    if (data.game === "fibs") {
      for (const item of data.items) {
        for (const lang of LANGS) assert.equal(item.fact[lang].split("____").length, 2, `${item.id} needs exactly one gap in ${lang}`);
        assert.equal(item.decoys.length, 2, item.id);
        item.decoys.forEach((decoy, i) => {
          assertTranslated(decoy, `${item.id} decoys[${i}]`);
          assert.ok(LANGS.every((lang) => !tooClose(decoy[lang], item.truth)), `${item.id} decoys[${i}] is too close to the truth`);
        });
      }
    }
    if (data.game === "ballpark") for (const item of data.items) assert.ok(Number.isFinite(item.answer), `${item.id} needs a number`);
    if (data.game === "wheel") {
      for (const item of data.items) {
        assert.equal(item.options.length, 4, item.id);
        item.options.forEach((option, i) => assertTranslated(option, `${item.id} options[${i}]`));
      }
    }
    if (data.game === "date") {
      for (const at of ["in", "out"]) for (const id of categories.keys()) {
        assert.ok(data.items.filter((item) => item.category === id && (!item.at || item.at === at)).length >= 6, `${id}/${at} runs out too soon`);
      }
    }
    if (data.game === "loop") {
      for (const category of data.categories) {
        assert.ok(category.questions.length >= 12, `${category.id} needs a question per player`);
        assert.ok(categories.get(category.id) >= 6, `${category.id} needs six answers to guess from`);
        category.questions.forEach((question, i) => assertTranslated(question, `${category.id} questions[${i}]`));
      }
    }
  });
}
