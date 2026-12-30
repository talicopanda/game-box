import { L, go, range, shuffle } from "../kit.js";

const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const everyone = (s) => range(s.players.length);

// The box deals, counts and keeps hands secret. The rules are up to the table, so every
// game here is only a starting deal and a reminder.
export const DEALS = {
  free: { name: L("Free table", "Mesa livre"), deal: () => 0, rules: [L("Deal, draw and play however you like.", "Distribuam, comprem e joguem como quiserem.")] },
  eights: {
    name: L("Crazy Eights", "Oito Maluco"), deal: (n) => (n === 2 ? 7 : 5), flip: 1,
    rules: [L("Match the top card by suit or number. Can't? Draw one.", "Combine com a carta de cima pelo naipe ou número. Não tem? Compre uma."), L("An 8 goes on anything, and you name the next suit.", "O 8 vale sobre qualquer carta, e você escolhe o próximo naipe."), L("First to empty their hand wins.", "Vence quem ficar sem cartas primeiro.")],
  },
  fish: {
    name: L("Go Fish", "Pescaria"), deal: (n) => (n <= 3 ? 7 : 5),
    rules: [L("Ask one person for a number you already hold. They give you all of them.", "Peça a alguém um número que você já tem. A pessoa entrega todas."), L("If they have none, “go fish”: draw a card.", "Se não tiver, “vá pescar”: compre uma carta."), L("Lay down sets of four. Most sets wins.", "Baixe grupos de quatro. Vence quem tiver mais grupos.")],
  },
  president: {
    name: L("President", "Presidente"), deal: () => Infinity,
    rules: [L("Beat the last play with the same number of higher cards, or pass. 2 is the highest.", "Supere a última jogada com a mesma quantidade de cartas mais altas, ou passe. O 2 é a maior."), L("When everyone passes, clear the table. The last to play starts again.", "Quando todos passarem, limpem a mesa. Quem jogou por último recomeça."), L("First out is president. Last out deals.", "Quem acabar primeiro é presidente. O último distribui.")],
  },
  hearts: {
    name: L("Hearts", "Copas"), deal: () => Infinity, even: true,
    rules: [L("Follow suit if you can. The highest card of the first suit takes the trick: tap “Take all”.", "Siga o naipe se puder. A maior carta do primeiro naipe leva a vaza: toque em “Levar”."), L("Each heart is 1 point, the queen of spades is 13. Add yours up when you take a trick. You don't want points.", "Cada copas vale 1 ponto, a dama de espadas vale 13. Some os seus ao levar uma vaza. Você não quer pontos."), L("Lowest score wins.", "Vence quem tiver menos pontos.")],
  },
  poker: {
    name: L("Texas Hold'em", "Texas Hold'em"), deal: () => 2, points: 50,
    rules: [L("Two cards each. Bet, then turn over three, one, and one more, betting each time.", "Duas cartas cada. Apostem, depois virem três, uma e mais uma, apostando a cada vez."), L("Best five cards out of seven wins.", "Vencem as melhores cinco cartas entre sete."), L("Everyone starts with 50 points as chips. Keep the pot in your heads.", "Todos começam com 50 pontos, que são as fichas. Guardem o pote de cabeça.")],
  },
  truco: {
    name: L("Truco", "Truco paulista"), deal: () => 3, flip: 1, without: ["8", "9", "10"],
    rules: [L("The card above the turned-up one is the trump. Order: 3, 2, A, K, J, Q, 7, 6, 5, 4.", "A carta acima da virada é a manilha. Ordem: 3, 2, A, K, J, Q, 7, 6, 5, 4."), L("Trump suits, from the top: clubs, hearts, spades, diamonds.", "Manilhas, da mais forte: paus, copas, espadas, ouros."), L("Best of three rounds. Shout “truco!” to raise. First to 12.", "Melhor de três rodadas. Grite “truco!” para aumentar. Vai até 12.")],
  },
  buraco: {
    name: L("Buraco", "Buraco"), deal: () => 11, decks: 2, jokers: true,
    rules: [L("Make runs of the same suit, three cards or more. 2s and jokers are wild.", "Faça sequências do mesmo naipe, com três cartas ou mais. O 2 e o curinga valem qualquer carta."), L("Draw one or take the whole discard pile. End your turn by discarding.", "Compre uma ou pegue o descarte inteiro. Termine a vez descartando."), L("Seven in a run is a canasta. You need one to go out.", "Sete em sequência é uma canastra. É preciso ter uma para bater.")],
  },
};

