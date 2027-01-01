// Keeps the guides honest: whoever picks this up next will trust them.
import test from "node:test";
import assert from "node:assert/strict";
import { access, readdir, readFile } from "node:fs/promises";
import { GAMES } from "../app/games/index.js";
import { offers, table } from "./helpers.js";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const GUIDES = ["AGENTS.md", "README.md", "docs/ADDING-A-GAME.md", "docs/ARCHITECTURE.md", "docs/DECISIONS.md", "docs/VOICE.md"];

test("the example game in the guide runs exactly as written", async () => {
  const [, code] = (await read("docs/ADDING-A-GAME.md")).match(/```js\n([\s\S]*?)```/);
  const source = code.replace('"../kit.js"', JSON.stringify(new URL("app/kit.js", root).href));
  const { default: game } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
  for (let n = game.min; n <= game.max; n++) {
    const t = await table(game, n, { seed: n });
    for (let i = 0; i < 100; i++) {
      const [seat = null] = t.pending();
      const moves = offers(t.view(seat), t.rng);
      assert.ok(t.act(seat, ...moves[Math.floor(t.rng() * moves.length)]));
    }
    assert.ok(t.state.round > 5);
  }
});

test("every block is documented, and every documented block exists", async () => {
  const views = (await read("app/ui/blocks.js")).match(/const VIEWS = \{[\s\S]*?\n\};/)[0];
  const drawn = [...views.matchAll(/^ {2}"?([a-z-]+)"?: /gm), ...views.match(/^ {2}card: .*$/m)[0].matchAll(/([a-z]+): [A-Z]/g)].map(([, name]) => name);
  const guide = (await read("docs/ADDING-A-GAME.md")).split("## Blocks")[1];
  const documented = [...guide.matchAll(/^\| `([a-z-]+)` \|/gm)].map(([, name]) => name).filter((name) => name !== "t");
  assert.deepEqual([...new Set(documented)].sort(), [...new Set(drawn)].sort());
});

test("every game is in the README and has a cover and colours", async () => {
  const readme = await read("README.md");
  const art = await read("app/ui/art.js");
  for (const game of GAMES) {
    assert.ok(readme.includes(`| ${game.name.en} |`), `README is missing ${game.name.en}`);
    assert.match(art, new RegExp(`^  ${game.id}: \\{ bg:`, "m"), `${game.id} has no colours`);
    assert.match(art, new RegExp(`^  ${game.id}: html`, "m"), `${game.id} has no cover`);
  }
  assert.ok((await read("AGENTS.md")).includes(`${GAMES.length} social games`), "AGENTS.md has the wrong number of games");
});

test("the architecture guide lists every storage key", async () => {
  const guide = await read("docs/ARCHITECTURE.md");
  const folders = ["app", "app/ui", "app/net"];
  const files = (await Promise.all(folders.map(async (dir) => (await readdir(new URL(`${dir}/`, root))).filter((f) => f.endsWith(".js")).map((f) => `${dir}/${f}`)))).flat();
  const source = (await Promise.all(files.map(read))).join("\n");
  const keys = new Set([...source.matchAll(/store\.(?:get|set)\("(\w+)"/g)].map(([, key]) => key));
  assert.ok(keys.size > 5);
  for (const key of keys) assert.ok(guide.includes(`| \`${key}\` |`), `storage key "${key}" isn't documented`);
});

test("menus and buttons are written in all three languages", async () => {
  const text = "(?:\"(?:[^\"\\\\]|\\\\.)*\"|`[^`]*`)";
  const complete = new RegExp(`(?<![\\w$.])_\\((?:${text}, ${text}, ${text}|\\.\\.\\.NAMES\\[suit\\])\\)`, "g");
  for (const file of ["app/main.js", ...(await readdir(new URL("app/ui/", root))).map((name) => `app/ui/${name}`)]) {
    const source = await read(file);
    assert.equal((source.match(complete) ?? []).length, (source.match(/(?<![\w$.])_\(/g) ?? []).length, `${file} has text without all of English, Portuguese and Spanish`);
  }
});

// Words that give away the wrong side of the ocean. See docs/VOICE.md.
test("the copy is American, Brazilian and Latin American", async () => {
  const wrong = {
    en: /\b(\w*colour\w*|favourite|neighbours?|queue|advert|holidays|mum|biscuit|flatmate|telly|whilst|grey|theatre|centre|towards|(?:organ|real|apolog|recogn)ise[ds]?)\b/i,
    pt: /(?<!\p{L})(isto|telemóvel|ecrã|autocarro|pequeno-almoço|frigorífico|casa de banho|equipa|comboio)(?!\p{L})/iu,
    es: /(?<!\p{L})(vosotros|vuestr[oa]s?|ordenador|móvil|zumo|patatas|coger|guay|enfadad[oa]s?)(?!\p{L})/iu,
  };
  const check = (value, where) => {
    if (!value || typeof value !== "object") return;
    for (const lang of Object.keys(wrong)) if (typeof value[lang] === "string") assert.doesNotMatch(value[lang], wrong[lang], where);
    Object.entries(value).forEach(([key, item]) => check(item, `${where}.${key}`));
  };
  for (const file of await readdir(new URL("content/", root))) check(JSON.parse(await read(`content/${file}`)), file);
  for (const game of GAMES) check(game, game.id);
});

// The app's own text is plain; only the cards in content/ may be casual. See docs/VOICE.md.
test("buttons, rules and status lines stay out of slang and technology", async () => {
  const files = (await Promise.all(["app", "app/games", "app/ui"].map(async (dir) => (await readdir(new URL(`${dir}/`, root))).filter((name) => name.endsWith(".js")).map((name) => `${dir}/${name}`)))).flat();
  for (const file of files) {
    const one = "(?:\"(?:[^\"\\\\]|\\\\.)*\"|`[^`]*`)";
    const text = [...(await read(file)).matchAll(new RegExp(`(?<![\\w$.])(?:L|_)\\(${one}, ${one}, ${one}`, "g"))].map(([all]) => all).join("\n");
    assert.doesNotMatch(text, /(?<!\p{L})(pra|pras|pro|pros|tá|tô|galera|PeerJS|WebRTC|Cloudflare|Google)(?!\p{L})/iu, file);
  }
});

test("the page may talk to everything config.json points to, and runs nothing from elsewhere", async () => {
  const [, policy] = (await read("index.html")).match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  const rules = Object.fromEntries(policy.split(";").map((rule) => rule.trim().split(/\s+/)).map(([name, ...values]) => [name, values]));
  assert.deepEqual([rules["default-src"], rules["script-src"], rules["style-src"]], [["'none'"], ["'self'"], ["'self'"]]);
  const { relay } = JSON.parse(await read("config.json"));
  for (const url of [relay !== "self" && relay].filter(Boolean)) assert.ok(rules["connect-src"].includes(new URL(url).origin), `add ${url} to connect-src in index.html`);
});

test("paths and links in the guides exist", async () => {
  for (const guide of GUIDES) {
    const text = await read(guide);
    const links = [...text.matchAll(/\]\((?!https?:|#)([^)#]+)/g)].map(([, path]) => new URL(path, new URL(guide, root)));
    const paths = [...text.matchAll(/`((?:app|content|docs|server|tests|tools|vendor)\/[\w./-]+\.(?:js|json|md|css))`/g)].map(([, path]) => new URL(path, root));
    for (const url of [...links, ...paths]) await assert.doesNotReject(access(url), `${guide} points to ${url.pathname}`);
  }
});
