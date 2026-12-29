import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { GAMES } from "../app/games/index.js";

const dir = new URL("../content/", import.meta.url);
const files = (await readdir(dir)).filter((file) => file.endsWith(".json"));

// The translated fields every item must have.
const FIELDS = {
  impostor: ["word", "near"], loop: ["word"], question: ["real", "fake"], thread: ["theme", "low", "high"], dial: ["left", "right"],
  court: ["title", "scenario", "question"], fishbowl: ["word"], peas: ["a", "b"], date: ["idea"],
};

function assertTranslated(field, where) {
  for (const lang of ["en", "pt"]) assert.ok(typeof field?.[lang] === "string" && field[lang].trim(), `${where} is missing "${lang}"`);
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
