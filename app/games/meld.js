import { L, go, missing, range } from "../kit.js";

const everyone = (s) => range(s.players.length);

// Forgiving on purpose: accents, capitals and plurals shouldn't spoil a real match.
export const normal = (word) => word.normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase().replace(/(?<=.{3})s$/, "");

function fresh(s) {
  s.round += 1;
  s.trail = [];
  s.words = {};
  go(s, "write");
}

function matched(s, close = false) {
  s.close = close;
  s.best = Math.min(s.best ?? Infinity, s.trail.length);
  s.matches += 1;
  go(s, "match");
}

const answers = (s, words) => ({ t: "answers", items: everyone(s).map((seat) => ({ seat, text: words[seat] })) });
const quoted = (s) => {
  const list = s.trail.at(-1).map((word) => `“${word}”`);
  const last = list.at(-1);
  const head = list.slice(0, -1).join(", ");
  return L(`${head} and ${last}`, `${head} e ${last}`);
};

export default {
  id: "meld",
  name: L("Mind Meld", "Telepatia"),
  tagline: L("Start miles apart. Land on the same word.", "Comecem longe. Cheguem à mesma palavra."),
  min: 2,
  max: 4,
  best: [2, 3],
  minutes: 5,
  vibes: ["couples", "team"],
  content: "fishbowl.json",
  how: [
    L("Everyone secretly writes any word at all. Reveal them together.", "Cada um escreve uma palavra qualquer em segredo. Revelem juntos."),
    L("Now everyone writes the word that connects the ones on the table. “Beach” and “night” might both lead to “moon”.", "Agora cada um escreve a palavra que liga as que estão na mesa. “Praia” e “noite” podem levar a “lua”."),
    L("Keep going until you all write the same thing. No hints, no repeats.", "Continuem até todos escreverem a mesma coisa. Sem dicas, sem repetir."),
  ],
  options: [],

  setup({ players, deck }) {
    const s = { players, round: 0, matches: 0, best: null, ideas: deck.slice(0, 24).map((item) => item.word) };
    fresh(s);
    return s;
  },

  pending: (s) => (s.phase === "write" ? missing(s.words, everyone(s)) : []),
  aside: (s) => [
    { t: "eyebrow", text: L("Try {n}", "Tentativa {n}", { n: s.trail.length + 1 }) },
    { t: "title", text: s.trail.length ? L("What connects {w}?", "O que liga {w}?", { w: quoted(s) }) : L("Any word at all.", "Qualquer palavra.") },
  ],

  finale: (s) => [
    { t: "fx", kind: s.matches ? "confetti" : "none" },
    { t: "eyebrow", text: L("Minds melded", "Mentes conectadas") },
    { t: "title", big: true, text: s.matches === 1 ? L("1 match", "1 sintonia") : L("{n} matches", "{n} sintonias", { n: s.matches }) },
    ...(s.matches ? [{ t: "text", text: s.best === 1 ? L("Best: first try. Suspicious.", "Recorde: de primeira. Suspeito.") : L("Best: {n} tries.", "Recorde: {n} tentativas.", { n: s.best }) }] : []),
  ],

  view(s, seat) {
    switch (s.phase) {
      case "write": {
        const first = !s.trail.length;
        return {
          blocks: [
            { t: "eyebrow", text: L("Try {n}", "Tentativa {n}", { n: s.trail.length + 1 }) },
            { t: "title", text: first ? L("Write any word. The first one in your head.", "Escreva qualquer palavra. A primeira que vier.") : L("What connects {w}?", "O que liga {w}?", { w: quoted(s) }) },
            { t: "input", do: "word", max: 24, placeholder: L("One word", "Uma palavra"), confirm: L("Lock it in", "Confirmar"), hints: first ? s.ideas.slice(seat * 6, seat * 6 + 6) : undefined },
          ],
        };
      }
      case "reveal":
        return {
          blocks: [
            { t: "eyebrow", text: L("Try {n}", "Tentativa {n}", { n: s.trail.length }) },
            { t: "title", big: true, text: L("Not yet", "Ainda não") },
            answers(s, s.trail.at(-1)),
            ...(s.trail.length > 1 ? [{ t: "text", text: L("Already used:", "Já usadas:") }, { t: "chips", items: s.trail.slice(0, -1).flat() }] : []),
            { t: "buttons", items: [
              { label: L("Go again", "De novo"), do: { type: "again" }, kind: "primary" },
              { label: L("Close enough, count it", "Foi quase, vale"), do: { type: "count" }, kind: "quiet" },
            ] },
          ],
        };
      case "match":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "confetti" },
            { t: "eyebrow", text: s.trail.length === 1 ? L("First try!", "De primeira!") : L("In {n} tries", "Em {n} tentativas", { n: s.trail.length }) },
            { t: "title", big: true, text: s.close ? L("Close enough!", "Foi quase, valeu!") : s.trail.at(-1)[0] },
            { t: "text", text: L("How you got there:", "O caminho até aqui:") },
            { t: "path", items: s.trail.map((words) => words.join(" · ")) },
            { t: "buttons", items: [{ label: L("New words", "Novas palavras"), do: { type: "fresh" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat }) {
    switch (action.type) {
      case "word":
        s.words[seat] = action.value;
        if (missing(s.words, everyone(s)).length) return;
        s.trail.push(everyone(s).map((i) => s.words[i]));
        s.words = {};
        return new Set(s.trail.at(-1).map(normal)).size === 1 ? matched(s) : go(s, "reveal");
      case "again":
        return go(s, "write");
      case "count":
        return matched(s, true);
      case "fresh":
        s.ideas = [...s.ideas.slice(5), ...s.ideas.slice(0, 5)];
        return fresh(s);
    }
  },
};
