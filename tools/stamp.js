// Lists every file the app needs offline and stamps sw.js with a hash of their
// contents. Run it (npm run stamp) before committing any change to the app.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const FOLDERS = ["app", "content", "icons", "vendor"];
const SKIP = /README|LICENSE/;

async function walk(dir) {
  const entries = await readdir(new URL(`${dir}/`, root), { withFileTypes: true });
  const lists = await Promise.all(entries.map((entry) => (entry.isDirectory() ? walk(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`])));
  return lists.flat();
}

export async function stamped() {
  const found = (await Promise.all(FOLDERS.map(walk))).flat().filter((file) => !SKIP.test(file) && !file.endsWith(".DS_Store")).sort();
  const files = ["index.html", "favicon.svg", "manifest.webmanifest", ...found];
  const source = await readFile(new URL("sw.js", root), "utf8");
  const hash = createHash("sha256");
  // The worker's own logic counts too, minus the two lines we are about to write.
  const bare = source.replace(/const VERSION = ".*";/, "").replace(/const FILES = \[[^\]]*\];/, "");
  hash.update(bare);
  for (const file of files) hash.update(file).update(await readFile(new URL(file, root)));
  const list = ["./", ...files].map((file) => `  "${file}",\n`).join("");
  return {
    source,
    next: source.replace(/const VERSION = ".*";/, `const VERSION = "${hash.digest("hex").slice(0, 12)}";`).replace(/const FILES = \[[^\]]*\];/, `const FILES = [\n${list}];`),
  };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const { source, next } = await stamped();
  if (source !== next) await writeFile(new URL("sw.js", root), next);
  console.log(source === next ? "sw.js is already up to date" : "sw.js stamped");
}
