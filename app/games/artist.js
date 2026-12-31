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
    ? { t: "secret", tone: "bad", label: category, text: L("You're the fake", "Só você não sabe", "Solo tú no lo sabes"), sub: L("Everyone else knows what you're drawing. Add a line that looks confident.", "Todo mundo sabe o que é o desenho. Faça um traço com cara de quem também sabe.", "Los demás saben qué es el dibujo. Haz un trazo como si tú también lo supieras.") }
    : { t: "secret", label: category, text: s.item.word, sub: L("Prove you know it without making it obvious to the fake.", "Mostre que você sabe, sem entregar pra quem está fingindo.", "Demuestra que lo sabes, sin ponérselo fácil a quien está fingiendo.") };
}

function score(s) {
  if (s.stolen || s.accused[0] !== s.fake) addScore(s, s.fake, 2);
  else everyone(s).filter((seat) => seat !== s.fake).forEach((seat) => addScore(s, seat, 1));
  go(s, "result");
}

export default {
  id: "artist",
  name: L("One-Line Artist", "Um Traço Só", "Un solo trazo"),
  tagline: L("Take turns adding one line to the same drawing. One person has no idea what it is. Find them.", "Cada um faz um traço no mesmo desenho. Uma pessoa não sabe o que é. Descubram quem.", "Cada quien agrega un trazo al mismo dibujo. Una persona no sabe qué es. Descubran quién."),
  min: 4,
  max: 10,
  best: [5, 8],
  minutes: 10,
  passes: true,
  vibes: ["bluff", "loud"],
  crowd: ["family", "new"],
  content: "sketch.json",
  how: [
    L("Everyone knows what to draw, except one person, who only knows the category.", "Todo mundo sabe o que desenhar, menos uma pessoa, que só recebe a categoria.", "Todos saben qué dibujar, menos una persona, que solo recibe la categoría."),
    L("Take turns adding a single line to the same drawing. Lift your finger and your turn is over.", "Um de cada vez, façam um único traço no mesmo desenho. Levantou o dedo, acabou a vez.", "Por turnos, agreguen un solo trazo al mismo dibujo. Si levantas el dedo, se acaba tu turno."),
    L("Vote on who was faking. If you catch them, they can still win by naming the drawing.", "Votem em quem estava fingindo. Se acertarem, essa pessoa ainda ganha se disser o que era o desenho.", "Voten por quien estaba fingiendo. Si aciertan, esa persona aún gana si dice qué era el dibujo."),
  ],
  options: [
    { id: "laps", label: L("Lines each", "Traços por pessoa", "Trazos por persona"), default: 2, values: [1, 2, 3].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
    { id: "levels", type: "levels", label: L("Difficulty", "Dificuldade", "Dificultad"), default: null },
    { id: "categories", type: "categories", label: L("Drawings of", "Desenhos de", "Dibujos de"), default: null },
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
      const vote = voteView(s, seat, L("Who was faking it?", "Quem estava fingindo?", "¿Quién estaba fingiendo?"));
      return { ...vote, blocks: [{ t: "sketch", strokes: s.lines, players: true, small: true }, ...vote.blocks] };
    }
    switch (s.phase) {
      case "deal":
        return { blocks: [card(s, seat), { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary", peek: true }] }] };
      case "draw": {
        const who = turn(s);
        return {
          steady: true,
          blocks: [
            { t: "starter", seat: who, text: L("{who} draws line {a} of {b}", "{who} faz o traço {a} de {b}", "{who} hace el trazo {a} de {b}", { who: s.players[who].name, a: s.lines.length + 1, b: s.order.length * s.laps }) },
            { t: "draw", do: "line", by: who, one: true, ink: s.players[who].color, base: s.lines, confirm: L("That's my line", "Esse é o meu traço", "Este es mi trazo") },
          ],
        };
      }
      case "talk":
        return {
          blocks: [
            { t: "title", text: L("So. Who had no idea?", "E aí, quem não fazia a menor ideia?", "A ver, ¿quién no tenía ni idea?") },
            { t: "sketch", strokes: s.lines, players: true },
            { t: "order-line", seats: s.order },
            voteButtons(),
          ],
        };
      case "steal":
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: L("Caught!", "Pegaram!", "¡Acertaron!") },
            { t: "title", big: true, text: L("{who} was faking it", "{who} estava fingindo", "{who} estaba fingiendo", { who: s.players[s.fake].name }) },
            { t: "sketch", strokes: s.lines, players: true, small: true },
            { t: "text", text: L("One last chance: what was everybody drawing? Say it out loud.", "Última chance: o que todo mundo estava desenhando? Fale em voz alta.", "Última oportunidad: ¿qué estaban dibujando los demás? Dilo en voz alta.") },
            { t: "buttons", items: [
              { label: L("They got it", "Acertou", "Acertó"), do: { type: "steal", value: true }, kind: "good" },
              { label: L("Wrong", "Errou", "Falló"), do: { type: "steal", value: false }, kind: "bad" },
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
            { t: "eyebrow", text: caught ? L("The artists win", "Os artistas venceram", "Ganaron los artistas") : s.stolen ? L("{who} named it and wins", "{who} acertou o desenho e venceu", "{who} adivinó el dibujo y ganó", { who }) : L("{who} was the fake and got away with it", "{who} estava fingindo e escapou", "{who} estaba fingiendo y se salió con la suya", { who }) },
            { t: "title", big: true, text: s.item.word },
            { t: "sketch", strokes: s.lines, players: true, replay: true },
            ...ballotBlocks(s),
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next drawing", "Próximo desenho", "Siguiente dibujo"), do: { type: "next" }, kind: "primary" }] },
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
