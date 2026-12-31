import { L, draw, go, range } from "../kit.js";

export const ROUND = 6;
const steps = ROUND * 2; // six about yourself, then the same six about them

function newRound(s) {
  s.round += 1;
  s.cards = range(ROUND).map(() => draw(s));
  s.taps = [[], []];
  go(s, "answer");
}

export const hits = (s, seat) => range(ROUND).filter((i) => s.taps[seat][ROUND + i] === s.taps[1 - seat][i]).length;

const VERDICTS = [
  [12, L("Get out of each other's heads.", "Vocês leem pensamento. Dá até medo.", "Se leen la mente. Da un poco de miedo.")],
  [9, L("You've been paying attention.", "Dá pra ver que vocês prestam atenção.", "Se nota que se prestan atención.")],
  [6, L("Plenty left to find out. Good.", "Ainda tem muito pra descobrir. Que bom.", "Queda mucho por descubrir. Qué bueno.")],
  [0, L("So… have you two met?", "Então… vocês já se conheciam?", "Entonces… ¿ya se conocían?")],
];

export default {
  id: "peas",
  name: L("Two Peas", "Unha e Carne", "Uña y carne"),
  tagline: L("This or that, twelve times each. Then guess what the other one picked and see how well you know them.", "Isso ou aquilo, doze vezes cada um. Depois, chute o que a outra pessoa escolheu.", "Esto o aquello, doce veces cada quien. Después adivina qué eligió la otra persona."),
  min: 2,
  max: 2,
  best: [2, 2],
  minutes: 5,
  passes: true,
  vibes: ["couples"],
  crowd: ["new"],
  content: "peas.json",
  how: [
    L("Six either-or questions. Tap your honest answer.", "Seis perguntas de isso ou aquilo. Toque na sua resposta sincera.", "Seis preguntas de esto o aquello. Toca tu respuesta sincera."),
    L("Then the same six again, answering as the other person.", "Depois, as mesmas seis, respondendo como a outra pessoa.", "Luego, las mismas seis, respondiendo como la otra persona."),
    L("Compare, and start explaining yourselves.", "Comparem e comecem a se explicar.", "Comparen y empiecen a dar explicaciones."),
  ],
  options: [{ id: "categories", type: "categories", label: L("Questions", "Perguntas", "Preguntas"), default: null }],

  setup({ players, deck }) {
    const s = { players, deck, pos: 0, round: 0, total: 0 };
    newRound(s);
    return s;
  },

  pending: (s) => (s.phase === "answer" ? [0, 1].filter((seat) => s.taps[seat].length < steps) : []),

  finale: (s) => [
    { t: "eyebrow", text: L("That's a wrap", "Fim de jogo", "Fin del juego") },
    { t: "title", big: true, text: L("You read each other right {n} times", "Palpites certos: {n}", "Respuestas acertadas: {n}", { n: s.total }) },
  ],

  view(s, seat) {
    if (s.phase === "answer") {
      const step = s.taps[seat].length;
      const card = s.cards[step % ROUND];
      const other = s.players[1 - seat].name;
      return {
        sub: String(step), steady: step % ROUND > 0,
        blocks: [
          { t: "eyebrow", text: L("{a} of {b}", "{a} de {b}", "{a} de {b}", { a: (step % ROUND) + 1, b: ROUND }) },
          { t: "title", big: true, text: step < ROUND ? L("You", "Você", "Tú") : L("Now as {who}", "Agora você é {who}", "Ahora eres {who}", { who: other }) },
          { t: "pick", do: "tap", instant: true, layout: "duo", options: [{ value: 0, label: card.a }, { value: 1, label: card.b }] },
        ],
      };
    }
    const scores = [hits(s, 0), hits(s, 1)];
    return {
      tone: "color",
      blocks: [
        { t: "fx", kind: scores[0] + scores[1] >= 9 ? "confetti" : "none" },
        { t: "title", big: true, text: L("{n} out of 12", "{n} de 12", "{n} de 12", { n: scores[0] + scores[1] }) },
        { t: "text", text: VERDICTS.find(([min]) => scores[0] + scores[1] >= min)[1] },
        { t: "note", text: L("**{a}** read {b} right {x}/6. **{b}** read {a} right {y}/6.", "**{a}** acertou {x}/6 sobre {b}. **{b}** acertou {y}/6 sobre {a}.", "**{a}** acertó {x}/6 sobre {b}. **{b}** acertó {y}/6 sobre {a}.", { a: s.players[0].name, b: s.players[1].name, x: scores[0], y: scores[1] }) },
        { t: "matches", items: s.cards.map((card, i) => ({
          a: card.a, b: card.b, picks: [s.taps[0][i], s.taps[1][i]],
          fooled: [0, 1].filter((guesser) => s.taps[guesser][ROUND + i] !== s.taps[1 - guesser][i]),
        })) },
        { t: "buttons", items: [{ label: L("Six more", "Mais seis", "Seis más"), do: { type: "next" }, kind: "primary" }] },
      ],
    };
  },

  act(s, action, { seat }) {
    if (action.type === "next") return newRound(s);
    s.taps[seat].push(action.value);
    if (s.taps.every((list) => list.length === steps)) {
      s.total += hits(s, 0) + hits(s, 1);
      go(s, "result");
    }
  },
};
