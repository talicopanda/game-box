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
  court: ["title", "scenario", "question"], fishbowl: ["word"], peas: ["a", "b"], date: ["idea"], dead: ["title", "riddle", "twist", "solution"], sketch: ["word"], murder: ["title", "reminder"], fibs: ["fact", "truth"],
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
