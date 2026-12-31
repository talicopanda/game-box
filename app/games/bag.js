import { L, go, range, shuffle } from "../kit.js";

const everyone = (s) => range(s.players.length);
const EACH = 8;
const LOSE = 4; // of the same animal, face up
export const ANIMALS = [
  { big: "🐱", color: "#ffc27a", name: L("a cat", "um gato", "un gato") },
  { big: "🐰", color: "#f7d9e3", name: L("a hare", "uma lebre", "una liebre") },
  { big: "🐷", color: "#ffa9b8", name: L("a pig", "um porco", "un cerdo") },
  { big: "🐸", color: "#a6dd7e", name: L("a frog", "um sapo", "un sapo") },
  { big: "🦉", color: "#d9b98a", name: L("an owl", "uma coruja", "un búho") },
  { big: "🐢", color: "#7fd1b4", name: L("a turtle", "uma tartaruga", "una tortuga") },
  { big: "🦞", color: "#ff8468", name: L("a lobster", "uma lagosta", "una langosta") },
];
const kindOf = (card) => Math.floor(card / EACH);
const tile = (kind, extra) => ({ value: kind, ...ANIMALS[kind], ...extra });
const tally = (cards) => ANIMALS.map((_a, kind) => cards.filter((card) => kindOf(card) === kind).length);

function turn(s, seat) {
  Object.assign(s, { giver: seat, card: null, to: null, claim: null, seen: [seat] });
  if (!s.hands[seat].length) return finish(s, seat, true);
  go(s, "give");
}
function finish(s, seat, empty = false) {
  s.loser = seat;
  s.empty = empty;
  s.over = true;
  s.step += 1;
}

// What everybody has been stuck with so far.
const pens = (s) => ({
  t: "answers",
  items: everyone(s).map((seat) => ({ seat, text: tally(s.stuck[seat]).map((n, kind) => (n ? `${ANIMALS[kind].big}${n > 1 ? `×${n}` : ""}` : "")).filter(Boolean).join("  ") || "–" })),
});

