import { L, addScore, go, range, sample, scoreBlock, shuffle } from "../kit.js";

const everyone = (s) => range(s.players.length);
export const SET = 9; // of each thing, and cards per person
const MOST = 4; // cards in one trade
export const GOODS = [
  { big: "☕", name: L("Coffee", "Café", "Café"), worth: 100 },
  { big: "🍫", name: L("Chocolate", "Chocolate", "Chocolate"), worth: 90 },
  { big: "🧀", name: L("Cheese", "Queijo", "Queso"), worth: 85 },
  { big: "🍯", name: L("Honey", "Mel", "Miel"), worth: 80 },
  { big: "🥑", name: L("Avocados", "Abacate", "Aguacate"), worth: 75 },
  { big: "🍌", name: L("Bananas", "Banana", "Bananas"), worth: 70 },
  { big: "🌽", name: L("Corn", "Milho", "Maíz"), worth: 60 },
  { big: "🧅", name: L("Onions", "Cebola", "Cebolla"), worth: 50 },
];

function deal(s, rng) {
  s.round += 1;
  const n = s.players.length;
  const goods = shuffle(range(GOODS.length), rng).slice(0, n);
  const deck = shuffle(goods.flatMap((kind) => range(SET).map(() => kind)), rng);
  s.hands = everyone(s).map(() => {
    const hand = GOODS.map(() => 0);
    deck.splice(0, SET).forEach((kind) => { hand[kind] += 1; });
    return hand;
  });
  Object.assign(s, { offers: everyone(s).map(() => null), got: everyone(s).map(() => null), gains: {} });
  go(s, "trade");
}

const full = (s, seat) => s.hands[seat].findIndex((count) => count === SET);
const best = (s) => Math.max(...s.scores);

