// Runs any game. A game is a module of pure functions over a serialisable state:
//
//   setup({ players, options, content, deck, rng, now }) -> state
//   pending(state)      -> seats that must act in private now ([] = public screen)
//   view(state, seat)   -> { blocks } for that seat; seat null = the shared screen
//   act(state, action, { seat, rng, now, lang })  mutates a private copy of the state
//   aside?(state, seat) -> blocks for people waiting on someone else
//   secret?(state, seat)-> blocks a player may peek at again later, or null
//   finale?(state)      -> blocks for the end screen (defaults to a podium)
//
// Games with a phone each also say how to go on when somebody leaves (see session.js):
//
//   waits?(state)       -> seats it can't go on without right now; the host may play an empty one
//   idle?(state, seat, rng) -> the action the app takes for an empty seat, or null for none.
//                          It goes straight to `act`, so it can be one that no screen offers.
//
// The engine never sends a state to a player, only views, and only accepts an action
// that the player's current view actually offers.
import { L, shuffle } from "./kit.js";

export function createDeck(items, { categories, levels, seen = [], rng = Math.random } = {}) {
  const wanted = (list, value) => !list?.length || value == null || list.includes(value);
  const allowed = items.filter((item) => wanted(categories, item.category) && wanted(levels, item.level));
  const pool = allowed.length ? allowed : items;
  const used = new Set(seen);
  const mixed = shuffle(pool, rng);
  return [...mixed.filter((item) => !used.has(item.id)), ...mixed.filter((item) => used.has(item.id))];
}

export function start(game, { players, options = {}, content = {}, seen, room = false, rng = Math.random, now = Date.now() }) {
  const settings = cleanOptions(game, options, players.length, room);
  const deck = content.items ? createDeck(content.items, { categories: settings.categories, levels: settings.levels, seen, rng }) : [];
  const roster = players.map(({ name, emoji, color }) => ({ name, emoji, color }));
  const state = game.setup({ players: roster, options: settings, content, deck, rng, now });
  return { step: 1, ...state, players: roster };
}

export function defaults(game, count, room = false) {
  const values = {};
  for (const option of game.options ?? []) {
    values[option.id] = typeof option.default === "function" ? option.default(count, room) : option.default;
  }
  return values;
}

// Options whose choices depend on the head count can become invalid when people come and go.
export function cleanOptions(game, options, count, room = false) {
  const base = defaults(game, count, room);
  const values = { ...base, ...options };
  for (const option of game.options ?? []) {
    if (!option.values) continue;
    const allowed = optionValues(option, count).map((entry) => entry.value);
    if (!allowed.includes(values[option.id])) values[option.id] = base[option.id];
  }
  return values;
}

export const optionValues = (option, count) => (typeof option.values === "function" ? option.values(count) : option.values ?? []);

export function pendingSeats(game, state) {
  return state.over ? [] : game.pending(state);
}

export const waitingSeats = (game, state) => (state.over ? [] : game.waits?.(state) ?? []);

// Can anyone at the table use everything this screen offers?
export const isOpen = (view) => view.blocks.flatMap((block) => (block.t === "buttons" ? block.items : block.do ? [block] : [])).every((thing) => thing.open);

export function viewFor(game, state, seat) {
  if (state.over) return { key: `${state.step}:over`, over: true, tone: "color", blocks: finalBlocks(game, state) };
  const pending = pendingSeats(game, state);
  if (pending.length && !pending.includes(seat)) {
    return {
      key: `${state.step}:wait`,
      waiting: pending,
      blocks: game.aside?.(state, seat) ?? [],
    };
  }
  const { sub = "", ...view } = game.view(state, seat);
  return { key: `${state.step}:${pending.length ? seat : "all"}:${sub}`, private: pending.length > 0, ...view };
}

// What a player may privately look at again. The shared screen never has one.
export function secretFor(game, state, seat) {
  return seat == null || state.over ? null : game.secret?.(state, seat) ?? null;
}

function finalBlocks(game, state) {
  const custom = game.finale?.(state);
  if (custom) return custom;
  const scored = state.scores?.some((score) => score > 0);
  return [
    { t: "eyebrow", text: L("That's a wrap", "Fim de jogo", "Fin del juego") },
    ...(scored
      ? [{ t: "podium", items: state.scores.map((score, seat) => ({ seat, score })).sort((a, b) => b.score - a.score) }, { t: "fx", kind: "confetti" }]
      : [{ t: "title", text: L("Good game, everyone.", "Foi bom, galera.", "Buena partida.") }]),
  ];
}

const typed = (line, max) => (typeof line === "string" || typeof line === "number" ? String(line).trim().slice(0, max) : "");
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Limits for a drawing, and for a single line of a shared one. The pad stops at the same
// numbers. Thirty full lines must fit in one message through the relay (128 KB).
export const INK = { strokes: 80, points: 1500, line: 400 };