export default {
  id: "bag",
  name: L("Cat in the Bag", "Gato por Lebre", "Gato por liebre"),
  tagline: L("Slide a card face down and say what it is. True or a lie? Whoever's wrong keeps the animal.", "Passe uma carta virada e diga que bicho é. Verdade ou mentira? Quem errar fica com ele.", "Pasa una carta boca abajo y di qué animal es. ¿Verdad o mentira? Quien se equivoque se lo queda."),
  min: 2,
  max: 7,
  best: [3, 6],
  minutes: 15,
  phones: true,
  vibes: ["bluff", "loud"],
  crowd: ["family", "new"],
  how: [
    L("Pick a card from your hand, pass it to someone and name an animal. The truth is optional.", "Escolha uma carta da mão, passe pra alguém e diga um bicho. A verdade é opcional.", "Elige una carta de tu mano, pásasela a alguien y di un animal. La verdad es opcional."),
    L("They say “true” or “lie”. Or they peek, and pass it on to someone who hasn't had it.", "A pessoa diz “verdade” ou “mentira”. Ou espia e passa pra quem ainda não recebeu.", "Esa persona dice “verdad” o “mentira”. O la mira y la pasa a quien todavía no la tuvo."),
    L("Whoever's wrong keeps it face up. Four of the same animal and you lose. There's only one loser.", "Quem errar fica com ela aberta na frente. Quatro bichos iguais e você perde. Só uma pessoa perde.", "Quien se equivoque se la queda a la vista. Con cuatro animales iguales pierdes. Solo pierde una persona."),
  ],
  options: [],

  setup({ players, rng }) {
    const deck = shuffle(range(ANIMALS.length * EACH), rng);
    const size = Math.min(10, Math.floor(deck.length / players.length));
    const s = { players, hands: players.map(() => deck.splice(0, size).sort((a, b) => a - b)), stuck: players.map(() => []) };
    turn(s, Math.floor(rng() * players.length));
    return s;
  },

  pending: () => [],
  waits: (s) => (s.phase === "give" ? [s.giver] : s.phase === "answer" ? [s.to] : []),

  finale: (s) => (s.loser == null ? [{ t: "title", big: true, text: L("Everyone got away with it", "Todo mundo escapou", "Todos se salvaron") }, pens(s)] : [
    { t: "fx", kind: "boom" },
    { t: "eyebrow", text: s.empty ? L("No cards left to pass", "Sem cartas pra passar", "Sin cartas para pasar") : L("Four of a kind, and not in a good way", "Quatro iguais, e isso não é bom", "Cuatro iguales, y no es buena noticia") },
    { t: "title", big: true, text: L("{who} loses. Everyone else wins.", "{who} perdeu. O resto venceu.", "{who} perdió. Los demás ganaron.", { who: s.players[s.loser].name }) },
    pens(s),
  ]),

  view(s, seat) {
    const giver = s.players[s.giver].name;
    const mine = seat == null ? null : s.hands[seat];
    const hand = mine?.length ? [{ t: "tiles", size: "s", label: L("Your hand · {n}", "Sua mão · {n}", "Tu mano · {n}", { n: mine.length }), items: mine.map((card) => tile(kindOf(card), { value: card, name: undefined })) }] : [];
    const around = { t: "rules", open: true, title: L("Stuck with", "Quem ficou com o quê", "Quién se quedó con qué"), items: everyone(s).map((one) => { const got = tally(s.stuck[one]).map((n, kind) => ANIMALS[kind].big.repeat(n)).filter(Boolean).join(" "); return L("{who}: {x}", "{who}: {x}", "{who}: {x}", { who: s.players[one].name, x: got || "–" }); }) };
    switch (s.phase) {
      case "give": {
        const turnBlock = { t: "turn", seat: s.giver };
        if (seat !== s.giver) return { steady: true, blocks: [turnBlock, { t: "title", text: s.seen.length > 1 ? L("{who} peeked, and is passing it on", "{who} espiou e vai passar adiante", "{who} la miró y la va a pasar", { who: giver }) : L("{who} is picking a card", "{who} está escolhendo uma carta", "{who} está eligiendo una carta", { who: giver }) }, around, ...hand] };
        if (s.card == null) return { steady: true, sub: "card", blocks: [turnBlock, { t: "title", text: L("Which one are you passing?", "Qual você vai passar?", "¿Cuál vas a pasar?") }, { t: "tiles", do: "card", by: seat, values: mine, items: mine.map((card) => tile(kindOf(card), { value: card })) }, around] };
        const really = { t: "tiles", items: [tile(kindOf(s.card), { on: true })], label: L("What it really is", "O que é de verdade", "Lo que es en realidad") };
        const undo = s.seen.length === 1 ? [{ t: "buttons", items: [{ label: L("Pick another card", "Escolher outra carta", "Elegir otra carta"), do: { type: "undo" }, by: seat, kind: "quiet" }] }] : [];
        if (s.to == null) return { steady: true, sub: "to", blocks: [turnBlock, really, { t: "title", text: L("Who gets it?", "Pra quem?", "¿Para quién?") }, { t: "pick", do: "to", by: seat, instant: true, options: everyone(s).filter((one) => !s.seen.includes(one)).map((one) => ({ value: one, seat: one })) }, ...undo, around] };
        return { steady: true, sub: "claim", blocks: [turnBlock, really, { t: "title", text: L("{who}, this is…", "{who}, isso é…", "{who}, esto es…", { who: s.players[s.to].name }) }, { t: "tiles", do: "claim", by: seat, values: range(ANIMALS.length), items: ANIMALS.map((_a, kind) => tile(kind)) }, ...undo] };
      }
      case "answer": {
        const claim = [
          { t: "starter", seat: s.giver, text: L("{a} tells {b}:", "{a} diz pra {b}:", "{a} le dice a {b}:", { a: giver, b: s.players[s.to].name }) },
          { t: "tiles", size: "l", items: [{ value: "?", big: "?", color: "#fff3dc" }] },
          { t: "title", big: true, text: L("“It's {x}.”", "“É {x}.”", "“Es {x}”.", { x: ANIMALS[s.claim].name }) },
        ];
        if (seat !== s.to) return { steady: true, blocks: [...claim, { t: "text", text: L("What's it going to be, {who}?", "E aí, {who}?", "¿Y bien, {who}?", { who: s.players[s.to].name }) }, around, ...hand] };
        const rest = everyone(s).some((one) => !s.seen.includes(one) && one !== seat);
        return {
          steady: true,
          blocks: [
            ...claim,
            { t: "turn", seat },
            { t: "buttons", items: [
              { label: L("True", "Verdade", "Verdad"), do: { type: "answer", value: true }, by: seat, kind: "good" },
              { label: L("Lie", "Mentira", "Mentira"), do: { type: "answer", value: false }, by: seat, kind: "bad" },
              ...(rest ? [{ label: L("Peek and pass it on", "Espiar e passar adiante", "Mirarla y pasarla"), do: { type: "peek" }, by: seat, kind: "quiet" }] : []),
            ] },
            around, ...hand,
          ],
        };
      }
      case "reveal": {
        const honest = kindOf(s.card) === s.claim;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: honest ? "win" : "boom" },
            { t: "eyebrow", text: honest ? L("It was the truth", "Era verdade", "Era verdad") : L("It was a lie", "Era mentira", "Era mentira") },
            { t: "tiles", size: "l", items: [tile(kindOf(s.card), { name: undefined })] },
            { t: "title", big: true, text: L("{who} keeps {x}", "{who} fica com {x}", "{who} se queda con {x}", { who: s.players[s.victim].name, x: ANIMALS[kindOf(s.card)].name }) },
            pens(s),
            { t: "buttons", items: [{ label: L("{who} goes next", "Agora é com {who}", "Sigue {who}", { who: s.players[s.victim].name }), do: { type: "next" }, open: true, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat }) {
    const { type, value } = action;
    switch (type) {
      case "card":
        s.card = value;
        if (s.players.length === 2) s.to = 1 - seat;
        return;
      case "undo":
        s.card = null;
        s.to = null;
        return;
      case "to":
        s.to = value;
        return;
      case "claim":
        s.claim = value;
        s.hands[seat] = s.hands[seat].filter((card) => card !== s.card);
        return go(s, "answer");
      case "peek": {
        const { card, seen } = s;
        Object.assign(s, { giver: seat, seen: [...seen, seat], to: null, claim: null, card });
        const rest = everyone(s).filter((one) => !s.seen.includes(one));
        if (rest.length === 1) [s.to] = rest;
        return go(s, "give");
      }
      case "answer": {
        const right = (kindOf(s.card) === s.claim) === value;
        s.victim = right ? s.giver : seat;
        s.stuck[s.victim].push(s.card);
        return go(s, "reveal");
      }
      case "next":
        if (tally(s.stuck[s.victim]).some((n) => n >= LOSE)) return finish(s, s.victim);
        return turn(s, s.victim);
    }
  },
};
