import { L, addScore, go, names, range, sample, scoreBlock, shuffle } from "../kit.js";

const everyone = (s) => range(s.players.length);
const ROUNDS = 3;
const HAND = { 2: 10, 3: 9, 4: 8, 5: 7, 6: 6 };

// `n` is how many of each are in the box.
export const FOOD = {
  skewer1: { n: 8, big: "🍢", name: L("Skewer", "Espetinho", "Brocheta"), note: L("1 point", "1 ponto", "1 punto"), color: "#f6b26b" },
  skewer2: { n: 10, big: "🍢", name: L("Skewer", "Espetinho", "Brocheta"), note: L("2 points", "2 pontos", "2 puntos"), color: "#f6b26b" },
  skewer3: { n: 6, big: "🍢", name: L("Skewer", "Espetinho", "Brocheta"), note: L("3 points", "3 pontos", "3 puntos"), color: "#f6b26b" },
  sauce: { n: 8, big: "🌶️", name: L("Hot sauce", "Pimenta", "Picante"), note: L("Next 🍢 ×3", "Próximo 🍢 ×3", "Próxima 🍢 ×3"), color: "#f0705f" },
  dumpling: { n: 14, big: "🥟", name: L("Dumpling", "Pastel", "Empanadita"), note: L("1, 4, 9, 16", "1, 4, 9, 16", "1, 4, 9, 16"), color: "#f3dcae" },
  taco: { n: 16, big: "🌮", name: L("Taco", "Taco", "Taco"), note: L("2 = 5 points", "2 = 5 pontos", "2 = 5 puntos"), color: "#ffd45c" },
  pizza: { n: 16, big: "🍕", name: L("Pizza", "Pizza", "Pizza"), note: L("3 = 10 points", "3 = 10 pontos", "3 = 10 puntos"), color: "#ff9d7a" },
  lemonade1: { n: 10, big: "🍋", name: L("Lemonade", "Limonada", "Limonada"), note: L("Most = 6", "Quem tem mais = 6", "Quien más = 6"), color: "#c9e86b" },
  lemonade2: { n: 6, big: "🍋🍋", name: L("Lemonade", "Limonada", "Limonada"), note: L("Most = 6", "Quem tem mais = 6", "Quien más = 6"), color: "#c9e86b" },
  popcorn: { n: 10, big: "🍿", name: L("Popcorn", "Pipoca", "Palomitas"), note: L("1, or 4 if only you", "1, ou 4 se só você", "1, o 4 si solo tú"), color: "#f7a8c4" },
  dessert: { n: 10, big: "🍦", name: L("Ice cream", "Sorvete", "Helado"), note: L("Counts at the end", "Conta no fim", "Cuenta al final"), color: "#a9dcf5" },
};
const kindOf = (id) => id.split("-")[0];
const count = (tray, kind) => tray.filter((id) => kindOf(id) === kind).length;
const glasses = (tray) => count(tray, "lemonade1") + 2 * count(tray, "lemonade2");

// Points for one person's plate this round, given everyone else's. Ice cream waits.
export function platePoints(trays, seat) {
  const tray = trays[seat];
  const others = trays.filter((_tray, i) => i !== seat);
  let sauce = 0;
  let points = 0;
  for (const id of tray) {
    const kind = kindOf(id);
    if (kind === "sauce") sauce += 1;
    if (!kind.startsWith("skewer")) continue;
    points += Number(kind.at(-1)) * (sauce ? 3 : 1);
    if (sauce) sauce -= 1;
  }
  points += Math.min(count(tray, "dumpling"), 4) ** 2;
  points += Math.floor(count(tray, "taco") / 2) * 5 + Math.floor(count(tray, "pizza") / 3) * 10;
  points += count(tray, "popcorn") * (others.some((other) => count(other, "popcorn")) ? 1 : 4);
  const mine = glasses(tray);
  const more = new Set(others.map(glasses).filter((n) => n > mine)).size;
  if (mine) points += more === 0 ? 6 : more === 1 ? 3 : 0;
  return points;
}

