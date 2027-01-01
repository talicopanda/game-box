import { L, addScore, aloudOption, draw, go, missing, range, scoreBlock } from "../kit.js";

const everyone = (s) => range(s.players.length);
const author = (s) => s.authors[s.at];
const voters = (s) => everyone(s).filter((seat) => seat !== author(s));
const YES = L("Yes", "Sim", "Sí");
const NO = L("No", "Não", "No");

function newRound(s) {
  s.round += 1;
  const n = s.players.length;
  s.authors = s.style === "all" && !s.aloud ? range(n).map((i) => (i + s.round - 1) % n) : [(s.round - 1) % n];
  s.items = Object.fromEntries(s.authors.map((seat) => [seat, draw(s)]));
  s.at = 0;
  ask(s);
}

// `said` is about this round, so switching later can't change how it is shown.
function ask(s) {
  if (s.aloud) s.authors = s.authors.slice(0, 1); // one at a time, out loud
  s.ends = {};
  s.said = s.aloud;
  s.gains = {};
  go(s, s.aloud ? "say" : "write");
}

// The dilemma with the gap filled in, in every language. The typed part stays as it was.
const filled = (s) => {
  const { prompt } = s.items[author(s)];
  const end = s.ends[author(s)];
  if (end == null) return prompt;
  const fit = (text) => text.replace("____", () => end.trim().replace(/[.!?]+$/, ""));
  return L(fit(prompt.en), fit(prompt.pt), fit(prompt.es));
};
const dilemma = (s, big = true) => ({ t: "card", label: L("{who} asks", "{who} pergunta", "{who} pregunta", { who: s.players[author(s)].name }), text: filled(s), big });

function settle(s, yes) {
  const n = voters(s).length;
  const few = Math.min(yes, n - yes);
  s.yes = yes;
  s.even = few === Math.floor(n / 2);
  const points = s.even ? 3 : few ? 1 : 0;
  if (points) addScore(s, author(s), points);
  go(s, "result");
}

