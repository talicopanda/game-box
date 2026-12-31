// The feedback card, the email and Instagram links, and the donation link. Nothing is really
// opened: taps on those links are caught and checked here.
//
//   npm run feedback
//   npm run feedback -- --lang es --device "iPhone SE"
import assert from "node:assert/strict";
import { args, go, launch, phone, serve, shot, SHOTS } from "./lib.js";

const { lang, device, engine } = args({ lang: "en", device: "iPhone 13", engine: "webkit" });
const site = await serve();
const browser = await launch(engine);
const done = (what) => console.log(`✔ ${what}`);

const page = await phone(browser, site.url, { n: 3, lang, device });
// What the phone was asked to open and to copy.
await page.addInitScript(() => {
  window.opened = [];
  window.copied = [];
  addEventListener("click", (event) => { const link = event.target.closest("a[href^='mailto:'], a[target]"); if (link) { event.preventDefault(); window.opened.push(link.href); } });
  Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text) => { if (window.locked) throw new Error("no"); window.copied.push(text); } } });
});
const last = (list) => page.evaluate((name) => window[name].at(-1), list);
let config = { relay: null, feedback: null, support: null };
await page.route("**/config.json", (route) => route.fulfill({ json: config }));
await page.reload();
await page.waitForSelector(".colophon");
await page.waitForTimeout(500);
assert.equal(await page.locator(".footer-links").count(), 0);
done("without an address in config.json, nothing shows");

config = { relay: null, feedback: { email: "owner@example.com", instagram: "some.owner" }, support: "https://ko-fi.com/test" };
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
await page.fill(".feedback textarea", "Too many cards & 100% slow?");
await page.tap(".feedback .btn.primary");
await page.waitForSelector(".address");
await page.waitForTimeout(300);
await shot(page, `feedback-${lang}-emailed`);
const mail = new URL(await last("opened"));
assert.equal(mail.protocol + mail.pathname, "mailto:owner@example.com");
assert.match(mail.searchParams.get("body"), /^Too many cards & 100% slow\?\r\n\r\n.+ · 3 .+ · .+$/);
assert.ok(!/Ana|Beto|Carla/.test(mail.href), "names never leave the phone");
assert.equal(await page.locator(".sheet .support").count(), 0, "no money talk after a complaint");
await page.locator(".sheet .btn.quiet").tap();
done("quitting early asks why, opens an email with everything in it, and doesn't ask for money");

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
await page.tap(".feedback .btn.plain");
await page.waitForSelector(".sheet .support");
await page.waitForTimeout(300);
await shot(page, `feedback-${lang}-thanks`);
assert.equal(await last("opened"), "https://www.instagram.com/some.owner/");
assert.match(await last("copied"), /^🤩 .+ · 3 /);
done("Instagram opens with the message copied, and a happy answer gets the donation link");

await page.locator(".sheet .btn.quiet").tap();
await page.locator(".view > .foot .btn.quiet").tap();
await page.tap(".footer-links button");
await page.evaluate(() => { window.locked = true; });
await page.fill(".feedback textarea", "Hello");
await page.tap(".feedback .btn.plain");
await page.waitForSelector(".sheet .btn.quiet");
assert.ok(!/copied|copiada|copiado/.test(await page.textContent(".sheet")), "it doesn't claim to have copied anything");
done("the link on the shelf works at any time, even where copying doesn't");

assert.deepEqual(page.errors, []);
await browser.close();
site.close();
console.log(`no problems · screenshots in ${SHOTS}`);
