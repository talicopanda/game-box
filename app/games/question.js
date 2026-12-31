import { L, addScore, aloudOption, draw, go, missing, range, scoreBlock, seatOptions } from "../kit.js";
import { ballotBlocks, isVoting, voteAct, voteButtons, votePending, voteView } from "./suspects.js";

const everyone = (s) => range(s.players.length);

function newRound(s, rng) {
  s.round += 1;
  s.item = draw(s);
  s.gains = {};
  s.votes = null;
  s.odd = Math.floor(rng() * s.players.length);
  ask(s);
}

// `said` is about this round, so switching later can't change how it is shown.
function ask(s) {
  s.answers = {};
  s.said = s.aloud;
  go(s, "answer");
}

const answerText = (s, seat) => (s.item.kind === "player" ? s.players[s.answers[seat]].name : s.answers[seat]);
const answers = (s) => (s.said ? [] : [{ t: "answers", items: everyone(s).map((seat) => ({ seat, text: answerText(s, seat) })) }]);
const question = (s, seat) => (seat === s.odd ? s.item.fake : s.item.real);

export default {
  id: "question",
  name: L("Wrong Question", "Pergunta Trocada", "Pregunta cambiada"),
  tagline: L("Everyone answers a secret question, but one person got a different one. Compare answers and find them.", "Todo mundo responde uma pergunta secreta, mas alguém recebeu outra. Comparem as respostas e descubram quem.", "Todos responden una pregunta secreta, pero alguien recibió otra. Comparen respuestas y descubran quién."),
  min: 3,
  max: 12,
  best: [4, 10],
  minutes: 5,
  passes: true,
  vibes: ["bluff", "talk"],
  crowd: ["new"],
  content: "question.json",
  how: [
    L("Everyone privately answers a question. One person gets a different one and isn't told.", "Todo mundo responde uma pergunta em segredo. Uma pessoa recebe outra e nem fica sabendo.", "Todos responden una pregunta en secreto. A una persona le toca otra y ni se entera."),
    L("All the answers go on the table, then the real question appears. Someone starts sweating.", "As respostas vão pra mesa e aí aparece a pergunta verdadeira. Alguém começa a suar.", "Las respuestas van a la mesa y aparece la pregunta verdadera. Alguien empieza a sudar."),
    L("Defend your answer, however strange it looks. Then vote.", "Defenda sua resposta, por mais estranha que pareça. Depois votem.", "Defiende tu respuesta, por rara que parezca. Después voten."),
  ],
  options: [aloudOption(L("No typing. Read your question in secret, then say your answer.", "Sem escrever. Leia sua pergunta em segredo e fale a resposta.", "Sin escribir. Lee tu pregunta en secreto y di tu respuesta."))],
  aloud: (s) => { if (s.phase === "answer") ask(s); },

  setup({ players, options, deck, rng }) {
    const s = { players, aloud: options.aloud, deck, pos: 0, round: 0, scores: players.map(() => 0) };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "answer" ? missing(s.answers, everyone(s)) : votePending(s)),
  // Said out loud, people may want to check what they were asked. Not once the real one is out.
  secret: (s, seat) => (s.said && s.phase === "table" ? [{ t: "card", label: L("Your question", "Sua pergunta", "Tu pregunta"), text: question(s, seat), big: true }] : null),

  view(s, seat) {
    if (isVoting(s)) return voteView(s, seat, L("Who had the wrong question?", "Quem recebeu a pergunta trocada?", "¿A quién le tocó la pregunta cambiada?"));
    switch (s.phase) {
      case "answer": {
        const mine = { t: "card", text: question(s, seat), big: true };
        const eyebrow = { t: "eyebrow", text: L("Only you can see this", "Só você está vendo isso", "Solo tú ves esto") };
        if (s.said) {
          return {
            blocks: [
              eyebrow, mine,
              { t: "text", text: L("Decide on your answer now, but don't say it yet.", "Decida sua resposta agora, mas não fale ainda.", "Decide tu respuesta ahora, pero no la digas todavía.") },
              { t: "buttons", items: [{ label: L("I've got my answer", "Já sei minha resposta", "Ya tengo mi respuesta"), do: { type: "ready" }, kind: "primary" }] },
            ],
          };
        }
        const ask = s.item.kind === "player"
          ? { t: "pick", do: "answer", options: seatOptions(s, everyone(s)), confirm: L("Lock it in", "Confirmar", "Confirmar") }
          : { t: "input", do: "answer", mode: s.item.kind, max: s.item.kind === "number" ? 9 : 60, placeholder: s.item.kind === "number" ? L("A number", "Um número", "Un número") : L("Keep it short", "Resposta curta", "Respuesta corta"), confirm: L("Lock it in", "Confirmar", "Confirmar") };
        return { blocks: [eyebrow, mine, ask] };
      }
      case "table":
        return {
          blocks: [
            { t: "eyebrow", text: L("Round {n}", "Rodada {n}", "Ronda {n}", { n: s.round }) },
            { t: "title", text: !s.said ? L("Here's what everyone said.", "Olha o que o pessoal respondeu.", "Esto es lo que respondieron.")
              : s.item.kind === "player" ? L("On three, everyone points at their answer", "No três, cada um aponta pra sua resposta", "A la cuenta de tres, cada quien señala su respuesta")
                : L("One at a time, say your answer", "Um de cada vez, falem a resposta", "Por turnos, digan su respuesta") },
            ...(s.said ? [{ t: "text", text: L("Just the answer, not the question. And no changing it now.", "Só a resposta, sem contar a pergunta. E não vale mudar agora.", "Solo la respuesta, sin decir la pregunta. Y ya no se vale cambiarla.") }] : []),
            ...answers(s),
            { t: "buttons", items: [{ label: L("Show the question", "Mostrar a pergunta", "Mostrar la pregunta"), do: { type: "show" }, kind: "primary" }] },
          ],
        };
      case "discuss":
        return {
          blocks: [
            { t: "card", label: L("The real question", "A pergunta verdadeira", "La pregunta verdadera"), text: s.item.real },
            ...answers(s),
            { t: "text", text: L("One at a time: explain yourself.", "Um de cada vez: explique a sua resposta.", "Por turnos: explica tu respuesta.") },
            voteButtons(),
          ],
        };
      case "result": {
        const caught = s.accused[0] === s.odd;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: caught ? "confetti" : "boom" },
            { t: "eyebrow", text: caught ? L("Caught!", "Pegaram no flagra!", "¡Qué buen ojo!") : L("Smooth talker", "Que lábia", "Qué labia") },
            { t: "title", big: true, text: L("{who} had the wrong question", "{who} recebeu a pergunta trocada", "A {who} le tocó la pregunta cambiada", { who: s.players[s.odd].name }) },
            { t: "card", label: L("Theirs was", "A pergunta trocada era", "La pregunta cambiada era"), text: s.item.fake, ...(s.said ? {} : { sub: L("They said: {a}", "Resposta: {a}", "Respuesta: {a}", { a: answerText(s, s.odd) }) }) },
            ...ballotBlocks(s),
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next round", "Próxima rodada", "Siguiente ronda"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "ready":
      case "answer":
        s.answers[seat] = s.said ? true : action.value;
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