export function dessertPoints(counts, seat) {
  const [most, least] = [Math.max(...counts), Math.min(...counts)];
  if (most === least) return 0;
  return counts[seat] === most ? 6 : counts[seat] === least ? -3 : 0;
}

function newRound(s) {
  s.round += 1;
  s.hands = everyone(s).map(() => s.box.splice(0, HAND[s.players.length]));
  Object.assign(s, { trays: everyone(s).map(() => []), picks: {}, gains: {} });
  go(s, "pick");
}

// Plates go one way, then the other.
const toward = (s, seat) => (seat + (s.round % 2 ? 1 : -1) + s.players.length) % s.players.length;
const tile = (id, extra) => { const { n: _n, ...food } = FOOD[kindOf(id)]; return { value: id, ...food, ...extra }; };
const menu = (tray) => tray.map((id) => (kindOf(id).startsWith("skewer") ? `🍢${kindOf(id).at(-1)}` : FOOD[kindOf(id)].big)).join(" ");

export default {
  id: "plate",
  name: L("Pass the Plate", "Passa o Prato", "Pasa el plato"),
  tagline: L("Take one snack and pass the rest along. Collect the right combinations before your neighbors do.", "Pegue um petisco e passe o resto adiante. Junte as combinações antes que alguém pegue o que você quer.", "Toma un antojito y pasa el resto. Junta las combinaciones antes de que alguien tome lo que quieres."),
  min: 2,
  max: 6,
  best: [3, 5],
  minutes: 15,
  phones: true,
  vibes: ["couples", "brain"],
  crowd: ["family"],
  how: [
    L("Everyone picks one snack at the same time and passes the rest to the next person.", "Todos escolhem um petisco ao mesmo tempo e passam o resto para a próxima pessoa.", "Todos eligen un antojito a la vez y pasan el resto a la siguiente persona."),
    L("Each snack scores its own way: tacos in pairs, pizza in threes, lemonade for whoever has most.", "Cada petisco pontua de um jeito: taco em dupla, pizza em trio, limonada para quem tiver mais.", "Cada antojito suma a su manera: tacos en pares, pizza en tríos, limonada para quien tenga más."),
    L("Three rounds. Ice cream only counts at the very end: most gets 6, fewest loses 3.", "São três rodadas. Sorvete só conta no fim: quem tiver mais ganha 6, quem tiver menos perde 3.", "Son tres rondas. El helado solo cuenta al final: quien tenga más gana 6, quien tenga menos pierde 3."),
  ],
  options: [],

  setup({ players, rng }) {
    const box = shuffle(Object.entries(FOOD).flatMap(([kind, { n }]) => range(n).map((i) => `${kind}-${i}`)), rng);
    const s = { players, box, round: 0, scores: players.map(() => 0), desserts: players.map(() => 0) };
    newRound(s);
    return s;
  },

  pending: () => [],
  idle: (s, seat, rng) => (s.phase === "pick" && !s.picks[seat] ? { type: "pick", value: sample(s.hands[seat], rng) } : null),

  finale: (s) => {
    const best = Math.max(...s.scores);
    return [
      { t: "fx", kind: "confetti" },
      { t: "eyebrow", text: L("The plates are empty", "Os pratos estão vazios", "Los platos están vacíos") },
      { t: "title", big: true, text: L("{who} ate best", "{who} comeu melhor", "{who} comió mejor", { who: names(s, everyone(s).filter((seat) => s.scores[seat] === best)) }) },
      { t: "podium", items: everyone(s).map((seat) => ({ seat, score: s.scores[seat] })).sort((a, b) => b.score - a.score) },
    ];
  },

  view(s, seat) {
    if (s.phase === "result") {
      const last = s.round === ROUNDS;
      return {
        tone: "color",
        blocks: [
          { t: "fx", kind: "win" },
          { t: "eyebrow", text: L("Round {a} of {b}", "Rodada {a} de {b}", "Ronda {a} de {b}", { a: s.round, b: ROUNDS }) },
          { t: "title", text: L("What everyone put together", "O que cada um montou", "Lo que armó cada quien") },
          { t: "answers", items: everyone(s).map((one) => ({ seat: one, text: L("+{p} · {m}", "+{p} · {m}", "+{p} · {m}", { m: menu(s.trays[one]), p: platePoints(s.trays, one) }) })) },
          ...(last ? [{ t: "note", text: L("Ice cream, all rounds: {x}", "Sorvetes em todas as rodadas: {x}", "Helados en todas las rondas: {x}", { x: everyone(s).map((one) => `${s.players[one].name} ${s.desserts[one]}`).join(", ") }) }] : []),
          scoreBlock(s),
          { t: "buttons", items: [{ label: last ? L("Final score", "Placar final", "Marcador final") : L("Next round", "Próxima rodada", "Siguiente ronda"), do: { type: "next" }, open: true, kind: "primary" }] },
        ],
      };
    }
    const plates = { t: "rules", open: true, title: L("On everyone's plate", "No prato de cada um", "En el plato de cada quien"), items: everyone(s).filter((one) => one !== seat).map((one) => L("{who}: {m}", "{who}: {m}", "{who}: {m}", { who: s.players[one].name, m: menu(s.trays[one]) || "–" })) };
    if (seat == null) return { steady: true, blocks: [{ t: "title", text: L("Everyone is choosing.", "Todo mundo está escolhendo.", "Todos están eligiendo.") }, plates] };
    const waiting = everyone(s).filter((one) => !s.picks[one]);
    return {
      steady: true,
      blocks: [
        { t: "eyebrow", text: L("Round {a} of {b} · the rest goes to {who}", "Rodada {a} de {b} · o resto vai para {who}", "Ronda {a} de {b} · el resto va para {who}", { a: s.round, b: ROUNDS, who: s.players[toward(s, seat)].name }) },
        { t: "tiles", do: "pick", by: seat, values: s.hands[seat], items: s.hands[seat].map((id) => tile(id, { on: s.picks[seat] === id })) },
        { t: "note", text: !s.picks[seat] ? L("Pick one.", "Escolha um.", "Elige uno.") : L("Waiting for {who}. You can still change your mind.", "Esperando {who}. Você ainda pode trocar.", "Esperando a {who}. Todavía puedes cambiar.", { who: names(s, waiting) }) },
        ...(s.trays[seat].length ? [{ t: "tiles", size: "s", label: L("Your plate · {p} points", "Seu prato · {p} pontos", "Tu plato · {p} puntos", { p: platePoints(s.trays, seat) }), items: s.trays[seat].map((id) => tile(id, { name: undefined, note: undefined, corner: kindOf(id).startsWith("skewer") ? kindOf(id).at(-1) : undefined })) }] : []),
        plates,
      ],
    };
  },

  act(s, action, { seat }) {
    if (action.type === "next") {
      if (s.round < ROUNDS) return newRound(s);
      s.over = true;
      s.step += 1;
      return;
    }
    // No go() while picking: the screen stays put, and a late tap names a card that has moved on.
    s.picks[seat] = action.value;
    if (everyone(s).some((one) => !s.picks[one])) return;
    const passed = [];
    for (const one of everyone(s)) {
      s.trays[one].push(s.picks[one]);
      passed[toward(s, one)] = s.hands[one].filter((id) => id !== s.picks[one]);
    }
    s.hands = passed;
    s.picks = {};
    if (s.hands[0].length) return;
    everyone(s).forEach((one) => { addScore(s, one, platePoints(s.trays, one)); s.desserts[one] += count(s.trays[one], "dessert"); });
    if (s.round === ROUNDS) everyone(s).forEach((one) => addScore(s, one, dessertPoints(s.desserts, one)));
    go(s, "result");
  },
};