export default {
  id: "market",
  name: L("Trading Floor", "Feira Livre", "El mercado"),
  tagline: L("No turns: everyone shouts and swaps cards at the same time. First to collect all nine of one thing wins.", "Ninguém espera a vez: todos gritam e trocam cartas ao mesmo tempo. Vence quem juntar nove iguais primeiro.", "Sin turnos: todos gritan y cambian cartas a la vez. Gana quien junte primero las nueve iguales."),
  min: 3,
  max: 8,
  best: [4, 7],
  minutes: 10,
  phones: true,
  vibes: ["loud"],
  crowd: ["family", "new"],
  how: [
    L("You have nine cards. Offer 1 to 4 that match. People see how many, but never what they are.", "Você tem nove cartas. Ofereça de 1 a 4 iguais. Os outros veem quantas são, mas não o que são.", "Tienes nueve cartas. Ofrece de 1 a 4 iguales. Los demás ven cuántas son, pero no qué son."),
    L("Shout your number. If somebody offers the same amount, tap them to swap without seeing the cards.", "Grite o seu número. Se alguém oferecer a mesma quantidade, toque na pessoa para trocar sem ver as cartas.", "Grita tu número. Si alguien ofrece la misma cantidad, toca su nombre para cambiar sin ver las cartas."),
    L("All nine the same? Ring the bell. Rarer goods are worth more.", "Juntou as nove iguais? Toque o sino. Cada produto vale uma quantidade de pontos.", "¿Tienes las nueve iguales? Toca la campana. Cada producto vale distintos puntos."),
  ],
  options: [{ id: "goal", label: L("Play to", "Pontos para vencer", "Puntos para ganar"), default: 200, values: [100, 200, 400].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) }],

  setup({ players, options, rng }) {
    const s = { players, round: 0, uid: 0, goal: options.goal, scores: players.map(() => 0) };
    deal(s, rng);
    return s;
  },

  pending: () => [],
  // An empty seat always offers one of whatever it has least of, so its cards stay in the game.
  idle(s, seat, rng) {
    if (s.phase !== "trade" || s.offers[seat]?.n === 1) return null;
    const least = Math.min(...s.hands[seat].filter(Boolean));
    return { type: "offer", value: `${sample(range(GOODS.length).filter((kind) => s.hands[seat][kind] === least), rng)}:1` };
  },

  view(s, seat) {
    if (s.phase === "result") {
      const { big, name, worth } = GOODS[s.sold];
      return {
        tone: "color",
        blocks: [
          { t: "fx", kind: "confetti" },
          { t: "crown", seats: [s.winner] },
          { t: "title", big: true, text: L("{who} collected all nine", "{who} juntou as nove", "{who} juntó las nueve", { who: s.players[s.winner].name }) },
          { t: "note", text: L("{e} {x}: {n} points.", "{e} {x}: {n} pontos.", "{e} {x}: {n} puntos.", { e: big, x: name, n: worth }) },
          scoreBlock(s),
          { t: "buttons", items: [{ label: best(s) >= s.goal ? L("Final score", "Placar final", "Marcador final") : L("Deal again", "Dar as cartas de novo", "Repartir de nuevo"), do: { type: "next" }, open: true, kind: "primary" }] },
        ],
      };
    }
    // Everyone keeps their place, so a tap never lands on the wrong person.
    const mine = seat == null ? null : s.offers[seat];
    const rest = everyone(s).filter((one) => one !== seat);
    const values = mine ? rest.filter((one) => s.offers[one]?.n === mine.n).map((one) => `${one}:${s.offers[one].id}`) : [];
    const floor = { t: "tiles", label: L("On offer", "Em oferta", "En oferta"), ...(values.length ? { do: "swap", by: seat } : {}), values, faded: seat != null, items: rest.map((one) => ({ value: s.offers[one] ? `${one}:${s.offers[one].id}` : `none${one}`, big: s.offers[one] ? String(s.offers[one].n) : "·", name: s.players[one].name })) };
    if (seat == null) return { steady: true, blocks: [{ t: "title", text: L("The market is open.", "A feira está aberta.", "El mercado está abierto.") }, floor] };
    const hand = s.hands[seat];
    const got = s.got[seat];
    const kinds = range(GOODS.length).filter((kind) => hand[kind]);
    return {
      steady: true,
      blocks: [
        floor,
        { t: "note", text: got ? L("{who} gave you {n} × {e}", "{who} deu a você {n} × {e}", "{who} te dio {n} × {e}", { who: s.players[got.from].name, n: got.n, e: GOODS[got.kind].big }) : L("Tap a number to offer that many.", "Toque num número para oferecer essa quantidade.", "Toca un número para ofrecer esa cantidad.") },
        {
          t: "stock", do: "offer", by: seat, values: kinds.flatMap((kind) => range(Math.min(MOST, hand[kind]) + 1).map((n) => `${kind}:${n}`)),
          items: kinds.map((kind) => ({ value: kind, big: GOODS[kind].big, name: GOODS[kind].name, count: hand[kind], most: Math.min(MOST, hand[kind]), on: mine?.kind === kind ? mine.n : 0 })),
        },
        ...(full(s, seat) >= 0 ? [{ t: "buttons", items: [{ label: L("🔔 Ring the bell!", "🔔 Tocar o sino!", "🔔 ¡Tocar la campana!"), do: { type: "ring" }, by: seat, kind: "good" }] }] : []),
      ],
    };
  },

  // No go() while trading: everyone taps at once, and each offer has its own number, so a late tap is refused.
  act(s, action, { seat, rng }) {
    const { type, value } = action;
    switch (type) {
      case "offer": {
        const [kind, n] = value.split(":").map(Number);
        s.uid += 1;
        s.offers[seat] = n ? { kind, n, id: s.uid } : null;
        return;
      }
      case "swap": {
        const other = Number(value.split(":")[0]);
        const [a, b] = [s.offers[seat], s.offers[other]];
        s.hands[seat][a.kind] -= a.n;
        s.hands[other][a.kind] += a.n;
        s.hands[other][b.kind] -= b.n;
        s.hands[seat][b.kind] += b.n;
        s.got[seat] = { from: other, kind: b.kind, n: b.n };
        s.got[other] = { from: seat, kind: a.kind, n: a.n };
        s.offers[seat] = null;
        s.offers[other] = null;
        return;
      }
      case "ring":
        s.winner = seat;
        s.sold = full(s, seat);
        addScore(s, seat, GOODS[s.sold].worth);
        return go(s, "result");
      case "next":
        if (best(s) < s.goal) return deal(s, rng);
        s.over = true;
        s.step += 1;
    }
  },
};
