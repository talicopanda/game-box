import { L, draw, go } from "../kit.js";

const LEVELS = { warm: 1, stories: 2, deep: 3, silly: 1, us: 3 };

function next(s) {
  s.round += 1;
  s.item = draw(s);
  go(s, "card");
}

export default {
  id: "campfire",
  name: L("Campfire", "Fogueira", "Fogata"),
  tagline: L("Take turns answering conversation cards, from light to personal. No points, no winner.", "Cada um na sua vez responde uma carta de conversa, das leves às pessoais. Sem pontos, sem vencedor.", "Por turnos, respondan cartas para conversar, de lo ligero a lo personal. Sin puntos, sin ganador."),
  min: 2,
  max: 16,
  best: [2, 8],
  minutes: 15,
  vibes: ["couples", "talk"],
  crowd: ["new"],
  content: "campfire.json",
  how: [
    L("Put the phone in the middle and read the card out loud.", "Coloquem o celular no meio e leiam a carta em voz alta.", "Dejen el celular en el centro y lean la carta en voz alta."),
    L("The person named starts. Everyone else can answer too, or ask a follow-up.", "Quem aparecer na tela começa. O resto também pode responder ou perguntar mais.", "Empieza quien salga en la pantalla. Los demás también pueden responder o preguntar más."),
    L("Skip anything, no reason needed.", "Dá pra pular qualquer carta, sem explicação.", "Se puede saltar cualquier carta, sin dar explicaciones."),
  ],
  options: [{ id: "categories", type: "categories", label: L("Mood", "Clima", "Ambiente"), default: (n) => (n > 2 ? ["warm", "stories", "deep", "silly"] : null) }],

  setup({ players, deck, content, rng }) {
    const s = { players, deck, pos: 0, round: 0, first: Math.floor(rng() * players.length), cats: Object.fromEntries(content.categories.map((c) => [c.id, c.name])) };
    next(s);
    return s;
  },

  pending: () => [],

  view(s) {
    const who = (s.first + s.round) % s.players.length;
    return {
      blocks: [
        { t: "embers", level: LEVELS[s.item.category] ?? 1, text: s.cats[s.item.category] },
        { t: "card", text: s.item.prompt, big: true, fill: true },
        { t: "starter", seat: who, text: L("{who} starts", "{who} começa", "Empieza {who}", { who: s.players[who].name }) },
        { t: "buttons", items: [{ label: L("Next card", "Próxima carta", "Siguiente carta"), do: { type: "next" }, kind: "primary" }] },
      ],
    };
  },

  act(s) {
    next(s);
  },
};
