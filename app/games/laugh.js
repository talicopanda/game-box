import { L, addScore, aloudOption, draw, go, names, range, scoreBlock, seatOptions, shuffle } from "../kit.js";
import { callVote, isVoting, voteAct, voteBlock, voteOption, votePending, winners } from "./applause.js";

const everyone = (s) => range(s.players.length);

// Everyone answers two prompts, each shared with a different person. Every third round is one
// prompt for the whole table.
function newRound(s, rng) {
  s.round += 1;
  s.big = s.round % 3 === 0;
  const order = shuffle(everyone(s), rng);
  s.duels = s.big ? [{ item: draw(s), seats: order }] : order.map((seat, i) => ({ item: draw(s), seats: [seat, order[(i + 1) % order.length]] }));
  s.at = 0;
  ask(s);
}

// `said` is about this round, so switching later can't change how it is shown. Prompts already
// voted on are left out when somebody switches in the middle.
function ask(s) {
  s.duels = s.duels.slice(s.at).map((duel) => ({ ...duel, answers: {} }));
  s.at = 0;
  s.said = s.aloud;
  s.gains = {};
  go(s, s.aloud ? "stage" : "write");
}

const jobs = (s, seat) => s.duels.flatMap((duel, i) => (duel.seats.includes(seat) && duel.answers[seat] == null ? [i] : []));
const duel = (s) => s.duels[s.at];
const prompt = (s, big = true) => ({ t: "card", text: duel(s).item.prompt, big });
const count = (s) => ({ t: "eyebrow", text: s.big ? L("Round {n}: everyone against everyone", "Rodada {n}: todos contra todos", "Ronda {n}: todos contra todos", { n: s.round }) : L("Round {n} · {a} of {b}", "Rodada {n} · {a} de {b}", "Ronda {n} · {a} de {b}", { n: s.round, a: s.at + 1, b: s.duels.length }) });

function open(s) {
  s.gains = {};
  if (s.said) return go(s, "stage");
  const { seats } = duel(s);
  callVote(s, s.big ? everyone(s) : everyone(s).filter((seat) => !seats.includes(seat)), seats);
}

function settle(s) {
  duel(s).seats.forEach((seat, i) => { if (s.tally[i].points) addScore(s, seat, s.tally[i].points); });
  s.sweep = !s.big && !s.said && s.voters.length > 1 && s.tally.some(({ voters }) => voters.length === s.voters.length);
  if (s.sweep) addScore(s, duel(s).seats[winners(s)[0]], 1);
  go(s, "result");
}

