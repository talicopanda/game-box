import { readFile } from "node:fs/promises";
import { pendingSeats, secretFor, start, step, viewFor } from "../app/engine.js";

export const LANGS = ["en", "pt", "es"];

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const crew = (n) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, emoji: "🦊", color: i }));

export async function loadContent(game) {
  if (!game.content) return {};
  return JSON.parse(await readFile(new URL(`../content/${game.content}`, import.meta.url), "utf8"));
}

export async function table(game, n, { options, seed = 1, now = 1_000_000 } = {}) {
  const rng = seeded(seed);
  const content = await loadContent(game);
  const t = { game, content, rng, now, state: start(game, { players: crew(n), options, content, rng, now }) };
  t.view = (seat) => viewFor(game, t.state, seat);
  t.secret = (seat) => secretFor(game, t.state, seat);
  t.pending = () => pendingSeats(game, t.state);
  t.act = (seat, type, value, extra = {}) => {
    const before = t.state;
    t.state = step(game, t.state, { type, value }, { seat, host: seat == null, rng, now: t.now, ...extra });
    return t.state !== before;
  };
  return t;
}

// The parts of a shared screen that this seat is allowed to use.
export function mine(view, seat) {
  const may = (thing) => thing.open || thing.by === seat;
  return { blocks: view.blocks.map((block) => (block.t === "buttons" ? { ...block, items: block.items.filter(may) } : block)).filter((block) => (block.t === "buttons" ? block.items.length : block.do && may(block))) };
}

// Everything a screen lets someone do right now, as [type, value] pairs.
export function offers(view, rng) {
  const list = [];
  for (const block of view.blocks) {
    if (block.t === "buttons") block.items.forEach((item) => list.push([item.do.type, item.do.value]));
    if (!block.do || typeof block.do !== "string") continue;
    if (block.t === "pick") {
      const values = block.options.map((option) => option.value);
      if (block.atLeast) list.push([block.do, values.slice(0, block.atLeast + Math.floor(rng() * (values.length - block.atLeast + 1)))]);
      else if (block.many) list.push([block.do, values.sort(() => rng() - 0.5).slice(0, block.many)]);
      else list.push([block.do, values[Math.floor(rng() * values.length)]]);
    }
    if (block.t === "input") {
      const line = () => (block.mode === "number" ? String(Math.floor(rng() * 90)) : `typed-${Math.floor(rng() * 1e6)}`);
      list.push([block.do, block.lines ? Array.from({ length: block.lines }, line) : line()]);
    }
    if (block.t === "form") list.push([block.do, block.fields.map(() => (rng() < 0.8 ? `${"abcdefg"[Math.floor(rng() * 7)]}-${Math.floor(rng() * 4)}` : ""))]);
    if (block.t === "dial") list.push([block.do, Math.floor(rng() * 101)]);
    if (block.t === "order") list.push([block.do, block.items.map((item) => item.id).reverse()]);
    if (block.t === "timer") list.push([block.do, undefined]);
    if (block.t === "draw") {
      const point = () => Math.floor(rng() * 1001);
      list.push([block.do, Array.from({ length: block.one ? 1 : 3 }, () => ({ c: 1, p: Array.from({ length: 12 }, point) }))]);
    }
    if (block.t === "hand" && block.cards.length) {
      const move = block.moves[Math.floor(rng() * block.moves.length)];
      list.push([block.do, { move, cards: block.cards.slice(0, 1 + Math.floor(rng() * 2)), ...(move === "give" ? { to: block.give[0] } : {}) }]);
    }
    if (block.values?.length) list.push([block.do, block.values[Math.floor(rng() * block.values.length)]]);
  }
  return list;
}
