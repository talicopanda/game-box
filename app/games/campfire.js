import { L, draw, go } from "../kit.js";

const LEVELS = { warm: 1, stories: 2, deep: 3, silly: 1, wild: 2, debate: 2, us: 3 };

function next(s) {
  s.round += 1;
  s.item = draw(s);
  s.deeper = false;
  go(s, "card");
}

export default {
  id: "campfire",
  name: L("Campfire", "Fogueira", "Fogata"),
  tagline: L("Take turns answering conversation cards, from light to personal. No points, no winner.", "Um de cada vez, respondam cartas de conversa, das leves às pessoais. Sem pontos e sem vencedor.", "Por turnos, respondan cartas para conversar, de lo ligero a lo personal. Sin puntos, sin ganador."),
  min: 2,
  max: 16,
  best: [2, 8],
  minutes: 15,
  vibes: ["couples", "talk"],
  crowd: ["new"],
  content: "campfire.json",
  how: [
    L("Put the phone in the middle and read the card out loud.", "Coloquem o celular no meio e leiam a carta em voz alta.", "Dejen el celular en el centro y lean la carta en voz alta."),
    L("The person named starts. Everyone else can answer too, or ask a follow-up.", "Quem aparecer na tela começa. Os outros também podem responder ou perguntar mais.", "Empieza quien salga en la pantalla. Los demás también pueden responder o preguntar más."),
    L("Some cards have a follow-up question. Tap “Go deeper” to see it. You can skip any card.", "Algumas cartas têm uma segunda pergunta. Toque em “Ir mais fundo” para ver. Vocês podem pular qualquer carta.", "Algunas cartas tienen una segunda pregunta. Toca “Ir más a fondo” para verla. Pueden saltar cualquier carta."),
  ],
  options: [{ id: "categories", type: "categories", label: L("Mood", "Clima", "Ambiente"), default: (n) => (n > 2 ? ["warm", "stories", "deep", "silly", "wild", "debate"] : null) }],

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
        ...(s.deeper ? [{ t: "note", text: s.item.deeper }] : []),
        { t: "starter", seat: who, text: L("{who} starts", "{who} começa", "Empieza {who}", { who: s.players[who].name }) },
        { t: "buttons", items: [{ label: L("Next card", "Próxima carta", "Siguiente carta"), do: { type: "next" }, kind: "primary" }, ...(s.item.deeper && !s.deeper ? [{ label: L("Go deeper", "Ir mais fundo", "Ir más a fondo"), do: { type: "deeper" }, kind: "quiet", open: true }] : [])] },
      ],
    };
  },

  act(s, action) {
    if (action.type === "next") return next(s);
    s.deeper = true;
    go(s, "card");
  },
};
