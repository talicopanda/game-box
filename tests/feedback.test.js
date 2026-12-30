import test from "node:test";
import assert from "node:assert/strict";
import { letter, links, readLinks, sendFeedback, shouldAsk } from "../app/feedback.js";
import { gameById } from "../app/games/index.js";

const DAY = 86_400_000;

test("feedback: asks after the second game, then at most once a week", () => {
  const now = 100 * DAY;
  assert.ok(!shouldAsk({ games: 1 }, false, now));
  assert.ok(shouldAsk({ games: 2 }, false, now));
  assert.ok(shouldAsk({ games: 1 }, true, now), "a game that ended early is worth asking about");
  for (const quick of [true, false]) {
    assert.ok(!shouldAsk({ games: 9, asked: now - 6 * DAY }, quick, now));
    assert.ok(shouldAsk({ games: 9, asked: now - 7 * DAY }, quick, now));
  }
});

test("feedback: links stay off unless they are real https addresses", () => {
  for (const config of [undefined, {}, { feedback: null, support: null }, { feedback: {}, support: "" }, { feedback: { url: "http://x" }, support: "javascript:alert(1)" }]) assert.deepEqual(readLinks(config), { feedback: null, support: null });
  assert.equal(readLinks({ support: "https://ko-fi.com/x" }).support, "https://ko-fi.com/x");
});

test("feedback: the message carries the form's key but no names", () => {
  links.feedback = { url: "https://form.test", access_key: "k" };
  const sent = letter({ game: gameById("fibs"), players: 4, rating: "great", message: " hi ", email: "" });
  assert.deepEqual(sent, { access_key: "k", subject: "Game Box: Fibs (great)", _subject: "Game Box: Fibs (great)", message: "hi", rating: "great", game: "fibs", players: 4, ended_early: false, language: "en" });
  links.feedback = null;
});

test("feedback: a polite refusal still counts as a failure", async (t) => {
  links.feedback = { url: "https://form.test" };
  let reply = { success: "false" };
  t.mock.method(globalThis, "fetch", async () => Response.json(reply));
  await assert.rejects(sendFeedback({ message: "hi", email: "" }));
  reply = { success: "true" };
  await sendFeedback({ message: "hi", email: "" });
  links.feedback = null;
});
