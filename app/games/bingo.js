import { L, addScore, go, range, scoreBlock, shuffle } from "../kit.js";

const everyone = (s) => range(s.players.length);
const BALLS = 75;
const FREE = 12; // the middle of a 5×5 card
const REST = 3; // balls you sit out after a false alarm
const GAPS = { slow: 9000, fast: 5000 };
const EARLY = 1000; // how early a phone's clock may call the next ball

export const lines = (size) => [
  ...range(size).map((row) => range(size).map((i) => row * size + i)),
  ...range(size).map((col) => range(size).map((i) => i * size + col)),
  range(size).map((i) => i * (size + 1)),
  range(size).map((i) => (i + 1) * (size - 1)),
];

// Five columns, each with numbers from its own fifteen, like a real card.
function numbers(rng) {
  const columns = range(5).map((col) => shuffle(range(15).map((i) => col * 15 + i + 1), rng).slice(0, 5).sort((a, b) => a - b));
  return range(25).map((at) => (at === FREE ? 0 : columns[at % 5][Math.floor(at / 5)]));
}

function deal(s, rng, now) {
  s.round += 1;
  s.gains = {};
  // Everyone gets different things to spot, from the same pool so they overlap.
  s.cards = everyone(s).map(() => (s.mode === "night" ? shuffle(range(s.deck.length), rng).slice(0, 9) : numbers(rng)));
  s.marks = everyone(s).map(() => (s.mode === "night" ? [] : [FREE]));
  s.balls = shuffle(range(BALLS).map((i) => i + 1), rng);
  Object.assign(s, { out: 0, news: null, rest: {} });
  s.endsAt = now + GAPS.slow;
  go(s, "play");
}

const called = (s) => s.balls.slice(0, s.out);
export const complete = (s, seat) => {
  const has = (at) => s.marks[seat].includes(at);
  return s.mode === "night" || s.goal === "full" ? s.cards[seat].every((_cell, at) => has(at)) : lines(5).some((line) => line.every(has));
};
const resting = (s, seat) => s.out < BALLS && s.out < (s.rest[seat] ?? 0);
const column = (ball) => "BINGO"[Math.floor((ball - 1) / 15)];

