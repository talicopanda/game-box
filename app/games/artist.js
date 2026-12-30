import { L, addScore, draw, go, missing, range, scoreBlock, shuffle } from "../kit.js";
import { ballotBlocks, isVoting, voteAct, voteButtons, votePending, voteView } from "./suspects.js";

const everyone = (s) => range(s.players.length);
const turn = (s) => s.order[s.lines.length % s.order.length];

function newRound(s, rng) {
  s.round += 1;
  s.item = draw(s);
  s.seen = {};
  s.gains = {};
  s.votes = null;
  s.stolen = null;
  s.lines = [];
  s.order = shuffle(everyone(s), rng);
  // Drawing the first line with no idea is hopeless, so the fake never starts.
  s.fake = shuffle(s.order.slice(1), rng)[0];
  go(s, "deal");
}

function card(s, seat) {
  const category = s.cats[s.item.category];
  return seat === s.fake
    ? { t: "secret", tone: "bad", label: category, text: L("You're the fake", "Você é a farsa"), sub: L("You don't know what you're all drawing. Add a line that looks confident.", "Você não sabe o que estão desenhando. Faça um traço com cara de quem sabe.") }
    : { t: "secret", label: category, text: s.item.word, sub: L("Prove you know it, without making it obvious to the fake.", "Mostre que sabe, sem deixar óbvio para a farsa.") };
}

function score(s) {
  if (s.stolen || s.accused[0] !== s.fake) addScore(s, s.fake, 2);
  else everyone(s).filter((seat) => seat !== s.fake).forEach((seat) => addScore(s, seat, 1));
  go(s, "result");
}

export default {
  id: "artist",
  name: L("One-Line Artist", "Artista de um Traço"),
  tagline: L("One drawing, one line each, one person faking it.", "Um desenho, um traço cada, alguém fingindo."),
  min: 4,
  max: 10,
  best: [5, 8],
  minutes: 10,
  vibes: ["bluff", "loud"],
  content: "sketch.json",
  how: [
    L("Everyone knows what to draw, except one person, who only knows the category.", "Todos sabem o que desenhar, menos uma pessoa, que só conhece a categoria."),
    L("Take turns adding one single line to the same drawing. Lift your finger and your turn is over.", "Um de cada vez, façam um único traço no mesmo desenho. Levantou o dedo, acabou a vez."),
    L("Vote on who was faking. If you catch them, they can still win by naming the drawing.", "Votem em quem estava fingindo. Se for pega, a pessoa ainda vence se disser o que era."),
  ],
  options: [
    { id: "laps", label: L("Lines each", "Traços por pessoa"), default: 2, values: [1, 2, 3].map((n) => ({ value: n, label: L(`${n}`, `${n}`) })) },
    { id: "levels", type: "levels", label: L("Difficulty", "Dificuldade"), default: null },
    { id: "categories", type: "categories", label: L("Drawings of", "Desenhos de"), default: null },
  ],

  setup({ players, options, content, deck, rng }) {
    const s = {
      players, deck, pos: 0, round: 0, scores: players.map(() => 0), laps: options.laps,
      cats: Object.fromEntries(content.categories.map((c) => [c.id, c.name])),
    };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "deal" ? missing(s.seen, everyone(s)) : votePending(s)),
  secret: (s, seat) => (["draw", "talk", "vote", "accuse"].includes(s.phase) ? [card(s, seat)] : null),

  view(s, seat) {
    if (isVoting(s)) {
      const vote = voteView(s, seat, L("Who was faking it?", "Quem estava fingindo?"));
      return { ...vote, blocks: [{ t: "sketch", strokes: s.lines, players: true, small: true }, ...vote.blocks] };
    }
    switch (s.phase) {
      case "deal":
        return { blocks: [card(s, seat), { t: "buttons", items: [{ label: L("Got it", "Entendi"), do: { type: "seen" }, kind: "primary", peek: true }] }] };
      case "draw": {
        const who = turn(s);
        return {
          steady: true,
          blocks: [
            { t: "starter", seat: who, text: L("{who} draws line {a} of {b}", "{who} faz o traço {a} de {b}", { who: s.players[who].name, a: s.lines.length + 1, b: s.order.length * s.laps }) },
            { t: "draw", do: "line", by: who, one: true, ink: s.players[who].color, base: s.lines, confirm: L("That's my line", "Esse é o meu traço") },
          ],
        };
      }
      case "talk":
        return {
          blocks: [
            { t: "title", text: L("So. Who had no idea?", "E aí, quem não fazia ideia?") },
            { t: "sketch", strokes: s.lines, players: true },
            { t: "order-line", seats: s.order },
            voteButtons(),
          ],
        };
      case "steal":
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: L("Caught!", "Pegaram!") },
            { t: "title", big: true, text: L("{who} was faking it", "{who} estava fingindo", { who: s.players[s.fake].name }) },
            { t: "sketch", strokes: s.lines, players: true, small: true },
            { t: "text", text: L("One last chance: what was everybody drawing? Say it out loud.", "Última chance: o que todos estavam desenhando? Diga em voz alta.") },
            { t: "buttons", items: [
              { label: L("They got it", "Acertou"), do: { type: "steal", value: true }, kind: "good" },
              { label: L("Wrong", "Errou"), do: { type: "steal", value: false }, kind: "bad" },
            ] },
          ],
        };
      case "result": {
        const caught = s.accused[0] === s.fake && !s.stolen;
        const who = s.players[s.fake].name;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: caught ? "confetti" : "boom" },
            { t: "eyebrow", text: caught ? L("The artists win", "Os artistas venceram") : s.stolen ? L("{who} named it and wins", "{who} acertou e venceu", { who }) : L("{who} was the fake, and got away", "{who} era a farsa e escapou", { who }) },
            { t: "title", big: true, text: s.item.word },
            { t: "sketch", strokes: s.lines, players: true, replay: true },
            ...ballotBlocks(s),
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next drawing", "Próximo desenho"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "seen":
        s.seen[seat] = true;
        if (!missing(s.seen, everyone(s)).length) go(s, "draw");
        return;
      case "line":
        s.lines.push(action.value[0]);
        return go(s, s.lines.length < s.order.length * s.laps ? "draw" : "talk");
      case "steal":
        s.stolen = action.value;
        return score(s);
      case "next":
        return newRound(s, rng);
      default:
        voteAct(s, action, seat, { count: 1, done: () => (s.accused[0] === s.fake ? go(s, "steal") : score(s)) });
    }
  },
};