function cleanStrokes(value, block) {
  if (!Array.isArray(value) || !value.length || value.length > (block.one ? 1 : INK.strokes)) return null;
  let points = 0;
  const strokes = [];
  for (const stroke of value) {
    const p = stroke?.p;
    if (!Array.isArray(p) || p.length < 2 || p.length % 2 || !p.every((n) => Number.isInteger(n) && n >= 0 && n <= 1000)) return null;
    points += p.length / 2;
    strokes.push({ c: block.one ? block.ink : Number.isInteger(stroke.c) && stroke.c >= 0 && stroke.c < 8 ? stroke.c : 0, p: [...p] });
  }
  return points <= (block.one ? INK.line : INK.points) ? strokes : null;
}

function cleanHand(value, block) {
  const { move, cards, to } = value ?? {};
  if (!block.moves.includes(move) || !Array.isArray(cards) || !cards.length || new Set(cards).size !== cards.length) return null;
  if (!cards.every((id) => block.cards.includes(id)) || (move === "give" && !block.give.includes(to))) return null;
  return move === "give" ? { move, cards: [...cards], to } : { move, cards: [...cards] };
}

// Which block of the view, if any, offers this action, and a cleaned-up copy of it.
export function authorise(view, action, { seat, host }) {
  const may = (thing) => view.private || host || thing.open || (thing.by != null && thing.by === seat);
  for (const block of view.blocks) {
    if (block.t === "buttons") {
      const hit = block.items.find((item) => item.do.type === action.type && same(item.do.value, action.value));
      if (hit && may(hit)) return { type: action.type, value: hit.do.value };
      continue;
    }
    if (block.do !== action.type || !may(block)) continue;
    const { value } = action;
    if (block.t === "pick") {
      const allowed = block.options.map((option) => option.value);
      if (block.atLeast) {
        if (Array.isArray(value) && value.length >= block.atLeast && new Set(value).size === value.length && value.every((v) => allowed.includes(v))) return { type: action.type, value: [...value] };
      } else if (!block.many) {
        if (allowed.includes(value)) return { type: action.type, value };
      } else if (Array.isArray(value) && value.length === block.many && new Set(value).size === value.length && value.every((v) => allowed.includes(v))) {
        return { type: action.type, value };
      }
    } else if (block.t === "input") {
      const lines = (Array.isArray(value) ? value : [value]).map((line) => typed(line, block.max));
      if (lines.length !== (block.lines ?? 1) || lines.some((line) => !line)) continue;
      if (block.mode === "number" && !lines.every((line) => /^-?\d+([.,]\d+)?$/.test(line))) continue;
      return { type: action.type, value: block.lines ? lines : lines[0] };
    } else if (block.t === "form") {
      // Unlike an input, some lines may still be empty.
      if (Array.isArray(value) && value.length === block.fields.length) return { type: action.type, value: value.map((line) => typed(line, block.max)) };
    } else if (block.t === "dial") {
      if (Number.isFinite(value)) return { type: action.type, value: Math.min(100, Math.max(0, Math.round(value))) };
    } else if (block.t === "order") {
      const ids = block.items.map((item) => item.id);
      if (Array.isArray(value) && value.length === ids.length && value.every((id) => ids.includes(id)) && same([...value].sort(), [...ids].sort())) return { type: action.type, value };
    } else if (block.t === "timer") {
      return { type: action.type };
    } else if (block.t === "draw" || block.t === "hand") {
      const clean = block.t === "draw" ? cleanStrokes(value, block) : cleanHand(value, block);
      if (clean) return { type: action.type, value: clean };
    } else if (block.values?.includes(value)) {
      // Any other block lists exactly what it accepts.
      return { type: action.type, value };
    }
  }
  return null;
}

// `lang` is the language of the phone running the game, for the rare text that everyone must
// read in the same one. Returns the next state, or the same object when the action is stale or not allowed.
export function step(game, state, action, { seat = null, host = false, key, rng = Math.random, now = Date.now(), lang = "en" } = {}) {
  if (action?.type === "finish" && host && !state.over) {
    return { ...state, over: true, step: state.step + 1 };
  }
  if (state.over) return state;
  // Typing or talking, switched from the menu in the middle of a game.
  if (action?.type === "aloud" && host && game.aloud) {
    const next = structuredClone(state);
    next.aloud = !next.aloud;
    game.aloud(next, { rng, now });
    return next;
  }
  const view = viewFor(game, state, seat);
  if (view.waiting || (key != null && key !== view.key)) return state;
  const clean = authorise(view, action ?? {}, { seat, host });
  if (!clean) return state;
  const next = structuredClone(state);
  game.act(next, clean, { seat, rng, now, lang });
  return next;
}

// The app's own move for a seat nobody is holding, or the same object when it has none to make.
export function idleStep(game, state, seat, { rng = Math.random, now = Date.now() } = {}) {
  const action = state.over ? null : game.idle?.(state, seat, rng);
  if (!action) return state;
  const next = structuredClone(state);
  game.act(next, action, { seat, rng, now });
  return next;
}
