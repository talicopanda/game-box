import { L, aloudOption, go, missing, range } from "../kit.js";

const everyone = (s) => range(s.players.length);

// Forgiving on purpose: accents, capitals and plurals shouldn't spoil a real match.
export const normal = (word) => word.normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase().replace(/(?<=.{3})s$/, "");

function fresh(s) {
  s.round += 1;
  s.trail = [];
  s.words = {};
  go(s, s.aloud ? "say" : "write");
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
  return L(`${head} and ${last}`, `${head} e ${last}`, `${head} ${/^“h?[ií](?!e)/i.test(last) ? "e" : "y"} ${last}`);
};

export default {
  id: "meld",
  name: L("Mind Meld", "Telepatia", "Telepatía"),
  tagline: L("Everyone says a word at once. Use those words to find a link, and repeat until you all say the same one.", "Todo mundo fala uma palavra ao mesmo tempo. Achem uma ligação e repitam até falarem a mesma.", "Todos dicen una palabra a la vez. Busquen una conexión y repitan hasta decir la misma."),
  min: 2,
  max: 4,
  best: [2, 3],
  minutes: 5,
  passes: true,
  vibes: ["couples", "team"],
  crowd: ["family", "new"],
  content: "fishbowl.json",
  how: [
    L("Everyone secretly writes a word, any word. Then you see them all at once.", "Cada um escreve uma palavra em segredo, qualquer uma. Depois todas aparecem juntas.", "Cada quien escribe en secreto una palabra, la que sea. Luego aparecen todas juntas."),
    L("Now everyone writes a word that connects them all. “Beach” and “night” might both lead to “moon”.", "Agora cada um escreve uma palavra que ligue todas elas. “Praia” e “noite” podem levar a “lua”.", "Ahora cada quien escribe una palabra que las conecte. “Playa” y “noche” pueden llevar a “luna”."),
    L("Keep going until you all write the same thing. No hints, no repeats.", "Continuem até todo mundo escrever a mesma. Sem dar dica, sem repetir palavra.", "Sigan hasta que todos escriban la misma. Sin dar pistas ni repetir palabras."),
  ],
  options: [aloudOption(L("No typing. On three, everyone says their word at once.", "Sem escrever. No três, todo mundo fala a palavra ao mesmo tempo.", "Sin escribir. A la cuenta de tres, todos dicen su palabra a la vez."))],
  aloud: (s) => { if (s.phase !== "match") fresh(s); },

  setup({ players, options, deck }) {
    const s = { players, aloud: options.aloud, round: 0, matches: 0, best: null, ideas: deck.slice(0, 24).map((item) => item.word) };
    fresh(s);
    return s;
  },

  pending: (s) => (s.phase === "write" ? missing(s.words, everyone(s)) : []),
  aside: (s) => [
    { t: "eyebrow", text: L("Try {n}", "Tentativa {n}", "Intento {n}", { n: s.trail.length + 1 }) },
    { t: "title", text: s.trail.length ? L("What connects {w}?", "O que liga {w}?", "¿Qué conecta {w}?", { w: quoted(s) }) : L("Any word at all.", "Qualquer palavra.", "La palabra que sea.") },
  ],

  finale: (s) => [
    { t: "fx", kind: s.matches ? "confetti" : "none" },
    { t: "eyebrow", text: L("Minds melded", "Mentes conectadas", "Mentes conectadas") },
    { t: "title", big: true, text: s.matches === 1 ? L("1 match", "1 conexão", "1 conexión") : L("{n} matches", "{n} conexões", "{n} conexiones", { n: s.matches }) },
    ...(s.matches ? [{ t: "text", text: s.best === 1 ? L("Best: first try. Suspicious.", "Recorde: de primeira. Suspeito.", "Récord: al primer intento. Sospechoso.") : L("Best: {n} tries.", "Recorde: {n} tentativas.", "Récord: {n} intentos.", { n: s.best }) }] : []),
  ],

  view(s, seat) {
    switch (s.phase) {
      case "write": {
        const first = !s.trail.length;
        return {
          blocks: [
            { t: "eyebrow", text: L("Try {n}", "Tentativa {n}", "Intento {n}", { n: s.trail.length + 1 }) },
            { t: "title", text: first ? L("Write any word. The first one that comes to mind.", "Escreva qualquer palavra. A primeira que vier à cabeça.", "Escribe cualquier palabra. La primera que se te ocurra.") : L("What connects {w}?", "O que liga {w}?", "¿Qué conecta {w}?", { w: quoted(s) }) },
            { t: "input", do: "word", max: 24, placeholder: L("One word", "Uma palavra", "Una palabra"), confirm: L("Lock it in", "Confirmar", "Confirmar"), hints: first ? s.ideas.slice(seat * 6, seat * 6 + 6) : undefined },
          ],
        };
      }
      case "say": {
        const first = !s.trail.length;
        return {
          blocks: [
            { t: "eyebrow", text: L("Try {n}", "Tentativa {n}", "Intento {n}", { n: s.trail.length + 1 }) },
            { t: "title", big: true, text: first ? L("Think of any word", "Pense em qualquer palavra", "Piensa en cualquier palabra") : L("What connects the words you just said?", "O que liga as palavras que vocês falaram?", "¿Qué conecta las palabras que acaban de decir?") },
            { t: "text", text: L("Got one? 3, 2, 1… everyone says it at the same time.", "Pensaram? 3, 2, 1… todo mundo fala ao mesmo tempo.", "¿Ya la tienen? 3, 2, 1… todos la dicen a la vez.") },
            { t: "buttons", items: [
              { label: L("Not yet, go again", "Ainda não, de novo", "Todavía no, otra vez"), do: { type: "miss" }, kind: "primary" },
              { label: L("Same word!", "Mesma palavra!", "¡La misma palabra!"), do: { type: "hit" }, kind: "good" },
            ] },
          ],
        };
      }
      case "reveal":
        return {
          blocks: [
            { t: "eyebrow", text: L("Try {n}", "Tentativa {n}", "Intento {n}", { n: s.trail.length }) },
            { t: "title", big: true, text: L("Not yet", "Ainda não", "Todavía no") },
            answers(s, s.trail.at(-1)),
            ...(s.trail.length > 1 ? [{ t: "text", text: L("Already used:", "Já usadas:", "Ya usadas:") }, { t: "chips", items: s.trail.slice(0, -1).flat() }] : []),
            { t: "buttons", items: [
              { label: L("Go again", "Tentar de novo", "Intentar otra vez"), do: { type: "again" }, kind: "primary" },
              { label: L("Close enough, count it", "Quase igual, vale", "Casi igual, cuenta"), do: { type: "count" }, kind: "quiet" },
            ] },
          ],
        };
      case "match":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "confetti" },
            { t: "eyebrow", text: s.trail.length === 1 ? L("First try!", "De primeira!", "¡Al primer intento!") : L("In {n} tries", "Em {n} tentativas", "En {n} intentos", { n: s.trail.length }) },
            { t: "title", big: true, text: s.close ? L("Close enough!", "Quase igual, valeu!", "¡Casi igual, cuenta!") : s.trail.at(-1)[0] ?? L("Same word!", "Mesma palavra!", "¡La misma palabra!") },
            ...(s.trail.at(-1).length ? [{ t: "text", text: L("How you got there:", "O caminho até aqui:", "El camino hasta aquí:") }, { t: "path", items: s.trail.map((words) => words.join(" · ")) }] : []),
            { t: "buttons", items: [{ label: L("New words", "Novas palavras", "Palabras nuevas"), do: { type: "fresh" }, kind: "primary" }] },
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
      // Spoken words aren't recorded, only how many tries it took.
      case "miss":
        s.trail.push([]);
        return go(s, "say");
      case "hit":
        s.trail.push([]);
        return matched(s);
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
