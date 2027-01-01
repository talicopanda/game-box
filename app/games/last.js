import { L, addScore, go, range, scoreBlock, shuffle } from "../kit.js";

const everyone = (s) => range(s.players.length);
const HUE = { red: "#ff6b5e", yellow: "#ffd23f", green: "#4fd08a", blue: "#5aa9ff", wild: "#fff3dc" };
// Every colour has its own shape, so nobody needs to tell colours apart.
const SHAPE = { red: "●", yellow: "▲", green: "■", blue: "★", wild: "✳" };
const COLORS = ["red", "yellow", "green", "blue"];
const COLOR_NAME = { red: L("Red", "Vermelho", "Rojo"), yellow: L("Yellow", "Amarelo", "Amarillo"), green: L("Green", "Verde", "Verde"), blue: L("Blue", "Azul", "Azul") };
const FACE = {
  skip: { big: "⊘", name: L("Skip", "Pula", "Salta") },
  turn: { big: "⇄", name: L("Reverse", "Inverte", "Reversa") },
  two: { big: "+2", name: L("Draw 2", "Compra 2", "Roba 2") },
  any: { big: "✳", name: L("Any color", "Qualquer cor", "Cualquier color") },
  four: { big: "+4", name: L("Color and draw 4", "Cor e compra 4", "Color y roba 4") },
};

export const read = (id) => { const [color, kind] = id.split("-"); return { color, kind }; };
export function makeDeck() {
  return [
    ...COLORS.flatMap((color) => ["0", ...range(2).flatMap(() => [...range(9).map((i) => String(i + 1)), "skip", "turn", "two"])].map((kind, i) => `${color}-${kind}-${i}`)),
    ...range(4).flatMap((i) => [`wild-any-${i}`, `wild-four-${i}`]),
  ];
}

export function playable(s, id) {
  const { color, kind } = read(id);
  const top = read(s.discard.at(-1));
  if (s.debt) return s.stack && (kind === "four" || (kind === "two" && top.kind === "two"));
  if (s.drew) return id === s.drew;
  return color === "wild" || color === s.color || kind === top.kind;
}

const step = (s, by = 1) => (((s.turn + s.dir * by) % s.players.length) + s.players.length) % s.players.length;
function advance(s, by = 1) {
  s.turn = step(s, by);
  s.drew = null;
}

function take(s, seat, n, rng) {
  const got = [];
  for (let i = 0; i < n; i++) {
    if (!s.pile.length) {
      s.pile = shuffle(s.discard.slice(0, -1), rng);
      s.discard = s.discard.slice(-1);
    }
    if (s.pile.length) got.push(s.pile.pop());
  }
  s.hands[seat].push(...got);
  if (s.hands[seat].length > 1 && s.risk === seat) s.risk = null;
  delete s.called[seat];
  return got;
}

function deal(s, rng) {
  s.pile = shuffle(makeDeck(), rng);
  s.hands = everyone(s).map(() => s.pile.splice(0, 7));
  const first = s.pile.findIndex((id) => /^\d$/.test(read(id).kind));
  s.discard = s.pile.splice(first, 1);
  s.round += 1;
  Object.assign(s, { color: read(s.discard[0]).color, dir: 1, turn: (s.round - 1) % s.players.length, debt: 0, drew: null, wild: null, risk: null, called: {}, news: null, gains: {} });
  go(s, "play");
}

function lay(s, seat, id, color) {
  const { kind } = read(id);
  s.hands[seat] = s.hands[seat].filter((other) => other !== id);
  s.discard.push(id);
  s.color = color;
  s.wild = null;
  s.news = null;
  if (!s.hands[seat].length) {
    s.winner = seat;
    addScore(s, seat, 1);
    return go(s, "result");
  }
  s.risk = s.hands[seat].length === 1 && !s.called[seat] ? seat : null;
  if (kind === "turn") s.dir *= -1;
  if (kind === "two") s.debt += 2;
  if (kind === "four") s.debt += 4;
  advance(s, kind === "skip" || (kind === "turn" && s.players.length === 2) ? 2 : 1);
}