export default {
  id: "bingo",
  name: L("Bingo", "Bingo", "Bingo"),
  tagline: L("The classic, with a card on every phone. Or play with things that happen tonight, and spot them all first.", "O clássico, com uma cartela em cada celular. Ou com coisas que vão acontecer hoje: veja todas primeiro.", "El clásico, con un cartón en cada celular. O con cosas que van a pasar hoy: descúbrelas todas primero."),
  min: 2,
  max: 16,
  best: [4, 16],
  minutes: 15,
  phones: true,
  vibes: ["loud"],
  crowd: ["family", "new"],
  content: "bingo.json",
  how: [
    L("Everyone gets their own card. Tap a number when it's called. The app won't tell you if you miss one.", "Cada um tem a sua cartela. Toque no número quando ele sair. O app não avisa se você deixar passar.", "Cada quien tiene su cartón. Si sale tu número, tócalo. La app no avisa si se te pasa uno."),
    L("Finish a line, or the whole card, and call bingo. After a false alarm, you can't call it for three balls.", "Complete uma linha, ou a cartela toda, e grite bingo. Se for alarme falso, você fica três bolas sem poder gritar.", "Completa una línea, o todo el cartón, y grita bingo. Si es falsa alarma, no puedes gritar durante tres bolas."),
    L("In tonight's bingo, tap what you see happen around you. Everyone is told, so they can check.", "No bingo da noite, toque no que você vir acontecer. Todos são avisados e podem conferir.", "En el bingo de la noche, toca lo que veas pasar. Todos reciben un aviso y pueden comprobarlo."),
  ],
  options: [
    {
      id: "mode", label: L("Kind of bingo", "Tipo de bingo", "Tipo de bingo"), default: "numbers",
      values: [
        { value: "numbers", label: L("Numbers", "Números", "Números"), note: L("The classic version.", "A versão clássica.", "La versión clásica.") },
        { value: "night", label: L("Tonight", "Da noite", "De la noche"), note: L("Spot nine things during the evening.", "Veja nove coisas acontecerem durante o encontro.", "Descubre nueve cosas durante la reunión.") },
      ],
    },
    { id: "goal", label: L("Win with", "Ganha com", "Se gana con"), default: "line", when: (o) => o.mode === "numbers", values: [{ value: "line", label: L("A line", "Uma linha", "Una línea") }, { value: "full", label: L("Full card", "Cartela cheia", "Cartón lleno") }] },
    { id: "pace", label: L("Calling", "Sorteio", "Sorteo"), default: "hand", layout: "wrap", when: (o) => o.mode === "numbers", values: [{ value: "hand", label: L("By hand", "Manual", "Manual") }, { value: "slow", label: L("Automatic", "Automático", "Automático") }, { value: "fast", label: L("Automatic, fast", "Automático, rápido", "Automático, rápido") }] },
    { id: "categories", type: "categories", label: L("Where are you?", "Onde vocês estão?", "¿Dónde están?"), default: null, when: (o) => o.mode === "night" },
  ],

  setup({ players, options, deck, rng, now }) {
    const s = { players, deck, round: 0, mode: options.mode, goal: options.goal, pace: options.pace, scores: players.map(() => 0) };
    deal(s, rng, now);
    return s;
  },

  pending: () => [],

  view(s, seat) {
    const night = s.mode === "night";
    if (s.phase === "result") {
      return {
        tone: "color",
        blocks: [
          { t: "fx", kind: "confetti" },
          { t: "crown", seats: [s.winner] },
          { t: "title", big: true, text: L("Bingo! {who} wins", "Bingo! {who} venceu", "¡Bingo! Ganó {who}", { who: s.players[s.winner].name }) },
          card(s, s.winner, false),
          scoreBlock(s),
          { t: "buttons", items: [{ label: L("New cards", "Cartelas novas", "Cartones nuevos"), do: { type: "next" }, open: true, kind: "primary" }] },
        ],
      };
    }
    const ball = s.balls[s.out - 1];
    const auto = !night && s.pace !== "hand" && s.out < BALLS;
    const caller = night ? [] : [
      { t: "tiles", size: "l", pulse: true, items: [ball ? { value: ball, big: String(ball), corner: column(ball), color: "#ffd84a" } : { value: 0, big: "🎱" }] },
      { t: "chips", items: called(s).slice(0, -1).slice(-5).reverse().map(String).concat(s.out > 1 ? [] : ["–"]) },
      ...(auto ? [{ t: "timer", endsAt: s.endsAt, total: GAPS[s.pace] / 1000, quiet: true, do: "tick", open: true }] : []),
    ];
    const news = s.news ? [{ t: "note", text: s.news }] : [];
    if (seat == null) return { steady: true, blocks: [...(night ? [{ t: "title", text: L("Watch what happens tonight.", "Preste atenção ao que acontece hoje.", "Presta atención a lo que pase esta noche.") }] : caller), ...news] };
    const buttons = [
      ...(resting(s, seat) ? [] : [{ label: L("Bingo!", "Bingo!", "¡Bingo!"), do: { type: "bingo" }, by: seat, kind: "good" }]),
      // The person who opened the room calls the numbers. Everyone else's phone shows them.
      ...(!night && s.pace === "hand" && s.out < BALLS && seat === 0 ? [{ label: L("Next ball", "Próxima bola", "Siguiente bola"), do: { type: "ball", value: s.out }, by: 0, kind: "primary" }] : []),
    ];
    return {
      steady: true,
      blocks: [
        ...caller,
        card(s, seat, true),
        ...news,
        ...(buttons.length ? [{ t: "buttons", ...(night ? {} : { row: "even" }), items: buttons }] : []),
      ],
    };
  },

  // No go() between balls: people are tapping their cards all the time.
  act(s, action, { seat, rng, now }) {
    const { type, value } = action;
    switch (type) {
      case "ball":
        s.out += 1;
        return;
      case "tick":
        if (now < s.endsAt - EARLY) return;
        s.out += 1;
        s.endsAt = now + GAPS[s.pace];
        return;
      case "mark": {
        const [at, on] = value.split(":").map(Number);
        s.marks[seat] = on ? [...s.marks[seat], at] : s.marks[seat].filter((one) => one !== at);
        if (s.mode === "night") s.news = on ? L("{who}: “{x}”", "{who}: “{x}”", "{who}: “{x}”", { who: s.players[seat].name, x: s.deck[s.cards[seat][at]].prompt }) : null;
        return;
      }
      case "bingo":
        if (!complete(s, seat)) {
          s.rest[seat] = s.mode === "night" ? 0 : s.out + REST;
          s.news = L("False alarm from {who}.", "Alarme falso de {who}.", "Falsa alarma de {who}.", { who: s.players[seat].name });
          return;
        }
        s.winner = seat;
        addScore(s, seat, 1);
        return go(s, "result");
      case "next":
        return deal(s, rng, now);
    }
  },
};

function card(s, seat, live) {
  const night = s.mode === "night";
  const out = called(s);
  const marked = s.marks[seat];
  // Only numbers that really came up can be marked, and the screen doesn't say which.
  const may = (cell, at) => night || (at !== FREE && out.includes(cell));
  const values = live ? s.cards[seat].flatMap((cell, at) => (may(cell, at) ? [`${at}:${marked.includes(at) ? 0 : 1}`] : [])) : [];
  return {
    t: "grid", size: night ? 3 : 5, ...(values.length ? { do: "mark", by: seat } : {}), values,
    items: s.cards[seat].map((cell, at) => ({ value: at, on: marked.includes(at), ...(night ? { text: s.deck[cell].prompt } : { big: cell || "★" }) })),
  };
}
