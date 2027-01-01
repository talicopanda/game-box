import { L, go, range, shuffle } from "../kit.js";

const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const everyone = (s) => range(s.players.length);

// The box deals, counts and keeps hands secret. The rules are up to the table, so every
// game here is only a starting deal and a reminder.
export const DEALS = {
  free: { name: L("Free table", "Mesa livre", "Mesa libre"), deal: () => 0, rules: [L("Deal, draw and play however you like.", "Distribuam, comprem e joguem do jeito que quiserem.", "Repartan, roben y jueguen como quieran.")] },
  eights: {
    name: L("Crazy Eights", "Oito Maluco", "Ocho loco"), deal: (n) => (n === 2 ? 7 : 5), flip: 1,
    rules: [L("Match the top card by suit or number. If you can't, draw one.", "Jogue uma carta do mesmo naipe ou número que a de cima. Se não tiver, compre uma.", "Juega una carta del mismo palo o número que la de arriba. Si no tienes, roba una."), L("An 8 goes on anything, and you name the next suit.", "O 8 vai em cima de qualquer carta, e você escolhe o próximo naipe.", "El 8 va sobre cualquier carta, y tú eliges el siguiente palo."), L("First to run out of cards wins.", "Vence quem ficar sem cartas primeiro.", "Gana quien se quede sin cartas primero.")],
  },
  fish: {
    name: L("Go Fish", "Pescaria", "A pescar"), deal: (n) => (n <= 3 ? 7 : 5),
    rules: [L("Ask one person for a number you already hold. They give you every one they have.", "Peça a alguém um número que você já tem na mão. A pessoa entrega todas as que tiver.", "Pídele a alguien un número que ya tengas en la mano. Te da todas las que tenga."), L("If they have none, “go fish”: draw a card.", "Se a pessoa não tiver, “vá pescar”: compre uma carta.", "Si no tiene ninguna, “¡a pescar!”: roba una carta."), L("Lay down sets of four. Most sets wins.", "Junte quatro iguais e baixe na mesa. Vence quem baixar mais grupos.", "Junta cuatro iguales y bájalas a la mesa. Gana quien baje más grupos.")],
  },
  president: {
    name: L("President", "Presidente", "Presidente"), deal: () => Infinity,
    rules: [L("Play as many cards as the last person did, but higher, or pass. 2 is the highest.", "Jogue a mesma quantidade de cartas da última jogada, só que mais altas, ou passe. O 2 é a mais alta.", "Juega la misma cantidad de cartas que la última jugada, pero más altas, o pasa. El 2 es la más alta."), L("When everyone passes, clear the table. Whoever played last starts again.", "Quando todo mundo passar, limpem a mesa. Quem jogou por último recomeça.", "Cuando todos pasen, limpien la mesa. Quien hizo la última jugada empieza de nuevo."), L("First one out of cards is president. Last one deals.", "Quem acabar primeiro vira presidente. Quem acabar por último distribui.", "Quien termine primero es presidente. Quien termine último reparte.")],
  },
  hearts: {
    name: L("Hearts", "Copas", "Corazones"), deal: () => Infinity, even: true,
    rules: [L("Follow suit if you can. The highest card of the first suit takes the trick: tap “Take all”.", "Siga o naipe se puder. A carta mais alta do primeiro naipe leva a vaza: toque em “Levar”.", "Sigue el palo si puedes. La carta más alta del primer palo se lleva la baza: toca “Llevar todo”."), L("Each heart is 1 point, the queen of spades is 13. Add yours up when you take a trick. The goal is to avoid points.", "Cada carta de copas vale 1 ponto, e a dama de espadas vale 13. Some os seus ao levar uma vaza. O objetivo é evitar pontos.", "Cada corazón vale 1 punto y la reina de picas vale 13. Suma los tuyos al llevarte una baza. El objetivo es evitar puntos."), L("Lowest score wins.", "Vence quem tiver menos pontos.", "Gana quien tenga menos puntos.")],
  },
  poker: {
    name: L("Texas Hold'em", "Texas Hold'em", "Texas Hold'em"), deal: () => 2, points: 50,
    rules: [L("Two cards each. Bet, then flip three cards, then one, then one more, betting each time.", "Duas cartas para cada um. Apostem e virem três na mesa, depois mais uma e mais uma, apostando a cada vez.", "Dos cartas para cada quien. Apuesten y volteen tres en la mesa, luego una y luego otra, apostando cada vez."), L("Best five cards out of seven wins.", "Vence a melhor combinação de cinco cartas entre as sete.", "Gana la mejor combinación de cinco cartas entre las siete."), L("Everyone starts with 50 points as chips. Keep track of the pot yourselves.", "Todos começam com 50 pontos, que são as fichas. Controlem o pote por conta própria.", "Todos empiezan con 50 puntos, que son las fichas. Lleven ustedes la cuenta del pozo.")],
  },
  truco: {
    name: L("Truco", "Truco paulista", "Truco paulista (Brasil)"), deal: () => 3, flip: 1, without: ["8", "9", "10"],
    rules: [L("Trump is the rank right after the turned-up card. Low to high: 4, 5, 6, 7, Q, J, K, A, 2, 3. After 3, back to 4.", "A manilha é a carta seguinte à vira. Da menor para a maior: 4, 5, 6, 7, Q, J, K, A, 2, 3. Depois do 3, volta para o 4.", "El triunfo es la carta que sigue a la volteada. De menor a mayor: 4, 5, 6, 7, Q, J, K, A, 2, 3. Después del 3, vuelve al 4."), L("Between trumps, high to low: clubs, hearts, spades, diamonds.", "Entre manilhas, da maior para a menor: paus, copas, espadas, ouros.", "Entre triunfos, de mayor a menor: tréboles, corazones, picas, diamantes."), L("Best of three rounds. Shout “truco!” to raise the stakes. First to 12 wins.", "Melhor de três rodadas. Grite “truco!” para aumentar a aposta. Vence quem fizer 12 primeiro.", "Al mejor de tres rondas. Grita “¡truco!” para subir la apuesta. Gana quien llegue primero a 12.")],
  },
  buraco: {
    name: L("Buraco", "Buraco", "Buraco (Brasil)"), deal: () => 11, decks: 2, jokers: true,
    rules: [L("Make runs of the same suit, three cards or more. 2s and jokers are wild.", "Faça sequências do mesmo naipe, de três cartas ou mais. O 2 e o curinga valem por qualquer carta.", "Haz escaleras del mismo palo, de tres cartas o más. El 2 y el comodín valen por cualquier carta."), L("Draw one or take the whole discard pile. End your turn by discarding.", "Compre uma ou pegue o descarte inteiro. No fim da sua vez, descarte uma.", "Roba una o llévate todo el descarte. Al final de tu turno, descarta una."), L("Seven in a run is a canasta. You need one to go out.", "Sete em sequência formam uma canastra. Você precisa de uma para bater.", "Siete en escalera forman una canasta. Necesitas una para cerrar.")],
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
  name: L("Card Table", "Baralho", "Baraja"),
  tagline: L("A full deck for when nobody brought one: hands on your phones, table in the middle. Any card game you like.", "Um baralho completo para quando ninguém trouxe: a mão no seu celular, a mesa no meio. Vocês escolhem o jogo.", "Una baraja completa para cuando nadie trajo: tu mano en tu celular y la mesa en el centro. Ustedes eligen el juego."),
  min: 2,
  max: 8,
  best: [2, 6],
  minutes: 30,
  phones: "best",
  onePhone: L("On one phone, you only get the table and the pile. With one each, everybody holds a hand.", "Em um só celular, vocês têm apenas a mesa e o monte. Com um por pessoa, cada um tem cartas na mão.", "En un solo celular, solo tienen la mesa y la pila. Con uno por persona, cada quien tiene su mano."),
  vibes: ["couples", "brain"],
  crowd: ["family"],
  how: [
    L("A real deck of cards. Your hand is on your phone, and the table is on everyone's.", "Um baralho de verdade. Sua mão fica no seu celular, e a mesa aparece no de todo mundo.", "Una baraja de verdad. Tu mano está en tu celular, y la mesa aparece en el de todos."),
    L("Tap the pile to draw. Pick cards from your hand, then play them, discard them or give them away.", "Toque no monte para comprar. Escolha cartas da sua mão e jogue, descarte ou dê a alguém.", "Toca la pila para robar una carta. Elige cartas de tu mano y juégalas, descártalas o dáselas a alguien."),
    L("Nobody checks the rules, just like at a real table. Pick a game to get the right deal and a cheat sheet.", "Ninguém confere as regras, como numa mesa de verdade. O jogo que você escolher já vem com um resumo.", "Nadie vigila las reglas, como en una mesa de verdad. El juego que elijas ya viene con un resumen."),
  ],
  options: [
    { id: "kind", label: L("Game", "Jogo", "Juego"), layout: "wrap", default: "eights", values: Object.entries(DEALS).map(([value, { name }]) => ({ value, label: name })) },
    { id: "each", label: L("Cards each", "Cartas para cada um", "Cartas por persona"), default: 5, when: (o) => o.kind === "free", values: [0, 1, 3, 5, 7, 10, 13].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
    { id: "decks", label: L("Decks", "Baralhos", "Barajas"), default: 1, when: (o) => o.kind === "free", values: [1, 2].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
    { id: "jokers", type: "toggle", label: L("Add jokers", "Incluir curingas", "Incluir comodines"), default: false, when: (o) => o.kind === "free" },
    // Not shown: hands only make sense when everybody has a phone.
    { id: "hands", type: "toggle", label: L("Secret hands", "Cartas na mão", "Cartas en la mano"), default: (n, room) => room, when: () => false },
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
  waits: (s) => (s.phase === "play" && s.secret ? everyone(s).filter((seat) => s.hands[seat].length) : []), // only the table knows whose turn it is

  finale: (s) => [
    { t: "eyebrow", text: DEALS[s.kind].name },
    { t: "title", big: true, text: L("Good game!", "Boa partida!", "¡Buena partida!") },
    ...(s.points.some((p) => p !== (DEALS[s.kind].points ?? 0)) ? [{ t: "podium", items: everyone(s).map((seat) => ({ seat, score: s.points[seat] })).sort((a, b) => (s.kind === "hearts" ? a.score - b.score : b.score - a.score)) }] : []),
  ],

  view(s, seat) {
    const { name, rules } = DEALS[s.kind];
    if (s.phase === "sure") {
      return {
        blocks: [
          { t: "title", text: L("Gather every card and deal again?", "Juntar todas as cartas e distribuir de novo?", "¿Juntar todas las cartas y repartir de nuevo?") },
          { t: "text", text: L("The score stays the same.", "O placar continua igual.", "El marcador no cambia.") },
          { t: "buttons", items: [{ label: L("Yes, deal again", "Sim, distribuir de novo", "Sí, repartir de nuevo"), do: { type: "deal" }, kind: "primary" }, { label: L("Back to the table", "Voltar para a mesa", "Volver a la mesa"), do: { type: "back" }, kind: "quiet" }] },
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
        { t: "rules", title: L("{g}: quick rules", "{g}: regras rápidas", "{g}: reglas rápidas", { g: name }), items: rules },
        { t: "buttons", items: [{ label: L("Deal again", "Distribuir de novo", "Repartir de nuevo"), do: { type: "ask" }, kind: "quiet" }] },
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