export default {
  id: "laugh",
  name: L("Last Laugh", "Quem Ri por Último", "Quien ríe al último"),
  tagline: L("Two people answer the same silly prompt in secret. Everyone else votes for the funnier one.", "Duas pessoas respondem à mesma pergunta engraçada em segredo. Os outros votam na melhor resposta.", "Dos personas responden en secreto la misma pregunta absurda. Los demás votan por la más graciosa."),
  min: 3,
  max: 10,
  best: [4, 8],
  minutes: 15,
  passes: true,
  vibes: ["loud"],
  crowd: ["family", "new"],
  content: "laugh.json",
  how: [
    L("You get two prompts. Write the funniest answer you can. Somebody else gets the same prompt.", "Você recebe duas perguntas. Escreva a resposta mais engraçada que puder. Outra pessoa recebe a mesma pergunta.", "Recibes dos preguntas. Escribe la respuesta más graciosa que puedas. Otra persona recibe la misma."),
    L("Both answers are shown without names. Everyone else picks a favorite, and each vote is a point.", "As duas respostas aparecem sem nome. Os outros escolhem a preferida, e cada voto vale um ponto.", "Las dos respuestas aparecen sin nombre. Los demás eligen su favorita, y cada voto es un punto."),
    L("Every third round, the whole table answers the same prompt.", "A cada três rodadas, a mesa inteira responde à mesma pergunta.", "Cada tres rondas, toda la mesa responde la misma pregunta."),
  ],
  options: [
    aloudOption(L("No typing. Two people face off and say their answers to the table.", "Sem escrever. Duas pessoas se enfrentam e dizem a resposta em voz alta.", "Sin escribir. Dos personas se enfrentan y dicen su respuesta a la mesa.")),
    voteOption,
  ],
  aloud: (s) => { if (["write", "stage"].includes(s.phase)) ask(s); },

  setup({ players, options, deck, rng }) {
    const s = { players, aloud: options.aloud, vote: options.vote, deck, pos: 0, round: 0, scores: players.map(() => 0) };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "write" ? everyone(s).filter((seat) => jobs(s, seat).length) : votePending(s)),
  aside: (s) => (s.phase === "write"
    ? [{ t: "eyebrow", text: L("Round {n}", "Rodada {n}", "Ronda {n}", { n: s.round }) }, { t: "title", text: L("Everyone is writing.", "As respostas estão sendo escritas.", "Están escribiendo las respuestas.") }]
    : [count(s), prompt(s), { t: "chips", big: true, items: duel(s).seats.map((seat) => duel(s).answers[seat]) }]),

  view(s, seat) {
    if (isVoting(s)) {
      const { seats, answers } = duel(s);
      return {
        blocks: [
          count(s),
          prompt(s, false),
          ...(s.phase === "hands" ? [{ t: "text", text: s.big ? L("Read them all out loud. On three, everyone shouts their favorite.", "Leiam todas em voz alta. No três, cada um grita a sua preferida.", "Léanlas todas en voz alta. A la cuenta de tres, cada quien grita su favorita.") : L("Read both out loud. On three, hold up one finger for the first or two for the second.", "Leiam as duas em voz alta. No três, mostrem um dedo para a primeira ou dois para a segunda.", "Lean las dos en voz alta. A la cuenta de tres, muestren un dedo por la primera o dos por la segunda.") }] : []),
          voteBlock(s, seat, seats.map((who, value) => ({ value, label: answers[who] }))),
        ],
      };
    }
    switch (s.phase) {
      case "write": {
        const mine = jobs(s, seat);
        const total = s.duels.filter((one) => one.seats.includes(seat)).length;
        return {
          sub: `p${mine[0]}`,
          blocks: [
            { t: "eyebrow", text: total > 1 ? L("Prompt {a} of {b}", "Pergunta {a} de {b}", "Pregunta {a} de {b}", { a: total - mine.length + 1, b: total }) : L("Everyone gets this one", "Esta é para todos", "Esta es para todos") },
            { t: "card", text: s.duels[mine[0]].item.prompt, big: true },
            { t: "input", do: "joke", max: 60, placeholder: L("Your funniest answer", "Sua resposta mais engraçada", "Tu respuesta más graciosa"), confirm: L("Send", "Enviar", "Enviar") },
          ],
        };
      }
      case "stage": {
        const { seats } = duel(s);
        return {
          blocks: [
            count(s),
            prompt(s),
            ...(s.big ? [] : [{ t: "pair", a: seats[0], b: seats[1], versus: true, link: L("vs.", "x", "vs.") }]),
            { t: "text", text: s.big ? L("Ten seconds to think. Then everyone says an answer, one at a time.", "Dez segundos para pensar. Depois, cada um fala a sua resposta.", "Diez segundos para pensar. Luego cada quien dice su respuesta.") : L("Ten seconds to think. {who} goes first.", "Dez segundos para pensar. {who} começa.", "Diez segundos para pensar. Empieza {who}.", { who: s.players[seats[0]].name }) },
            { t: "pick", do: "laughs", atLeast: 1, options: seatOptions(s, seats), hint: L("Who got the biggest laugh? In a tie, tap them all.", "De quem vocês riram mais? Se empatar, toquem em todos.", "¿Con quién se rieron más? Si hay empate, toquen a todos."), confirm: L("Lock it in", "Confirmar", "Confirmar") },
          ],
        };
      }
      case "result": {
        const { seats, answers } = duel(s);
        const won = winners(s).map((i) => seats[i]);
        const last = s.at === s.duels.length - 1;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "confetti" },
            { t: "crown", seats: won },
            { t: "title", big: true, text: s.sweep ? L("{who} got every vote!", "{who} recebeu todos os votos!", "¡{who} se llevó todos los votos!", { who: names(s, won) }) : names(s, won) },
            { t: "card", text: duel(s).item.prompt },
            ...(s.said ? [] : [{ t: "answers", items: seats.map((who, i) => ({ seat: who, text: answers[who], points: s.tally[i].points })).sort((a, b) => b.points - a.points).map(({ seat: who, text }) => ({ seat: who, text })) }]),
            scoreBlock(s),
            { t: "buttons", items: [{ label: last ? L("Next round", "Próxima rodada", "Siguiente ronda") : L("Next prompt", "Próxima pergunta", "Siguiente pregunta"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "joke":
        s.duels[jobs(s, seat)[0]].answers[seat] = action.value;
        if (!everyone(s).some((one) => jobs(s, one).length)) open(s);
        return;
      case "laughs": {
        const points = action.value.length > 1 ? 1 : 2;
        s.tally = duel(s).seats.map((one) => ({ points: action.value.includes(one) ? points : 0, voters: [] }));
        return settle(s);
      }
      case "next":
        s.at += 1;
        return s.at < s.duels.length ? open(s) : newRound(s, rng);
      default:
        voteAct(s, action, seat, () => settle(s));
    }
  },
};
