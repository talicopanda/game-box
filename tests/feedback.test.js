import test from "node:test";
import assert from "node:assert/strict";
import { letter, mailTo, readLinks, shouldAsk } from "../app/feedback.js";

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

test("feedback: links stay off unless they are real addresses", () => {
  const off = [undefined, {}, { feedback: null, support: null }, { feedback: {}, support: "" }, { feedback: { email: "a@b.co?bcc=x@y.co", instagram: "../evil" }, support: "javascript:alert(1)" }, { feedback: { email: "nobody", instagram: 5 } }];
  for (const config of off) assert.deepEqual(readLinks(config), { feedback: null, support: null });
  assert.deepEqual(readLinks({ feedback: { email: "a@b.co" } }).feedback, { email: "a@b.co", instagram: null });
  assert.deepEqual(readLinks({ feedback: { instagram: "some.name_1" } }).feedback, { email: null, instagram: "some.name_1" });
  assert.equal(readLinks({ support: "https://ko-fi.com/x" }).support, "https://ko-fi.com/x");
});

test("feedback: whatever people type arrives whole in the email", () => {
  const mail = letter({ title: "Só Falta Uma", about: ["🤩 Amamos", undefined, "4 pessoas"], message: " 100% & mais?\nlinha 2 # " });
  assert.deepEqual(mail, { subject: "Game Box: Só Falta Uma", body: "100% & mais?\nlinha 2 #\n\n🤩 Amamos · 4 pessoas" });
  const url = new URL(mailTo("a@b.co", mail));
  assert.equal(url.pathname, "a@b.co");
  assert.ok(!url.search.includes("+") && !url.hash);
  assert.deepEqual(Object.fromEntries(url.searchParams), { subject: mail.subject, body: mail.body.replaceAll("\n", "\r\n") });
  assert.deepEqual(letter({}), { subject: "Game Box", body: "" });
});