export function makeDeck({ decks = 1, jokers = false, without = [] }) {
  return range(decks).flatMap((d) => [
    ...["S", "H", "D", "C"].flatMap((suit) => RANKS.filter((rank) => !without.includes(rank)).map((rank) => `${rank}${suit}${d ? `#${d + 1}` : ""}`)),
    ...(jokers ? [`X1${d ? `#${d + 1}` : ""}`, `X2${d ? `#${d + 1}` : ""}`] : []),
  ]);
}

const place = (s, id, seat, up) => s.table.push({ key: ++s.uid, id, seat, up });

function deal(s, rng) {
  const rules = DEALS[s.kind];
  s.pile = shuffle(makeDeck({ ...rules, decks: s.decks ?? rules.decks, jokers: s.jokers || rules.jokers }), rng);
  Object.assign(s, { hands: s.players.map(() => []), won: s.players.map(() => 0), table: [], discard: [] });
  if (s.secret) {
    const n = s.players.length;
    const wanted = s.kind === "free" ? s.each : rules.deal(n);
    const fair = rules.even ? Math.floor(s.pile.length / n) : Math.ceil(s.pile.length / n);
    const each = Math.min(wanted, fair);
    range(each).forEach(() => s.hands.forEach((hand) => s.pile.length && hand.push(s.pile.pop())));
  }
  range(rules.flip ?? 0).forEach(() => s.pile.length && place(s, s.pile.pop(), null, true));
  s.round += 1;
  go(s, "play");
}

export default {
  id: "cards",
  name: L("Card Table", "Mesa de Cartas"),
  tagline: L("Forgot the deck? Here's one that never loses a card.", "Esqueceram o baralho? Este nunca perde uma carta."),
  min: 2,
  max: 8,
  best: [2, 6],
  minutes: 30,
  phones: "best",
  vibes: ["couples", "brain"],
  how: [
    L("A real deck of cards. Your hand is on your phone, and the table is on everyone's.", "Um baralho de verdade. A sua mão fica no seu celular, e a mesa aparece em todos."),
    L("Tap the pile to draw. Tap your cards to choose them, then play, discard or give them away.", "Toque no monte para comprar. Toque nas suas cartas para escolher e depois jogue, descarte ou dê a alguém."),
    L("Nobody checks the rules, just like at a real table. Pick a game to get the right deal and a reminder.", "Ninguém confere as regras, como numa mesa de verdade. Escolha um jogo para ter a distribuição certa e um lembrete."),
  ],
  options: [
    { id: "kind", label: L("Game", "Jogo"), layout: "wrap", default: "eights", values: Object.entries(DEALS).map(([value, { name }]) => ({ value, label: name })) },
    { id: "each", label: L("Cards each", "Cartas para cada um"), default: 5, when: (o) => o.kind === "free", values: [0, 1, 3, 5, 7, 10, 13].map((n) => ({ value: n, label: L(`${n}`, `${n}`) })) },
    { id: "decks", label: L("Decks", "Baralhos"), default: 1, when: (o) => o.kind === "free", values: [1, 2].map((n) => ({ value: n, label: L(`${n}`, `${n}`) })) },
    { id: "jokers", type: "toggle", label: L("Add jokers", "Incluir curingas"), default: false, when: (o) => o.kind === "free" },
    // Not shown: hands only make sense when everybody has a phone.
    { id: "hands", type: "toggle", label: L("Secret hands", "Cartas na mão"), default: (n, room) => room, when: () => false },
  ],

  setup({ players, options, rng }) {
    const free = options.kind === "free";
    const s = {
      players, round: 0, uid: 0, kind: options.kind, each: options.each, decks: free ? options.decks : null, jokers: free && options.jokers, secret: options.hands,
      points: players.map(() => DEALS[options.kind].points ?? 0),
    };
    deal(s, rng);
    return s;
  },

  pending: () => [],

  finale: (s) => [
    { t: "eyebrow", text: DEALS[s.kind].name },
    { t: "title", big: true, text: L("Good game!", "Boa partida!") },
    ...(s.points.some((p) => p !== (DEALS[s.kind].points ?? 0)) ? [{ t: "podium", items: everyone(s).map((seat) => ({ seat, score: s.points[seat] })).sort((a, b) => (s.kind === "hearts" ? a.score - b.score : b.score - a.score)) }] : []),
  ],

  view(s, seat) {
    const { name, rules } = DEALS[s.kind];
    if (s.phase === "sure") {
      return {
        blocks: [
          { t: "title", text: L("Gather every card and deal again?", "Juntar todas as cartas e distribuir de novo?") },
          { t: "text", text: L("Points stay as they are.", "Os pontos continuam como estão.") },
          { t: "buttons", items: [{ label: L("Yes, deal again", "Sim, distribuir de novo"), do: { type: "deal" }, kind: "primary" }, { label: L("Back to the table", "Voltar à mesa"), do: { type: "back" }, kind: "quiet" }] },
        ],
      };
    }
    const me = seat != null && s.secret;
    const values = [
      ...(s.pile.length ? [...(me ? ["draw"] : []), "flip"] : []),
      ...(s.table.length ? [...(me ? ["take"] : []), "clear"] : []),
      ...(s.table.some((card) => !card.up) ? ["reveal"] : []),
      ...(s.discard.length ? [...(me ? ["pickup"] : []), "recycle"] : []),
      ...(me ? ["plus1", "plus5", "minus1", "minus5", ...s.table.filter((card) => card.seat === seat).map((card) => `back:${card.key}`)] : []),
    ];
    return {
      steady: true,
      blocks: [
        {
          t: "table", do: "table", open: true, values, pile: s.pile.length, discards: s.discard.length, discard: s.discard.at(-1) ?? null,
          // A face-down card is sent without its name, even to whoever put it there.
          cards: s.table.map((card) => ({ key: card.key, seat: card.seat, id: card.up ? card.id : null })),
          seats: everyone(s).map((i) => ({ seat: i, cards: s.secret ? s.hands[i].length : null, won: s.won[i], score: s.points[i] })),
        },
        ...(me ? [{ t: "hand", do: "hand", by: seat, cards: s.hands[seat], moves: ["play", "hide", "discard", "give"], give: everyone(s).filter((i) => i !== seat) }] : []),
        { t: "rules", title: L("{g}: quick rules", "{g}: regras rápidas", { g: name }), items: rules },
        { t: "buttons", items: [{ label: L("New deal", "Nova rodada"), do: { type: "ask" }, kind: "quiet" }] },
      ],
    };
  },

  act(s, action, { seat, rng }) {
    const { type, value } = action;
    switch (type) {
      case "ask":
        return go(s, "sure");
      case "back":
        return go(s, "play");
      case "deal":
        return deal(s, rng);
      case "hand": {
        s.hands[seat] = s.hands[seat].filter((id) => !value.cards.includes(id));
        if (value.move === "give") s.hands[value.to].push(...value.cards);
        else if (value.move === "discard") s.discard.push(...value.cards);
        else value.cards.forEach((id) => place(s, id, seat, value.move === "play"));
        return;
      }
      case "table":
        return touch(s, value, seat, rng);
    }
  },
};

function touch(s, value, seat, rng) {
  switch (value) {
    case "draw":
      s.hands[seat].push(s.pile.pop());
      return;
    case "flip":
      return void place(s, s.pile.pop(), null, true);
    case "reveal":
      s.table.forEach((card) => { card.up = true; });
      return;
    case "take":
      s.won[seat] += s.table.length;
      s.discard.unshift(...s.table.map((card) => card.id)); // out of play, under the pile
      s.table = [];
      return;
    case "clear":
      s.discard.push(...s.table.map((card) => card.id));
      s.table = [];
      return;
    case "pickup":
      s.hands[seat].push(s.discard.pop());
      return;
    case "recycle":
      s.pile = shuffle([...s.pile, ...s.discard], rng);
      s.discard = [];
      return;
    case "plus1": case "plus5": case "minus1": case "minus5":
      s.points[seat] += Number(value.slice(-1)) * (value.startsWith("plus") ? 1 : -1);
      return;
    default: {
      const at = s.table.findIndex((card) => `back:${card.key}` === value);
      s.hands[seat].push(s.table[at].id);
      s.table.splice(at, 1);
    }
  }
}
