import { L, go, names, range, shuffle } from "../kit.js";

const everyone = (s) => range(s.players.length);
// How far there is to go, how many lives and how many cards each, by head count.
export const LEVELS = { 2: 12, 3: 10, 4: 8, 5: 6, 6: 6, 7: 5, 8: 5 };
const LIVES = { 2: 2, 3: 3, 4: 4, 5: 4, 6: 5, 7: 5, 8: 5 };
const BONUS = { 2: "peek", 3: "life", 5: "peek", 6: "life", 8: "peek", 9: "life" }; // for finishing that level

const holding = (s) => everyone(s).filter((seat) => s.hands[seat].length);
const lowest = (s, seat) => s.hands[seat][0];

function deal(s, rng) {
  const deck = shuffle(range(100).map((i) => i + 1), rng);
  s.hands = everyone(s).map(() => deck.splice(0, s.level).sort((a, b) => a - b));
  Object.assign(s, { ready: {}, wants: {}, top: null, slip: null });
  go(s, "ready");
}

function finish(s, won) {
  s.won = won;
  s.over = true;
  s.step += 1;
}

// A level ends the moment the last card is down.
function levelDone(s) {
  if (s.level === s.goal) return finish(s, true);
  s.bonus = BONUS[s.level] ?? null;
  if (s.bonus === "life") s.lives += 1;
  if (s.bonus === "peek") s.peeks += 1;
  go(s, "done");
}

const card = (n, extra) => ({ value: n, big: String(n), ...extra });
const status = (s) => ({ t: "hearts", n: s.lives, of: Math.max(s.lives, s.most), text: L("Level {a} of {b} · 👀 {p}", "Nível {a} de {b} · 👀 {p}", "Nivel {a} de {b} · 👀 {p}", { a: s.level, b: s.goal, p: s.peeks }) });
const left = (s) => ({ t: "people", items: everyone(s).map((seat) => ({ seat, note: String(s.hands[seat].length), out: !s.hands[seat].length })) });

