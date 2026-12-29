import { L, addScore, draw, go, missing, range, scoreBlock, seatOptions } from "../kit.js";
import { ballotBlocks, isVoting, voteAct, voteButtons, votePending, voteView } from "./suspects.js";

const everyone = (s) => range(s.players.length);

function newRound(s, rng) {
  s.round += 1;
  s.item = draw(s);
  s.gains = {};
  s.answers = {};
  s.votes = null;
  s.odd = Math.floor(rng() * s.players.length);
  go(s, "answer");
}

const answerText = (s, seat) => (s.item.kind === "player" ? s.players[s.answers[seat]].name : s.answers[seat]);
const answers = (s) => ({ t: "answers", items: everyone(s).map((seat) => ({ seat, text: answerText(s, seat) })) });

export default {
  id: "question",
  name: L("Wrong Question", "Pergunta Trocada"),
  tagline: L("Everyone answers. One of you got a different question.", "Todo mundo responde. Alguém recebeu outra pergunta."),
  min: 3,
  max: 12,
  best: [4, 10],
  minutes: 5,
  vibes: ["bluff", "talk"],
  content: "question.json",
  how: [
    L("Everyone privately answers a question. One person gets a different one and isn't told.", "Cada um responde uma pergunta em segredo. Uma pessoa recebe outra e não sabe disso."),
    L("All the answers go on the table, then the real question appears. Someone starts sweating.", "As respostas vão para a mesa e a pergunta verdadeira aparece. Alguém começa a suar."),
    L("Defend your answer, however strange it looks. Then vote.", "Defenda sua resposta, por mais estranha que pareça. Depois votem."),
  ],
  options: [],

  setup({ players, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0) };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "answer" ? missing(s.answers, everyone(s)) : votePending(s)),

  view(s, seat) {
    if (isVoting(s)) return voteView(s, seat, L("Who had the wrong question?", "Quem recebeu a pergunta trocada?"));
    switch (s.phase) {
      case "answer": {
        const question = seat === s.odd ? s.item.fake : s.item.real;
        const ask = s.item.kind === "player"
          ? { t: "pick", do: "answer", options: seatOptions(s, everyone(s)), confirm: L("Lock it in", "Confirmar") }
          : { t: "input", do: "answer", mode: s.item.kind, max: s.item.kind === "number" ? 9 : 60, placeholder: s.item.kind === "number" ? L("A number", "Um número") : L("Keep it short", "Seja breve"), confirm: L("Lock it in", "Confirmar") };
        return { blocks: [{ t: "eyebrow", text: L("Only you can see this", "Só você está vendo isto") }, { t: "card", text: question, big: true }, ask] };
      }
      case "table":
        return {
          blocks: [
            { t: "eyebrow", text: L("Round {n}", "Rodada {n}", { n: s.round }) },
            { t: "title", text: L("Here's what everyone said.", "Foi isto que cada um respondeu.") },
            answers(s),
            { t: "buttons", items: [{ label: L("Show the question", "Mostrar a pergunta"), do: { type: "show" }, kind: "primary" }] },
          ],
        };
      case "discuss":
        return {
          blocks: [
            { t: "card", label: L("The real question", "A pergunta verdadeira"), text: s.item.real },
            answers(s),
            { t: "text", text: L("One at a time: explain yourself.", "Um de cada vez: explique-se.") },
            voteButtons(),
          ],
        };
      case "result": {
        const caught = s.accused[0] === s.odd;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: caught ? "confetti" : "boom" },
            { t: "eyebrow", text: caught ? L("Caught!", "Pegaram!") : L("Smooth talker", "Que lábia") },
            { t: "title", big: true, text: L("{who} had the wrong question", "{who} recebeu a pergunta trocada", { who: s.players[s.odd].name }) },
            { t: "card", label: L("Theirs was", "A trocada era"), text: s.item.fake, sub: L("They said: {a}", "Resposta: {a}", { a: answerText(s, s.odd) }) },
            ...ballotBlocks(s),
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next round", "Próxima rodada"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "answer":
        s.answers[seat] = action.value;
        if (!missing(s.answers, everyone(s)).length) go(s, "table");
        return;
      case "show":
        return go(s, "discuss");
      case "next":
        return newRound(s, rng);
      default:
        voteAct(s, action, seat, {
          count: 1,
          done() {
            if (s.accused[0] === s.odd) everyone(s).filter((i) => i !== s.odd).forEach((i) => addScore(s, i, 1));
            else addScore(s, s.odd, 2);
            go(s, "result");
          },
        });
    }
  },
};
