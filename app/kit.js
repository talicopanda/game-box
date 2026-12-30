// Small helpers shared by every game. Everything here is pure.

// All copy is { en, pt, es }, resolved on the device that shows it, so people
// in the same room can each read the game in their own language.
export function L(en, pt, es, vars) {
  if (!vars) return { en, pt, es };
  const fill = (template, lang) =>
    template.replace(/\{(\w+)\}/g, (match, key) => {
      const value = vars[key];
      if (value == null) return match;
      return typeof value === "object" ? value[lang] ?? value.en : String(value);
    });
  return { en: fill(en, "en"), pt: fill(pt, "pt"), es: fill(es, "es") };
}

// Card difficulty. Items in a content file carry the number as `level`.
export const LEVELS = [
  { id: 1, name: L("Easy", "Fácil", "Fácil") },
  { id: 2, name: L("Medium", "Médio", "Medio") },
  { id: 3, name: L("Hard", "Difícil", "Difícil") },
];
export const levelName = (item) => LEVELS.find((level) => level.id === item.level).name;

export function names(state, seats) {
  const list = seats.map((seat) => state.players[seat].name);
  if (list.length < 2) return L(list[0] ?? "", list[0] ?? "", list[0] ?? "");
  const head = list.slice(0, -1).join(", ");
  const last = list[list.length - 1];
  const y = /^h?[ií](?!e)/i.test(last) ? "e" : "y"; // "Ana e Inés"
  return L(`${head} and ${last}`, `${head} e ${last}`, `${head} ${y} ${last}`);
}

export function shuffle(items, rng = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const range = (n) => Array.from({ length: n }, (_, i) => i);
export const sample = (items, rng = Math.random) => items[Math.floor(rng() * items.length)];

// Every phase change bumps `step`, which identifies the screen. Actions carry the
// step they were made on, so a late or doubled tap can never hit the next screen.
export function go(state, phase) {
  state.phase = phase;
  state.step = (state.step ?? 0) + 1;
}

export function draw(state) {
  if (state.pos >= state.deck.length) state.pos = 0;
  return state.deck[state.pos++];
}

export function tally(votes) {
  const counts = new Map();
  for (const vote of votes) if (vote != null) counts.set(vote, (counts.get(vote) ?? 0) + 1);
  return counts;
}

export function leaders(counts) {
  const top = Math.max(0, ...counts.values());
  return [...counts].filter(([, count]) => count === top && top > 0).map(([key]) => key);
}

// "Play out loud": the option for games where people would otherwise type. The engine flips
// `state.aloud` when the host switches in the menu, then calls the game's `aloud(s)`.
export const aloudOption = (note) => ({ id: "aloud", type: "toggle", label: L("Play out loud", "Jogar em voz alta", "Jugar en voz alta"), note, default: false });

// Private "everyone answers" phases: who is still missing an entry.
export const missing = (entries, seats) => seats.filter((seat) => entries[seat] == null);

export function seatOptions(state, seats) {
  return seats.map((seat) => ({ value: seat, seat }));
}

export function addScore(state, seat, points) {
  state.scores[seat] += points;
  state.gains[seat] = (state.gains[seat] ?? 0) + points;
}

export function scoreBlock(state) {
  return {
    t: "scores",
    items: range(state.players.length)
      .map((seat) => ({ seat, score: state.scores[seat], delta: state.gains?.[seat] ?? 0 }))
      .sort((a, b) => b.score - a.score),
  };
}

export const ORDINAL = [L("first", "primeiro", "primero"), L("second", "segundo", "segundo"), L("third", "terceiro", "tercero")];