const tile = (id, extra) => {
  const { color, kind } = read(id);
  return { value: id, big: FACE[kind]?.big ?? kind, label: FACE[kind]?.name, color: HUE[color], corner: SHAPE[color], ...extra };
};
const sorted = (hand) => [...hand].sort((a, b) => a.localeCompare(b));

export default {
  id: "last",
  name: L("Last Card", "Só Falta Uma", "Me queda una"),
  tagline: L("Match the color or the number, play penalty cards on the others, and call out when you have one card left.", "Combine a cor ou o número, use cartas de punição contra os outros e avise quando só faltar uma carta.", "Combina el color o el número, usa cartas de castigo contra los demás y avisa cuando te quede una sola."),
  min: 2,
  max: 8,
  best: [2, 6],
  minutes: 15,
  phones: true,
  vibes: ["couples", "loud"],
  crowd: ["family", "new"],
  how: [
    L("Play a card with the same color or symbol as the top one. If you can't, draw one.", "Jogue uma carta da mesma cor ou com o mesmo símbolo da de cima. Se não tiver, compre uma.", "Juega una carta del mismo color o símbolo que la de arriba. Si no tienes, roba una."),
    L("Skip, reverse, make them draw 2, or change the color and make them draw 4.", "Pule a vez, inverta o sentido, faça comprar 2, ou mude a cor e faça comprar 4.", "Salta un turno, invierte el sentido, haz robar 2, o cambia el color y haz robar 4."),
    L("When you have one card left, call out and tap “Last card!” before somebody else notices, or draw 2.", "Quando só faltar uma carta, avise e toque em “Só falta uma!” antes que alguém perceba, ou compre 2.", "Cuando te quede una carta, avisa y toca “¡Me queda una!” antes de que alguien lo note, o roba 2."),
  ],
  options: [{ id: "stack", type: "toggle", label: L("Pile up +2 and +4", "Acumular +2 e +4", "Acumular +2 y +4"), note: L("Answer one with another and pass it all on.", "Responda com outro e passe o total adiante.", "Responde con otro y pasa el total."), default: true }],

  setup({ players, options, rng }) {
    const s = { players, round: 0, scores: players.map(() => 0), stack: options.stack };
    deal(s, rng);
    return s;
  },

  pending: () => [],
  // Drawing for an empty seat would slowly empty the pile, so its turn is skipped instead.
  idle: (s, seat) => (s.phase === "play" && seat === s.turn ? { type: "pass" } : null),

  view(s, seat) {
    if (s.phase === "result") {
      return {
        tone: "color",
        blocks: [
          { t: "fx", kind: "confetti" },
          { t: "crown", seats: [s.winner] },
          { t: "title", big: true, text: L("{who} is out of cards!", "{who} ficou sem cartas!", "¡{who} se quedó sin cartas!", { who: s.players[s.winner].name }) },
          scoreBlock(s),
          { t: "buttons", items: [{ label: L("Deal again", "Dar as cartas de novo", "Repartir de nuevo"), do: { type: "next" }, open: true, kind: "primary" }] },
        ],
      };
    }
    const mine = seat == null ? null : s.hands[seat];
    const myTurn = seat === s.turn;
    const top = s.discard.at(-1);
    const values = myTurn && !s.wild ? mine.filter((id) => playable(s, id)) : [];
    const early = mine && !s.called[seat] && ((myTurn && mine.length === 2 && values.length > 0) || s.risk === seat);
    const buttons = [
      ...(early ? [{ label: L("Last card!", "Só falta uma!", "¡Me queda una!"), do: { type: "call" }, by: seat, kind: "good" }] : []),
      ...(mine && s.risk != null && s.risk !== seat ? [{ label: L("{who} didn't call it!", "{who} não avisou!", "¡{who} no avisó!", { who: s.players[s.risk].name }), do: { type: "catch", value: s.risk }, by: seat, kind: "bad" }] : []),
      ...(myTurn && !s.wild ? [s.debt ? { label: L("Draw {n}", "Comprar {n}", "Robar {n}", { n: s.debt }), do: { type: "take" }, by: seat, kind: "primary" }
        : s.drew ? { label: L("Keep it", "Ficar com ela", "Quedármela"), do: { type: "keep" }, by: seat, kind: "plain" }
          : { label: L("Draw a card", "Comprar uma carta", "Robar una carta"), do: { type: "draw" }, by: seat, kind: values.length ? "plain" : "primary" }] : []),
    ];
    return {
      steady: true,
      blocks: [
        { t: "turn", seat: s.turn },
        { t: "tiles", size: "l", pulse: true, items: [tile(top, { color: HUE[s.color], corner: SHAPE[s.color] })] },
        ...(s.news ? [{ t: "note", text: s.news }] : []),
        ...(s.wild && myTurn ? [{ t: "tiles", size: "m", focus: true, label: L("Pick a color", "Escolha a cor", "Elige el color"), do: "color", by: seat, values: [...COLORS, "back"], items: [...COLORS.map((color) => ({ value: color, big: SHAPE[color], label: COLOR_NAME[color], color: HUE[color] })), { value: "back", big: "↩", label: L("Back", "Voltar", "Volver") }] }] : []),
        { t: "people", items: everyone(s).map((_seat, i) => ((s.turn + s.dir * i) % s.players.length + s.players.length) % s.players.length).map((one) => ({ seat: one, note: String(s.hands[one].length), mark: one === s.turn })) },
        ...(mine ? [{ t: "tiles", size: "m", ...(values.length ? { do: "play", by: seat } : {}), values, faded: myTurn, label: L("Your hand · {n}", "Sua mão · {n}", "Tu mano · {n}", { n: mine.length }), items: sorted(mine).map((id) => tile(id, { on: id === s.drew })) }] : []),
        ...(buttons.length ? [{ t: "buttons", row: "even", items: buttons }] : []),
      ],
    };
  },

  // No go() between turns: the screen stays put, and only what is on offer can be tapped.
  act(s, action, { seat, rng }) {
    const who = s.players[seat ?? 0].name;
    const { type, value } = action;
    if (["play", "draw", "take"].includes(type) && s.risk != null && s.risk !== seat) s.risk = null; // too late to catch them
    switch (type) {
      case "play":
        if (read(value).color === "wild") { s.wild = value; return; }
        return lay(s, seat, value, read(value).color);
      case "color":
        if (value === "back") { s.wild = null; return; }
        return lay(s, seat, s.wild, value);
      case "draw": {
        const [got] = take(s, seat, 1, rng);
        s.news = null;
        if (got && playable(s, got)) { s.drew = got; return; }
        s.news = L("{who} drew a card.", "{who} comprou uma carta.", "{who} robó una carta.", { who });
        return advance(s);
      }
      case "keep":
        s.news = L("{who} drew a card.", "{who} comprou uma carta.", "{who} robó una carta.", { who });
        return advance(s);
      case "take":
        s.news = L("{who} drew {n}.", "{who} comprou {n}.", "{who} robó {n}.", { who, n: s.debt });
        take(s, seat, s.debt, rng);
        s.debt = 0;
        return advance(s);
      // Only the app does this, for an empty seat. Cards it should have drawn are forgotten, and
      // whoever played before it can still be caught.
      case "pass":
        Object.assign(s, { wild: null, debt: 0 });
        s.news = L("{who} isn't playing, so that's a skip.", "{who} não está jogando. A vez foi pulada.", "{who} no está jugando. Se salta su turno.", { who });
        return advance(s);
      case "call":
        s.called[seat] = true;
        if (s.risk === seat) s.risk = null;
        s.news = L("{who}: last card!", "{who}: só falta uma!", "{who}: ¡me queda una!", { who });
        return;
      case "catch":
        s.news = L("{b} didn't call it, and {a} noticed. That's 2 more cards.", "{b} não avisou, e {a} percebeu. Mais 2 cartas.", "{b} no avisó y {a} lo notó. Son 2 cartas más.", { a: who, b: s.players[value].name });
        s.risk = null;
        take(s, value, 2, rng);
        return;
      case "next":
        return deal(s, rng);
    }
  },
};
