// The feedback card, sheet and donation link, with a pretend form service. Nothing is really
// sent: every request to formsubmit.co is answered here.
//
//   npm run feedback
//   npm run feedback -- --lang es --device "iPhone SE"
import assert from "node:assert/strict";
import { args, go, launch, phone, serve, shot, SHOTS } from "./lib.js";

const { lang, device, engine } = args({ lang: "en", device: "iPhone 13", engine: "webkit" });
const site = await serve();
const browser = await launch(engine);
const done = (what) => console.log(`✔ ${what}`);
const sent = [];
let broken = false;

const page = await phone(browser, site.url, { n: 3, lang, device });
await page.waitForSelector(".colophon");
await page.waitForTimeout(500);
const configured = await page.evaluate(async () => { const config = await (await fetch("config.json")).json(); return Boolean(config.feedback || config.support); });
if (!configured) {
  assert.equal(await page.locator(".footer-links").count(), 0);
  done("without an address in config.json, nothing shows");
}

await page.route("**/config.json", (route) => route.fulfill({ json: { relay: null, feedback: { url: "https://formsubmit.co/ajax/test", access_key: "k" }, support: "https://ko-fi.com/test" } }));
await page.route("https://formsubmit.co/**", (route) => {
  if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
  if (broken) return route.abort();
  sent.push(route.request().postDataJSON());
  return route.fulfill({ json: { success: true }, headers: { "access-control-allow-origin": "*" } });
});
await page.reload();
await page.waitForSelector(".footer-links a");
await page.locator(".footer-links").scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await shot(page, `feedback-${lang}-footer`);

const play = async (id) => { await go(page, `#/g/${id}`); await page.tap(".start .btn.primary"); await page.waitForSelector(".play"); };
const end = async () => { await page.tap('[aria-label="Menu"]'); await page.locator(".sheet .btn.quiet").last().tap(); await page.waitForSelector(".view > .foot .btn.primary"); await page.waitForTimeout(500); };
const age = (minutes) => page.evaluate((ms) => { const now = Date.now; Date.now = () => now() + ms; }, minutes * 60000);
const forget = () => page.evaluate(() => localStorage.setItem("gamebox.feedback", JSON.stringify({ games: 5 })));

await play("campfire");
await end();
assert.equal(await page.locator(".ask .chip").count(), 3);
await shot(page, `feedback-${lang}-quick`);
await page.tap(".ask .chip >> nth=1");
await page.waitForSelector(".feedback");
await page.waitForTimeout(400);
await shot(page, `feedback-${lang}-sheet-quick`);
broken = true;
await page.fill(".feedback textarea", "Too many cards");
await page.tap(".feedback .btn.primary");
await page.waitForSelector(".feedback .error");
assert.equal(await page.inputValue(".feedback textarea"), "Too many cards", "a failed send keeps the text");
broken = false;
await page.tap(".feedback .btn.primary");
await page.waitForFunction(() => !document.querySelector(".feedback"));
assert.equal(await page.locator(".sheet .support").count(), 0, "no money talk after a complaint");
assert.deepEqual([sent[0].rating, sent[0].message, sent[0].game, sent[0].ended_early, sent[0].access_key], ["slow", "Too many cards", "campfire", true, "k"]);
assert.ok(!/Ana|Beto|Carla/.test(JSON.stringify(sent)), "names never leave the phone");
await page.locator(".sheet .btn.quiet").tap();
done("quitting early asks why, survives a failed send, and doesn't ask for money");

await page.locator(".view > .foot .btn.quiet").tap();
await play("campfire");
await end();
assert.equal(await page.locator(".ask").count(), 0);
done("then it stays quiet");

await forget();
await page.locator(".view > .foot .btn.quiet").tap();
await play("likely");
await age(10);
await end();
assert.equal(await page.locator(".ask .moods button").count(), 3);
await shot(page, `feedback-${lang}-moods`);
await page.tap(".ask .moods button >> nth=2");
await page.waitForSelector(".feedback");
await page.waitForTimeout(400);
await shot(page, `feedback-${lang}-sheet`);
await page.tap(".feedback .btn.primary");
await page.waitForSelector(".sheet .support");
await page.waitForTimeout(300);
await shot(page, `feedback-${lang}-thanks`);
assert.equal(sent[1].rating, "great");
done("a happy answer gets a thank-you and the donation link");

await page.locator(".sheet .btn.quiet").tap();
await page.locator(".view > .foot .btn.quiet").tap();
await page.tap(".footer-links button");
assert.ok(await page.isDisabled(".feedback .btn.primary"), "nothing to send yet");
await page.fill(".feedback textarea", "Hello");
await page.fill('.feedback input[type="email"]', "a@b.co");
await page.tap(".feedback .btn.primary");
await page.waitForFunction(() => !document.querySelector(".feedback"));
assert.deepEqual([sent[2].message, sent[2].email, sent[2].game], ["Hello", "a@b.co", undefined]);
done("the link on the shelf works at any time");

assert.deepEqual(page.errors, []);
await browser.close();
site.close();
console.log(`no problems · screenshots in ${SHOTS}`);
