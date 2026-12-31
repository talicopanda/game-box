import { L, addScore, draw, go, missing, range, scoreBlock } from "../kit.js";

const listeners = (s) => range(s.players.length).filter((seat) => seat !== s.teller);

function newRound(s, rng) {
  s.round += 1;
  s.teller = (s.round - 1) % s.players.length;
  s.item = draw(s);
  s.honest = rng() < 0.5;
  s.votes = {};
  s.gains = {};
  go(s, "prep");
}

const order = (s) => (s.honest
  ? { t: "secret", label: L("Your orders", "Suas ordens", "Tus órdenes"), text: L("Tell the truth", "Conte a verdade", "Di la verdad"), sub: L("A real story. Feel free to make it sound fishy.", "Uma história real. Se quiser, faça parecer suspeita.", "Una historia real. Si quieres, haz que suene sospechosa.") }
  : { t: "secret", tone: "bad", label: L("Your orders", "Suas ordens", "Tus órdenes"), text: L("Make it up", "Invente tudo", "Invéntalo todo"), sub: L("Completely invented. Details are your friend.", "Totalmente inventada. Detalhes ajudam.", "Totalmente inventada. Los detalles ayudan.") });
const topic = (s) => ({ t: "card", label: L("Tell us about", "Conte sobre", "Cuéntanos sobre"), text: s.item.prompt, big: true });

export default {
  id: "tall",
  name: L("Tall Tales", "História de Pescador", "Puro cuento"),
  tagline: L("The app decides if you tell a true story or make one up. Everyone else votes: real or invented?", "O app decide se você conta uma história real ou inventada. O resto vota: verdade ou mentira?", "La app decide si cuentas una historia real o inventada. Los demás votan: ¿verdad o mentira?"),
  min: 2,
  max: 6,
  best: [2, 5],
  minutes: 10,
  vibes: ["couples", "bluff", "talk"],
  crowd: ["family", "new"],
  content: "tall.json",
  how: [
    L("The storyteller gets a topic and a secret order: tell the truth, or make it all up.", "Quem conta recebe um tema e uma ordem secreta: contar a verdade ou inventar tudo.", "Quien cuenta recibe un tema y una orden secreta: decir la verdad o inventarlo todo."),
    L("Tell the story. Everyone else gets three questions to poke holes in it.", "Conte a história. O resto da mesa tem três perguntas pra achar furos.", "Cuenta la historia. Los demás tienen tres preguntas para encontrarle fallas."),
    L("True or false? Call it right for a point. The storyteller gets one for everyone they fool.", "Verdade ou mentira? Quem acerta ganha 1 ponto. Quem conta ganha 1 por pessoa enganada.", "¿Verdad o mentira? Quien acierta gana 1 punto. Quien cuenta gana 1 por cada persona que engañe."),
  ],
  options: [{ id: "categories", type: "categories", label: L("Stories about", "Histórias sobre", "Historias sobre"), default: null }],

  setup({ players, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0) };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "prep" ? [s.teller] : s.phase === "vote" ? missing(s.votes, listeners(s)) : []),
  secret: (s, seat) => (s.phase === "tell" && seat === s.teller ? [order(s)] : null),
  aside: (s) => (s.phase === "prep"
    ? [{ t: "title", text: L("{who} is getting a story straight.", "{who} está preparando a história.", "{who} está preparando su historia.", { who: s.players[s.teller].name }) }]
    : [topic(s), { t: "text", text: L("Keep a straight face.", "Faça cara de paisagem.", "Pon cara de nada.") }]),

  view(s) {
    const who = s.players[s.teller].name;
    switch (s.phase) {
      case "prep":
        return {
          blocks: [
            topic(s), order(s),
            { t: "buttons", items: [
              { label: L("I'm ready", "Tudo pronto", "Todo listo"), do: { type: "ready" }, kind: "primary", peek: true },
              { label: L("Different topic", "Outro tema", "Otro tema"), do: { type: "swap" }, kind: "quiet" },
            ] },
          ],
        };
      case "tell":
        return {
          blocks: [
            { t: "eyebrow", text: L("{who} has the floor", "Com a palavra, {who}", "{who} tiene la palabra", { who }) },
            topic(s),
            { t: "text", text: L("Hear it out, then ask up to three questions.", "Ouçam tudo e façam até três perguntas.", "Escuchen todo y hagan hasta tres preguntas.") },
            { t: "buttons", items: [{ label: L("True or false?", "Verdade ou mentira?", "¿Verdad o mentira?"), do: { type: "vote" }, kind: "primary" }] },
          ],
        };
      case "vote":
        return {
          blocks: [
            { t: "eyebrow", text: L("Your verdict", "Seu veredito", "Tu veredicto") },
            { t: "title", text: L("Did that really happen to {who}?", "Isso aconteceu mesmo com {who}?", "¿De verdad le pasó eso a {who}?", { who }) },
            { t: "pick", do: "judge", layout: "sides", confirm: L("Lock it in", "Confirmar", "Confirmar"), options: [{ value: true, label: L("True", "Verdade", "Verdad"), kind: "good" }, { value: false, label: L("Made up", "Mentira", "Mentira"), kind: "bad" }] },
          ],
        };
      case "result": {
        const fooled = listeners(s).filter((seat) => s.votes[seat] !== s.honest);
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: fooled.length ? "boom" : "confetti" },
            { t: "eyebrow", text: fooled.length ? L("{who} got away with it", "{who} enganou direitinho", "{who} se salió con la suya", { who }) : L("Nobody was fooled", "Ninguém se enganou", "Nadie se dejó engañar") },
            { t: "title", big: true, text: s.honest ? L("It was true!", "Era verdade!", "¡Era verdad!") : L("All made up!", "Tudo mentira!", "¡Puro cuento!") },
            { t: "answers", items: listeners(s).map((seat) => ({ seat, text: s.votes[seat] ? L("Believed it", "Acreditou", "Lo creyó") : L("Didn't buy it", "Não acreditou", "No lo creyó") })) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next storyteller", "Próxima história", "Siguiente historia"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "swap":
        s.item = draw(s);
        return go(s, "prep");
      case "ready":
        return go(s, "tell");
      case "vote":
        return go(s, "vote");
      case "judge":
        s.votes[seat] = action.value;
        if (missing(s.votes, listeners(s)).length) return;
        listeners(s).forEach((i) => addScore(s, s.votes[i] === s.honest ? i : s.teller, 1));
        return go(s, "result");
      case "next":
        return newRound(s, rng);
    }
  },
};
