import { L, addScore, draw, go, missing, range, scoreBlock, shuffle } from "../kit.js";
import { callVote, isVoting, voteAct, voteBlock, voteOption, votePending, winners } from "./applause.js";

const everyone = (s) => range(s.players.length);

// Each answer travels to the next person in a random circle.
function newRound(s, rng) {
  s.round += 1;
  s.gains = {};
  const order = shuffle(everyone(s), rng);
  s.posts = order.map((victim, i) => ({ victim, writer: order[(i + 1) % order.length], item: draw(s), answer: null, question: null }));
  s.at = 0;
  go(s, "answer");
}

const byVictim = (s, seat) => s.posts.find((post) => post.victim === seat);
const byWriter = (s, seat) => s.posts.find((post) => post.writer === seat);
const quote = (post) => `“${post.answer}”`;
const post = (s, one, big) => [
  { t: "card", label: one.item.who, text: one.question, big },
  { t: "answers", items: [{ seat: one.victim, text: quote(one) }] },
];

export default {
  id: "twist",
  name: L("Out of Context", "Fora de Contexto", "Fuera de contexto"),
  tagline: L("Answer an innocent question. Somebody else invents a new question that makes your answer sound awful.", "Responda uma pergunta inocente. Outra pessoa inventa uma nova pergunta que deixa sua resposta péssima.", "Responde una pregunta inocente. Otra persona inventa una nueva que hace quedar fatal tu respuesta."),
  min: 3,
  max: 10,
  best: [4, 8],
  minutes: 15,
  passes: true,
  vibes: ["loud", "talk"],
  crowd: ["new"],
  content: "twist.json",
  how: [
    L("Everyone answers a harmless question in a few words.", "Todo mundo responde uma pergunta inofensiva em poucas palavras.", "Todos responden una pregunta inofensiva en pocas palabras."),
    L("Your answer goes to somebody else, who writes what a judge, a doctor or a mother-in-law had asked you.", "Sua resposta vai pra outra pessoa, que escreve o que o juiz, o médico ou a sogra tinha perguntado.", "Tu respuesta le llega a otra persona, que escribe qué te había preguntado un juez, un doctor o tu suegra."),
    L("Read them out loud and vote. Each vote is a point for whoever twisted it, and the best one's victim gets 1 too.", "Leiam em voz alta e votem. Cada voto vale um ponto pra quem distorceu, e a vítima da melhor também ganha 1.", "Léanlas en voz alta y voten. Cada voto es un punto para quien la torció, y la víctima de la mejor también gana 1."),
  ],
  options: [voteOption],

  setup({ players, options, deck, rng }) {
    const s = { players, vote: options.vote, deck, pos: 0, round: 0, scores: players.map(() => 0) };
    newRound(s, rng);
    return s;
  },

  pending(s) {
    if (s.phase === "answer") return everyone(s).filter((seat) => byVictim(s, seat).answer == null);
    if (s.phase === "twist") return everyone(s).filter((seat) => byWriter(s, seat).question == null);
    return votePending(s);
  },
  aside: (s) => [{ t: "eyebrow", text: L("Round {n}", "Rodada {n}", "Ronda {n}", { n: s.round }) }, { t: "title", text: s.phase === "answer" ? L("Innocent answers, for now.", "Respostas inocentes, por enquanto.", "Respuestas inocentes, por ahora.") : s.phase === "twist" ? L("Somebody's words are being twisted.", "Tem alguém distorcendo as suas palavras.", "Alguien está torciendo tus palabras.") : L("The votes are coming in.", "Os votos estão chegando.", "Van llegando los votos.") }],

  view(s, seat) {
    if (isVoting(s)) {
      return {
        blocks: [
          { t: "title", text: L("Which one was worst?", "Qual foi a pior?", "¿Cuál fue la peor?") },
          ...(s.phase === "hands" ? [{ t: "text", text: L("On three, everyone points at whoever came out worst.", "No três, todo mundo aponta pra quem se deu pior.", "A la cuenta de tres, todos señalan a quien quedó peor.") }] : []),
          voteBlock(s, seat, s.posts.map((one, value) => ({ value, label: `${s.players[one.victim].name}: ${quote(one)}`, sub: one.question }))),
        ],
      };
    }
    switch (s.phase) {
      case "answer":
        return {
          blocks: [
            { t: "eyebrow", text: L("Just answer. It's harmless.", "É só responder. Não tem perigo.", "Solo responde. No pasa nada.") },
            { t: "card", text: byVictim(s, seat).item.ask, big: true },
            { t: "input", do: "answer", max: 60, placeholder: L("A few words", "Em poucas palavras", "En pocas palabras"), confirm: L("Send it", "Mandar", "Enviar") },
          ],
        };
      case "twist": {
        const one = byWriter(s, seat);
        return {
          blocks: [
            { t: "eyebrow", text: L("Invent the question that makes {who} look bad", "Invente a pergunta que faz {who} passar vergonha", "Inventa la pregunta que haga quedar mal a {who}", { who: s.players[one.victim].name }) },
            { t: "card", label: L("{who} answered", "{who} respondeu", "{who} respondió", { who: s.players[one.victim].name }), text: quote(one), big: true },
            { t: "note", text: L("{asker}…", "{asker}…", "{asker}…", { asker: one.item.who }) },
            { t: "input", do: "twist", max: 80, placeholder: L("The worst possible question", "A pior pergunta possível", "La peor pregunta posible"), confirm: L("Twist it", "Distorcer", "Torcerla") },
          ],
        };
      }
      case "show": {
        const last = s.at === s.posts.length - 1;
        return {
          blocks: [
            { t: "eyebrow", text: L("Read it out loud · {a} of {b}", "Leiam em voz alta · {a} de {b}", "Léanla en voz alta · {a} de {b}", { a: s.at + 1, b: s.posts.length }) },
            ...post(s, s.posts[s.at], true),
            { t: "buttons", items: [{ label: last ? L("Vote", "Votar", "Votar") : L("Next one", "Próxima", "Siguiente"), do: { type: "turn" }, kind: "primary" }] },
          ],
        };
      }
      case "result": {
        const best = winners(s).map((i) => s.posts[i]);
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "confetti" },
            ...post(s, best[0], true),
            { t: "text", text: L("Twisted by {who}.", "Distorcida por {who}.", "La torció {who}.", { who: s.players[best[0].writer].name }) },
            ...(best.length > 1 ? best.slice(1).flatMap((one) => [...post(s, one, false), { t: "text", text: L("Twisted by {who}.", "Distorcida por {who}.", "La torció {who}.", { who: s.players[one.writer].name }) }]) : []),
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next round", "Próxima rodada", "Siguiente ronda"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "answer":
        byVictim(s, seat).answer = action.value;
        if (s.posts.every((one) => one.answer != null)) go(s, "twist");
        return;
      case "twist":
        byWriter(s, seat).question = action.value;
        if (s.posts.every((one) => one.question != null)) go(s, "show");
        return;
      case "turn":
        s.at += 1;
        if (s.at < s.posts.length) return go(s, "show");
        return callVote(s, everyone(s), s.posts.map((one) => one.writer));
      case "next":
        return newRound(s, rng);
      default:
        voteAct(s, action, seat, () => {
          s.posts.forEach((one, i) => { if (s.tally[i].points) addScore(s, one.writer, s.tally[i].points); });
          winners(s).forEach((i) => addScore(s, s.posts[i].victim, 1));
          go(s, "result");
        });
    }
  },
};
