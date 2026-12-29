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
const word = (s) => ({ t: "secret", label: L("The word for both teams", "A palavra dos dois times"), text: s.item.word, sub: L("One-word clues only. No rhymes, no parts of the word.", "Só dicas de uma palavra. Sem rima, sem pedaço da palavra.") });
const board = (s, win) => ({ t: "teams", items: s.teams.map((seats, i) => ({ name: TEAMS[i], seats, score: s.points[i], tint: i, win: win === i })) });

export default {
  id: "duel",
  name: L("Word Duel", "Duelo de Palavras"),
  tagline: L("Two pairs, one word. Every clue makes it cheaper.", "Duas duplas, uma palavra. Cada dica vale menos."),
  min: 4,
  max: 8,
  best: [4, 6],
  minutes: 15,
  vibes: ["team", "loud"],
  content: "impostor.json",
  how: [
    L("Split into two teams. One person from each secretly sees the same word.", "Dividam-se em dois times. Uma pessoa de cada vê a mesma palavra em segredo."),
    L("Take turns giving your team one one-word clue. They get one guess.", "Revezem-se dando ao seu time uma dica de uma palavra. O time tem um palpite."),
    L("The word starts at 6 points and drops with every miss, and the other team heard your clue.", "A palavra começa valendo 6 pontos e cai a cada erro, e o outro time ouviu a sua dica."),
  ],
  options: [
    { id: "goal", label: L("Play to", "Jogar até"), default: 15, values: [10, 15, 25].map((n) => ({ value: n, label: L(`${n}`, `${n}`) })) },
    { id: "categories", type: "categories", label: L("Words about", "Palavras sobre"), default: null },
  ],

  setup({ players, options, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, points: [0, 0], goal: options.goal, phase: "teams" };
    s.teams = split(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "peek" ? missing(s.seen, givers(s)) : []),
  secret: (s, seat) => (s.phase === "clue" && givers(s).includes(seat) ? [word(s)] : null),
  aside: (s) => [{ t: "title", text: L("The clue-givers are looking at the word.", "Quem dá as dicas está vendo a palavra.") }, board(s)],

  finale(s) {
    const [a, b] = s.points;
    return [
      { t: "fx", kind: "confetti" },
      { t: "title", big: true, text: a === b ? L("It's a tie!", "Empate!") : L("{t} wins!", "{t} venceu!", { t: TEAMS[a > b ? 0 : 1] }) },
      board(s, a === b ? null : a > b ? 0 : 1),
    ];
  },

  view(s) {
    switch (s.phase) {
      case "teams":
        return {
          blocks: [
            { t: "title", text: L("Sit across from your team", "Sente de frente para o seu time") }, board(s),
            { t: "buttons", items: [{ label: L("Let's go", "Vamos lá"), do: { type: "begin" }, kind: "primary" }, { label: L("Shuffle teams", "Sortear de novo"), do: { type: "mix" }, kind: "quiet" }] },
          ],
        };
      case "peek":
        return { blocks: [word(s), { t: "buttons", items: [{ label: L("Got it", "Entendi"), do: { type: "seen" }, kind: "primary", peek: true }] }] };
      case "clue":
        return {
          blocks: [
            { t: "eyebrow", text: L("Worth {n}", "Valendo {n}", { n: s.worth }) },
            { t: "title", big: true, text: L("{who}, one word", "{who}, uma palavra", { who: s.players[givers(s)[s.team]].name }) },
            { t: "text", text: L("{t} gets one guess.", "{t} tem um palpite.", { t: TEAMS[s.team] }) },
            board(s, s.team),
            { t: "buttons", items: [
              { label: L("Got it, +{n}", "Acertou, +{n}", { n: s.worth }), do: { type: "got" }, kind: "good" },
              { label: s.worth > 1 ? L("Missed, other team", "Errou, outro time") : L("Missed", "Errou"), do: { type: "miss" }, kind: "bad" },
            ] },
          ],
        };
      case "result":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.winner == null ? "boom" : "confetti" },
            { t: "title", big: true, text: s.winner == null ? L("Nobody got it", "Ninguém acertou") : L("{t} +{n}", "{t} +{n}", { t: TEAMS[s.winner], n: s.worth }) },
            { t: "card", label: L("The word", "A palavra"), text: s.item.word, big: true },
            board(s, s.winner),
            { t: "buttons", items: [{ label: Math.max(...s.points) >= s.goal ? L("Final score", "Placar final") : L("Next word", "Próxima palavra"), do: { type: "next" }, kind: "primary" }] },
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
