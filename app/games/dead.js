import { L, draw, go, levelName } from "../kit.js";

function newStory(s) {
  s.item = draw(s);
  s.clues = 0;
  go(s, "read");
}

function nextRound(s) {
  s.round += 1;
  s.teller = (s.teller + 1) % s.players.length;
  newStory(s);
}

const riddle = (s) => ({ t: "card", label: L("{t} · {d}", "{t} · {d}", { t: s.item.title, d: levelName(s.item) }), text: s.item.riddle, big: true });
const truth = (s) => ({ t: "secret", label: L("What really happened", "O que aconteceu de verdade"), text: s.item.twist, sub: s.item.solution });

export default {
  id: "dead",
  name: L("Dead Ends", "Fim da Linha"),
  tagline: L("A strange ending. Only yes or no can explain it.", "Um final estranho. Só sim ou não explica."),
  min: 2,
  max: 12,
  best: [2, 8],
  minutes: 10,
  vibes: ["couples", "brain", "talk", "team"],
  content: "dead.json",
  how: [
    L("One person reads how a strange story ends, and secretly learns what really happened.", "Uma pessoa lê o final de uma história estranha e descobre em segredo o que aconteceu."),
    L("Everyone else asks questions. The only answers are “yes”, “no” and “doesn't matter”.", "Os outros fazem perguntas. As únicas respostas são “sim”, “não” e “não importa”."),
    L("Piece it together. If you hit a wall, ask for a clue.", "Montem o quebra-cabeça. Se travarem, peçam uma pista."),
  ],
  options: [
    { id: "levels", type: "levels", label: L("Difficulty", "Dificuldade"), default: null },
    { id: "categories", type: "categories", label: L("Stories", "Histórias"), default: null },
  ],

  setup({ players, deck, rng }) {
    const s = { players, deck, pos: 0, round: 1, solved: 0, teller: Math.floor(rng() * players.length) };
    newStory(s);
    return s;
  },

  pending: (s) => (s.phase === "read" ? [s.teller] : []),
  secret: (s, seat) => (s.phase === "ask" && seat === s.teller ? [truth(s)] : null),
  aside: (s) => [
    { t: "eyebrow", text: L("Story {n}", "História {n}", { n: s.round }) },
    { t: "title", text: L("{who} is finding out what happened.", "{who} está descobrindo o que aconteceu.", { who: s.players[s.teller].name }) },
  ],

  finale: (s) => [
    { t: "fx", kind: s.solved ? "confetti" : "none" },
    { t: "eyebrow", text: L("Case closed", "Caso encerrado") },
    { t: "title", big: true, text: s.solved === 1 ? L("1 story solved", "1 história resolvida") : L("{n} stories solved", "{n} histórias resolvidas", { n: s.solved }) },
  ],

  view(s) {
    const who = s.players[s.teller].name;
    switch (s.phase) {
      case "read":
        return {
          blocks: [
            riddle(s), truth(s),
            { t: "buttons", items: [
              { label: L("I know what happened", "Já sei o que aconteceu"), do: { type: "ready" }, kind: "primary", peek: true },
              { label: L("Different story", "Outra história"), do: { type: "swap" }, kind: "quiet" },
            ] },
          ],
        };
      case "ask": {
        const left = s.item.clues.length - s.clues;
        return {
          blocks: [
            riddle(s),
            // Newest clue first: on a small phone the rest may be below the fold.
            ...(s.clues
              ? s.item.clues.slice(0, s.clues).reverse().map((text) => ({ t: "note", text }))
              : [{ t: "text", text: L("Ask **{who}** anything. Only “yes”, “no” or “doesn't matter”.", "Perguntem o que quiserem a **{who}**. Só vale “sim”, “não” ou “não importa”.", { who }) }]),
            { t: "buttons", items: [
              { label: L("They cracked it", "Descobriram"), do: { type: "solved", value: true }, by: s.teller, kind: "primary" },
              left
                ? { label: L("Give a clue ({n} left)", "Dar uma pista (restam {n})", { n: left }), do: { type: "clue" }, by: s.teller, kind: "quiet" }
                : { label: L("We give up", "Desistimos"), do: { type: "solved", value: false }, by: s.teller, kind: "quiet" },
            ] },
          ],
        };
      }
      case "result":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.won ? "confetti" : "boom" },
            { t: "eyebrow", text: !s.won ? L("It got away", "Escapou") : s.clues ? L("Solved with a little help", "Resolvido com uma ajudinha") : L("Solved without a single clue", "Resolvido sem nenhuma pista") },
            { t: "card", label: L("What really happened", "O que aconteceu de verdade"), text: s.item.twist, sub: s.item.solution, big: true },
            { t: "buttons", items: [{ label: L("Next story", "Próxima história"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action) {
    switch (action.type) {
      case "swap":
        return newStory(s);
      case "ready":
        return go(s, "ask");
      case "clue":
        s.clues += 1;
        return go(s, "ask");
      case "solved":
        s.won = action.value;
        if (s.won) s.solved += 1;
        return go(s, "result");
      case "next":
        return nextRound(s);
    }
  },
};
