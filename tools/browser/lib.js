// Shared helpers for the browser checks. Starts its own web server on a free port.
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, devices, webkit } from "playwright";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const SHOTS = fileURLToPath(new URL("./shots/", import.meta.url));
mkdirSync(SHOTS, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };

export async function serve() {
  const server = createServer(async (req, res) => {
    let path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (path.endsWith("/")) path += "index.html";
    try {
      const body = await readFile(join(ROOT, path));
      res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => { server.close(); server.closeAllConnections(); } };
}

// --name value pairs from the command line, over the given defaults.
export function args(defaults) {
  const values = { ...defaults };
  process.argv.slice(2).forEach((arg, i, all) => { if (arg.startsWith("--")) values[arg.slice(2)] = all[i + 1]?.startsWith("--") || all[i + 1] == null ? true : all[i + 1]; });
  return values;
}

// "chrome" is the installed Google Chrome; the other two are Playwright's own downloads.
export const launch = (engine) => (engine === "webkit" ? webkit.launch() : chromium.launch(engine === "chrome" ? { channel: "chrome" } : {}));

const NAMES = ["Ana", "Beto", "Carla", "Dudu", "Elisa", "Fábio", "Gabi", "Hugo"];
const FACES = ["🦊", "🐸", "🐙", "🦁", "🐼", "🦉", "🐯", "🦄"];

// Opens the site as a fresh phone with `n` players already added.
// Press things with page.tap, not page.click: it is what phones do, and Playwright's
// WebKit sometimes ignores mouse clicks completely on a Mac, even on a blank page.
export async function phone(browser, url, { n = 0, lang = "en", device = "iPhone 13", hash = "" } = {}) {
  const context = await browser.newContext({ ...devices[device] });
  await context.addInitScript(([crew, lang]) => {
    addEventListener("securitypolicyviolation", (event) => console.error(`Game Box: blocked ${event.violatedDirective} ${event.blockedURI}`));
    if (sessionStorage.ready) return;
    sessionStorage.ready = 1;
    localStorage.setItem("gamebox.crew", JSON.stringify(crew));
    localStorage.setItem("gamebox.prefs", JSON.stringify({ lang, sound: false }));
  }, [NAMES.slice(0, n).map((name, i) => ({ name, emoji: FACES[i], color: i })), lang]);
  const page = await context.newPage();
  page.errors = [];
  // Tap like a person: the site ignores a different button within 300 ms, as a slip of the finger.
  const tap = page.tap.bind(page);
  page.tap = async (...what) => { await tap(...what); await page.waitForTimeout(320); };
  page.on("pageerror", (error) => {
    // Playwright's own click probe trips over moving elements in WebKit. Not our bug.
    if (!/elementsFromPoint/.test(error.stack)) page.errors.push(error.message);
  });
  // Things the page's policy blocked, and room messages it couldn't handle. In WebKit,
  // Playwright adds a <style> of its own for every screenshot, which the policy blocks too.
  const own = "Game Box: blocked style-src-elem inline";
  let snapped = false;
  if (browser.browserType().name() === "webkit") {
    const screenshot = page.screenshot.bind(page);
    page.screenshot = (...how) => { snapped = true; return screenshot(...how); };
  }
  page.on("console", (message) => { if (message.type() === "error" && message.text().startsWith("Game Box:") && !(snapped && message.text() === own)) page.errors.push(message.text()); });
  await page.goto(`${url}?nosw${hash}`);
  await page.waitForSelector("main");
  return page;
}

// Draws a few lines on the pad with one finger.
export async function scribble(page) {
  const box = await page.locator(".paper.live").boundingBox();
  const spot = () => [box.x + box.width * (0.1 + Math.random() * 0.8), box.y + box.height * (0.1 + Math.random() * 0.8)];
  for (let line = 0; line < 4; line++) {
    await page.mouse.move(...spot());
    await page.mouse.down();
    await page.mouse.move(...spot(), { steps: 8 });
    await page.mouse.move(...spot(), { steps: 8 });
    await page.mouse.up();
  }
}

// Opens a room on one phone and brings the others in. Returns the host and the guests.
export async function openRoom(browser, url, { host = "Hana", guests = ["Gil", "Gus"], lang = () => "en", device, on = () => browser } = {}) {
  const enter = async (page, name) => { await page.fill(".me-form input", name); await page.tap(".me-form .btn"); };
  const first = await phone(on(host), url, { device, lang: lang(host) });
  await go(first, "#/room");
  await enter(first, host);
  await first.waitForSelector(".room-badge", { timeout: 20000 });
  const code = await first.textContent(".room-badge strong");
  const others = [];
  for (const name of guests) {
    const guest = await phone(on(name), url, { hash: `#/join/${code}`, lang: lang(name), device });
    await enter(guest, name);
    await guest.waitForSelector(".you-are-in", { timeout: 30000 });
    others.push(guest);
  }
  return { host: first, guests: others, code };
}

// A drawing pad can't be scrolled with the finger that draws, so all of it must be in view.
export const padFits = (page) => page.evaluate(() => {
  scrollTo(0, 0);
  const pad = document.querySelector(".paper.live")?.getBoundingClientRect();
  if (!pad) return true;
  const foot = document.querySelector(".draw .foot .btn").getBoundingClientRect();
  const inks = document.querySelector(".inks")?.getBoundingClientRect();
  return pad.bottom <= foot.top && (!inks || inks.bottom <= foot.top + 4);
});

export const go = (page, hash) => page.evaluate((next) => { location.hash = next; }, hash);
export const shot = (page, name) => page.screenshot({ path: `${SHOTS}${name}.png` });
