import { L, draw, go, missing, range, shuffle } from "../kit.js";
import { TEAMS } from "./fishbowl.js";

const TOP = 6;

function newWord(s) {
  s.round += 1;
  s.item = draw(s);
  s.seen = {};
  s.worth = TOP;
  s.team = (s.round - 1) % 2;
  s.winner = null;
  go(s, "peek");
}

const givers = (s) => s.teams.map((team) => team[(s.round - 1) % team.length]);
const word = (s) => ({ t: "secret", label: L("The word for both teams", "A palavra dos dois times", "La palabra de los dos equipos"), text: s.item.word, sub: L("One-word clues only. No rhymes, no parts of the word.", "Só dicas de uma palavra. Não vale rima nem pedaço da palavra.", "Solo pistas de una palabra. No valen rimas ni partes de la palabra.") });
const board = (s, win) => ({ t: "teams", items: s.teams.map((seats, i) => ({ name: TEAMS[i], seats, score: s.points[i], tint: i, win: win === i })) });

export default {
  id: "duel",
  name: L("Word Duel", "Duelo de Palavras", "Duelo de palabras"),
  tagline: L("Two teams race to guess the same word from one-word clues. Every wrong guess makes it worth less.", "Dois times tentam adivinhar a mesma palavra com dicas de uma palavra só. Cada erro vale um ponto a menos.", "Dos equipos intentan adivinar la misma palabra con pistas de una sola palabra. Cada error vale un punto menos."),
  min: 4,
  max: 8,
  best: [4, 6],
  minutes: 15,
  passes: true,
  vibes: ["team", "loud"],
  crowd: ["family", "new"],
  content: "impostor.json",
  how: [
    L("Split into two teams. One person from each secretly sees the same word.", "Dois times. Uma pessoa de cada um vê a mesma palavra em segredo.", "Dos equipos. Una persona de cada uno ve la misma palabra en secreto."),
    L("Teams take turns: a one-word clue, then one guess.", "Um time de cada vez: uma dica de uma palavra só, um palpite só.", "Un equipo a la vez: una pista de una sola palabra, un solo intento."),
    L("The word is worth 6 points, minus one for every miss. And the other team hears every clue.", "A palavra vale 6 pontos, menos um a cada erro. E o outro time ouve todas as dicas.", "La palabra vale 6 puntos, uno menos por cada error. Y el otro equipo oye todas las pistas."),
  ],
  options: [
    { id: "goal", label: L("Play to", "Pontos pra vencer", "Puntos para ganar"), default: 15, values: [10, 15, 25].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
    { id: "categories", type: "categories", label: L("Words about", "Palavras sobre", "Palabras sobre"), default: null },
  ],

  setup({ players, options, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, points: [0, 0], goal: options.goal, phase: "teams" };
    s.teams = split(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "peek" ? missing(s.seen, givers(s)) : []),
  secret: (s, seat) => (s.phase === "clue" && givers(s).includes(seat) ? [word(s)] : null),
  aside: (s) => [{ t: "title", text: L("The clue-givers are looking at the word.", "Quem dá as dicas está vendo a palavra.", "Quienes dan las pistas están viendo la palabra.") }, board(s)],

  finale(s) {
    const [a, b] = s.points;
    return [
      { t: "fx", kind: "confetti" },
      { t: "title", big: true, text: a === b ? L("It's a tie!", "Empate!", "¡Empate!") : L("{t} wins!", "{t} venceu!", "¡Ganó el {t}!", { t: TEAMS[a > b ? 0 : 1] }) },
      board(s, a === b ? null : a > b ? 0 : 1),
    ];
  },

  view(s) {
    switch (s.phase) {
      case "teams":
        return {
          blocks: [
            { t: "title", text: L("Sit across from your team", "Sente de frente pro seu time", "Siéntate frente a tu equipo") }, board(s),
            { t: "buttons", items: [{ label: L("Let's go", "Vamos lá", "Vamos"), do: { type: "begin" }, kind: "primary" }, { label: L("Shuffle teams", "Sortear de novo", "Mezclar equipos"), do: { type: "mix" }, kind: "quiet" }] },
          ],
        };
      case "peek":
        return { blocks: [word(s), { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary", peek: true }] }] };
      case "clue":
        return {
          blocks: [
            { t: "eyebrow", text: L("Worth {n}", "Valendo {n}", "Vale {n}", { n: s.worth }) },
            { t: "title", big: true, text: L("{who}, one word", "{who}, uma palavra", "{who}, una palabra", { who: s.players[givers(s)[s.team]].name }) },
            { t: "text", text: L("{t} gets one guess.", "{t}: um palpite só.", "{t}: un solo intento.", { t: TEAMS[s.team] }) },
            board(s, s.team),
            { t: "buttons", items: [
              { label: L("Got it, +{n}", "Acertou, +{n}", "Acertó, +{n}", { n: s.worth }), do: { type: "got" }, kind: "good" },
              { label: s.worth > 1 ? L("Missed, other team's up", "Errou, passa a vez", "Falló, pasa el turno") : L("Missed", "Errou", "Falló"), do: { type: "miss" }, kind: "bad" },
            ] },
          ],
        };
      case "result":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.winner == null ? "boom" : "confetti" },
            { t: "title", big: true, text: s.winner == null ? L("Nobody got it", "Ninguém acertou", "Nadie acertó") : L("{t} +{n}", "{t} +{n}", "{t} +{n}", { t: TEAMS[s.winner], n: s.worth }) },
            { t: "card", label: L("The word", "A palavra", "La palabra"), text: s.item.word, big: true },
            board(s, s.winner),
            { t: "buttons", items: [{ label: Math.max(...s.points) >= s.goal ? L("Final score", "Placar final", "Marcador final") : L("Next word", "Próxima palavra", "Siguiente palabra"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "mix":
        s.teams = split(s, rng);
        return go(s, "teams");
      case "begin":
        return newWord(s);
      case "seen":
        s.seen[seat] = true;
        if (!missing(s.seen, givers(s)).length) go(s, "clue");
        return;
      case "got":
        s.winner = s.team;
        s.points[s.team] += s.worth;
        return go(s, "result");
      case "miss":
        s.worth -= 1;
        s.team = 1 - s.team;
        return go(s, s.worth ? "clue" : "result");
      case "next":
        if (Math.max(...s.points) < s.goal) return newWord(s);
        s.over = true;
        s.step += 1;
    }
  },
};

function split(s, rng) {
  const mixed = shuffle(range(s.players.length), rng);
  return [mixed.filter((_, i) => i % 2 === 0), mixed.filter((_, i) => i % 2)];
}