export default {
  id: "half",
  name: L("Fifty-Fifty", "Meio a Meio", "Mitad y mitad"),
  tagline: L("Finish a strange offer so that half the table says yes and half says no. Then hear them argue.", "Complete uma proposta estranha para que metade da mesa diga sim e metade diga não. Depois, ouça a discussão.", "Completa una oferta rara para que la mitad diga que sí y la otra que no. Luego escucha la discusión."),
  min: 3,
  max: 12,
  best: [5, 10],
  minutes: 15,
  passes: true,
  vibes: ["talk", "brain"],
  crowd: ["family", "new"],
  content: "half.json",
  how: [
    L("You get an offer with a gap, like “You can fly, but only ____”. Fill it in.", "Você recebe uma proposta com uma lacuna, como “Você pode voar, mas só ____”. Complete.", "Recibes una oferta con un hueco, como “Puedes volar, pero solo ____”. Complétala."),
    L("Everyone else secretly answers yes or no.", "Os outros respondem sim ou não em segredo.", "Los demás responden sí o no en secreto."),
    L("An even split is 3 points, any split at all is 1. If everybody agrees, nothing.", "Dividir a mesa bem no meio vale 3 pontos. Dividir de qualquer outra forma vale 1. Se todos concordarem, nada.", "Dividir la mesa justo a la mitad vale 3 puntos. Dividirla, 1. Si todos están de acuerdo, nada."),
  ],
  options: [
    aloudOption(L("No typing. Say your ending, and everyone votes with their thumbs.", "Sem escrever. Fale o seu final, e todo mundo vota com o polegar.", "Sin escribir. Di tu final, y todos votan con el pulgar.")),
    {
      id: "style", label: L("How to play", "Como jogar", "Cómo jugar"), default: (n, room) => (room ? "all" : "one"), when: (options) => !options.aloud,
      values: [
        { value: "one", label: L("One at a time", "Um de cada vez", "De a uno"), note: L("A different person writes each round. Best on one phone.", "Cada rodada, uma pessoa escreve. Ideal com um celular só.", "En cada ronda escribe una persona. Ideal con un solo celular.") },
        { value: "all", label: L("Everyone writes", "Todo mundo escreve", "Todos escriben"), note: L("All at once, then you vote on each one. Best with a phone each.", "Todos juntos, e depois vocês votam em cada uma. Ideal com um celular por pessoa.", "Todos a la vez, y luego votan cada una. Ideal con un celular por persona.") },
      ],
    },
  ],
  aloud: (s) => { if (["write", "say"].includes(s.phase)) ask(s); },

  setup({ players, options, deck }) {
    const s = { players, aloud: options.aloud, style: options.style, deck, pos: 0, round: 0, scores: players.map(() => 0) };
    newRound(s);
    return s;
  },

  pending: (s) => (s.phase === "write" ? missing(s.ends, s.authors) : s.phase === "vote" ? missing(s.votes, voters(s)) : []),
  aside: (s) => (s.phase === "write" ? [{ t: "eyebrow", text: L("Round {n}", "Rodada {n}", "Ronda {n}", { n: s.round }) }, { t: "title", text: L("A strange offer is on its way.", "Vem aí uma proposta estranha.", "Viene una oferta rara.") }] : [dilemma(s)]),

  view(s, seat) {
    switch (s.phase) {
      case "write":
        return {
          blocks: [
            { t: "eyebrow", text: L("Half should say yes, half no", "Metade deve dizer sim, metade não", "Que la mitad diga sí y la otra no") },
            { t: "card", text: s.items[seat].prompt, big: true },
            { t: "input", do: "end", max: 60, placeholder: L("What goes in the gap", "O que entra na lacuna", "Lo que va en el hueco"), confirm: L("Ask them", "Perguntar", "Preguntar") },
          ],
        };
      case "say": {
        const n = voters(s).length;
        return {
          blocks: [
            { t: "eyebrow", text: L("{who}, fill the gap out loud", "{who}, complete em voz alta", "{who}, complétala en voz alta", { who: s.players[author(s)].name }) },
            dilemma(s),
            { t: "text", text: L("Everyone else: on three, thumbs up for yes or down for no.", "Os outros: no três, polegar para cima se for sim, para baixo se for não.", "Los demás: a la cuenta de tres, pulgar arriba si es sí, abajo si es no.") },
            { t: "pick", do: "thumbs", instant: true, hint: L("How many thumbs up?", "Quantos polegares para cima?", "¿Cuántos pulgares arriba?"), options: range(n + 1).map((i) => ({ value: i, label: L(`${i}`, `${i}`, `${i}`) })) },
          ],
        };
      }
      case "vote":
        return { blocks: [dilemma(s), { t: "pick", do: "vote", layout: "sides", options: [{ value: "yes", label: YES, kind: "good" }, { value: "no", label: NO, kind: "bad" }], confirm: L("Lock it in", "Confirmar", "Confirmar") }] };
      case "result": {
        const side = (value) => voters(s).filter((one) => s.votes[one] === value);
        const n = voters(s).length;
        const last = s.at === s.authors.length - 1;
        const split = s.yes > 0 && s.yes < n;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.even ? "confetti" : "none" },
            { t: "title", big: true, text: s.even ? L("Split down the middle!", "Dividiu bem no meio!", "¡Justo a la mitad!") : split ? L("Split, but not evenly", "Dividiu, mas não por igual", "Dividida, pero no por igual") : s.yes ? L("Everybody says yes", "Todos disseram sim", "Todos dijeron que sí") : L("Everybody says no", "Todos disseram não", "Todos dijeron que no") },
            dilemma(s, false),
            ...(s.said ? [{ t: "split", label: L("Thumbs", "Polegares", "Pulgares"), a: s.yes, b: n - s.yes, la: YES, lb: NO }] : [{ t: "sides", a: { label: YES, seats: side("yes"), kind: "good" }, b: { label: NO, seats: side("no"), kind: "bad" } }]),
            ...(split ? [{ t: "text", text: L("The smaller side explains first.", "O lado menor se explica primeiro.", "El lado con menos votos explica primero.") }] : []),
            scoreBlock(s),
            { t: "buttons", items: [{ label: last ? L("Next round", "Próxima rodada", "Siguiente ronda") : L("Next offer", "Próxima proposta", "Siguiente oferta"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat }) {
    const call = () => { s.votes = {}; s.gains = {}; go(s, "vote"); };
    switch (action.type) {
      case "end":
        s.ends[seat] = action.value;
        if (!missing(s.ends, s.authors).length) call();
        return;
      case "thumbs":
        s.votes = {};
        return settle(s, action.value);
      case "vote":
        s.votes[seat] = action.value;
        if (!missing(s.votes, voters(s)).length) settle(s, Object.values(s.votes).filter((value) => value === "yes").length);
        return;
      case "next":
        s.at += 1;
        if (s.at < s.authors.length) call(); else newRound(s);
    }
  },
};