export default {
  id: "quiet",
  name: L("Not a Word", "Nem um Pio", "Ni una palabra"),
  tagline: L("Play your numbers in order, lowest first, as a team. No talking and no signs: sense when it's your turn.", "Joguem os números em ordem, do menor para o maior. Sem falar e sem sinais: é preciso sentir a hora certa.", "Jueguen los números en orden, de menor a mayor. Sin hablar y sin señas: hay que sentir el momento."),
  min: 2,
  max: 8,
  best: [2, 5],
  minutes: 15,
  phones: true,
  vibes: ["couples", "team"],
  crowd: ["family", "new"],
  how: [
    L("Everyone holds secret numbers from 1 to 100. One card each at level 1, two at level 2, and so on.", "Cada um tem números secretos de 1 a 100. Uma carta no nível 1, duas no nível 2, e assim por diante.", "Cada quien tiene números secretos del 1 al 100. Una carta en el nivel 1, dos en el nivel 2, y así sucesivamente."),
    L("Together, play them all from lowest to highest. No turns, no talking. Wait for the right moment.", "Juntos, joguem todas do menor para o maior. Sem vez e sem falar. Espere o momento certo.", "Entre todos, jueguen todas de menor a mayor. Sin turnos y sin hablar. Espera el momento justo."),
    L("If someone had a lower card, you lose a life. If you all agree, a peek throws out everyone's lowest.", "Se alguém tinha uma menor, vocês perdem uma vida. Se todos concordarem, 👀 descarta a menor de cada um.", "Si alguien tenía una menor, pierden una vida. Si todos aceptan, 👀 descarta la menor de cada quien."),
  ],
  options: [{
    id: "length", label: L("How far", "Até onde", "Hasta dónde"), default: "short",
    values: (n) => [
      { value: "short", label: L("Quick", "Rápido", "Rápido"), note: L("{n} levels.", "{n} níveis.", "{n} niveles.", { n: Math.min(5, LEVELS[n]) }) },
      { value: "full", label: L("All the levels", "Todos os níveis", "Todos los niveles"), note: L("{n} levels. Very hard.", "{n} níveis. Muito difícil.", "{n} niveles. Muy difícil.", { n: LEVELS[n] }) },
    ],
  }],

  setup({ players, options, rng }) {
    const n = players.length;
    const s = { players, level: 1, goal: options.length === "full" ? LEVELS[n] : Math.min(5, LEVELS[n]), lives: LIVES[n], most: LIVES[n], peeks: 1, bonus: null };
    deal(s, rng);
    return s;
  },

  pending: () => [],
  // An empty seat's cards go down by themselves at the right moment, so they never cost a life.
  idle(s, seat) {
    if (s.phase === "ready") return s.ready[seat] ? null : { type: "ready" };
    if (s.phase !== "live" || !s.hands[seat].length) return null;
    if (lowest(s, seat) === Math.min(...s.hands.flat())) return { type: "play", value: lowest(s, seat) };
    return s.peeks && !s.wants[seat] && Object.values(s.wants).some(Boolean) ? { type: "peek" } : null;
  },

  finale: (s) => [
    { t: "fx", kind: s.won ? "confetti" : s.lives ? "win" : "boom" },
    { t: "eyebrow", text: s.won ? L("All {n} levels", "Todos os {n} níveis", "Los {n} niveles", { n: s.goal }) : s.lives ? L("You stopped with lives left", "Vocês pararam com vidas sobrando", "Pararon con vidas de sobra") : L("Out of lives", "Acabaram as vidas", "Se acabaron las vidas") },
    { t: "title", big: true, text: s.won ? L("You finished every level", "Vocês completaram todos os níveis", "Completaron todos los niveles") : L("You reached level {n}", "Vocês chegaram ao nível {n}", "Llegaron al nivel {n}", { n: s.level }) },
    { t: "text", text: L("You can talk again now.", "Agora vocês já podem falar.", "Ya pueden hablar.") },
  ],

  view(s, seat) {
    const mine = seat == null ? null : s.hands[seat];
    switch (s.phase) {
      case "ready":
        return {
          steady: true,
          blocks: [
            status(s),
            { t: "title", big: true, text: L("Level {n}", "Nível {n}", "Nivel {n}", { n: s.level }) },
            ...(mine ? [{ t: "tiles", label: L("Your cards", "Suas cartas", "Tus cartas"), size: "m", items: mine.map((n) => card(n)) }] : []),
            { t: "text", text: L("Take a breath together. Once everyone is ready, no more talking.", "Respirem juntos. Quando todos estiverem prontos, ninguém fala mais.", "Respiren juntos. Cuando todos estén listos, nadie habla más.") },
            ...(mine && !s.ready[seat] ? [{ t: "buttons", items: [{ label: L("I'm ready", "Tudo pronto", "Todo listo"), do: { type: "ready" }, by: seat, kind: "primary" }] }]
              : [{ t: "note", text: L("Waiting for {who}.", "Esperando {who}.", "Esperando a {who}.", { who: names(s, everyone(s).filter((one) => !s.ready[one])) }) }]),
          ],
        };
      case "live": {
        const wanting = holding(s).filter((one) => s.wants[one]);
        return {
          steady: true,
          blocks: [
            status(s),
            { t: "tiles", size: "l", pulse: true, items: [s.top == null ? { value: "none", big: "·", dim: true } : card(s.top)] },
            left(s),
            ...(mine?.length ? [
              { t: "tiles", label: L("Your cards", "Suas cartas", "Tus cartas"), size: "m", items: mine.map((n, i) => card(n, { on: i === 0 })) },
              ...(wanting.length ? [{ t: "note", text: L("👀 {a} of {b} want to peek.", "👀 {a} de {b} querem usar.", "👀 {a} de {b} quieren usarlo.", { a: wanting.length, b: holding(s).length }) }] : []),
              { t: "buttons", items: [
                { label: L("Play {n}", "Jogar {n}", "Jugar {n}", { n: mine[0] }), do: { type: "play", value: mine[0] }, by: seat, kind: "primary" },
                ...(s.peeks ? [{ label: s.wants[seat] ? L("Cancel", "Cancelar", "Cancelar") : L("👀 Drop everyone's lowest", "👀 Descartar as menores", "👀 Descartar las menores"), do: { type: "peek" }, by: seat, kind: "quiet" }] : []),
              ] },
            ] : [{ t: "text", text: L("You're out of cards. Keep quiet and don't react.", "Suas cartas acabaram. Fique em silêncio e não reaja.", "Se te acabaron las cartas. Guarda silencio y no reacciones.") }]),
          ],
        };
      }
      case "oops":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "boom" },
            status(s),
            { t: "title", big: true, text: L("Too soon", "Cedo demais", "Demasiado pronto") },
            { t: "text", text: L("{who} played **{n}**, but these were still in hand:", "{who} jogou **{n}**, mas ainda faltavam estas:", "{who} jugó **{n}**, pero todavía faltaban estas:", { who: s.players[s.slip.seat].name, n: s.slip.n }) },
            { t: "answers", items: s.slip.lower.map(({ seat: one, cards }) => ({ seat: one, text: cards.join(", ") })) },
            { t: "buttons", items: [{ label: L("Continue", "Continuar", "Continuar"), do: { type: "on" }, open: true, kind: "primary" }] },
          ],
        };
      case "peeked":
        return {
          blocks: [
            { t: "eyebrow", text: L("Everyone's lowest is out", "A menor de cada um saiu", "Salió la menor de cada quien") },
            { t: "answers", items: s.slip.lower.map(({ seat: one, cards }) => ({ seat: one, text: cards.join(", ") })) },
            { t: "buttons", items: [{ label: L("Continue", "Continuar", "Continuar"), do: { type: "on" }, open: true, kind: "primary" }] },
          ],
        };
      case "done":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "win" },
            status(s),
            { t: "title", big: true, text: L("Level {n} done", "Nível {n} completo", "Nivel {n} completo", { n: s.level }) },
            ...(s.bonus ? [{ t: "note", text: s.bonus === "life" ? L("You earned a life. ♥", "Vocês ganharam uma vida. ♥", "Ganaron una vida. ♥") : L("You earned a peek. 👀", "Vocês ganharam um 👀.", "Ganaron un 👀.") }] : []),
            { t: "buttons", items: [{ label: L("Next: {n} cards each", "Agora, {n} cartas cada", "Ahora, {n} cartas cada quien", { n: s.level + 1 }), do: { type: "next" }, open: true, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "ready":
        s.ready[seat] = true;
        if (everyone(s).every((one) => s.ready[one])) go(s, "live");
        return;
      // No go() here: two people may play within the same instant, and both should count.
      case "play": {
        const n = action.value;
        s.wants = {};
        const lower = everyone(s).filter((one) => one !== seat).map((one) => ({ seat: one, cards: s.hands[one].filter((other) => other < n) })).filter(({ cards }) => cards.length);
        s.hands = s.hands.map((hand) => hand.filter((other) => other > n));
        s.top = n;
        if (!lower.length) return holding(s).length ? undefined : levelDone(s);
        s.slip = { seat, n, lower };
        s.lives -= 1;
        return s.lives ? go(s, "oops") : finish(s, false);
      }
      case "peek":
        s.wants[seat] = !s.wants[seat];
        if (!holding(s).every((one) => s.wants[one])) return;
        s.slip = { lower: holding(s).map((one) => ({ seat: one, cards: [lowest(s, one)] })) };
        s.hands = s.hands.map((hand) => hand.slice(1));
        s.peeks -= 1;
        s.wants = {};
        return go(s, "peeked");
      case "on":
        return holding(s).length ? go(s, "live") : levelDone(s);
      case "next":
        s.level += 1;
        return deal(s, rng);
    }
  },
};
