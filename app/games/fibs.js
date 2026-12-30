import { L, addScore, draw, go, missing, range, scoreBlock, shuffle } from "../kit.js";
import { normal } from "./meld.js";

const everyone = (s) => range(s.players.length);
const ARTICLE = /^(a|an|the|their|your|o|os|as|um|uma|uns|umas|el|la|los|las|un|una|unos|unas)\s+/i;
export const plain = (text) => normal(text.trim().replace(ARTICLE, ""));

// Close counts: "cards" gives away "playing cards".
export function tooClose(lie, truth) {
  const guess = plain(lie);
  return [truth.en, truth.pt, truth.es].map(plain).some((real) => guess === real || guess.includes(real) || (guess.length > 3 && real.includes(guess)));
}

// Everything on the ballot is written the same way, so style can't give it away.
const tidy = (text) => {
  const trimmed = text.trim().replace(/[.!]+$/, "");
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};
const tidyPair = (pair) => L(tidy(pair.en), tidy(pair.pt), tidy(pair.es));

function newRound(s) {
  s.round += 1;
  s.item = draw(s);
  s.lies = {};
  s.retry = {};
  s.votes = {};
  s.gains = {};
  go(s, "write");
}

function openBallot(s, rng) {
  const lies = new Map();
  for (const seat of everyone(s)) {
    const key = plain(s.lies[seat]);
    if (lies.has(key)) lies.get(key).by.push(seat);
    else lies.set(key, { label: tidy(s.lies[seat]), by: [seat] });
  }
  // Small tables get a few of our own lies, or there'd be nothing to choose from.
  const house = s.item.decoys.filter((pair) => ![pair.en, pair.pt, pair.es].some((text) => lies.has(plain(text))));
  const extra = house.slice(0, Math.max(0, 4 - lies.size)).map((pair) => ({ label: tidyPair(pair), by: [] }));
  s.ballot = shuffle([{ label: tidyPair(s.item.truth), by: [], real: true }, ...lies.values(), ...extra], rng);
  go(s, "vote");
}

const fact = (s, big = true) => ({ t: "card", text: s.item.fact, big });

export default {
  id: "fibs",
  name: L("Fibs", "Lorota", "Puras mentiras"),
  tagline: L("A weird true fact has a blank. Write a fake answer, then find the real one among everyone's lies.", "Um fato real e bizarro tem uma lacuna. Invente uma resposta e ache a verdadeira no meio das mentiras.", "A un dato real y absurdo le falta una parte. Inventa una respuesta y encuentra la verdadera."),
  min: 2,
  max: 10,
  best: [3, 8],
  minutes: 15,
  vibes: ["brain", "bluff"],
  content: "fibs.json",
  how: [
    L("You get a strange but true fact with a piece missing.", "Aparece um fato estranho, mas verdadeiro, com um pedaço faltando.", "Sale un dato raro pero real, con una parte en blanco."),
    L("Everyone secretly invents an answer that could pass for real.", "Todo mundo inventa em segredo uma resposta que pareça verdade.", "Cada quien inventa en secreto una respuesta que podría ser verdad."),
    L("Find the truth for 2 points. Win 1 more for everyone who falls for your lie.", "Achar a verdade vale 2 pontos. Cada pessoa que cair na sua mentira vale mais 1.", "Encontrar la verdad vale 2 puntos. Cada persona que crea tu mentira te da 1 más."),
  ],
  options: [],

  setup({ players, deck }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0) };
    newRound(s);
    return s;
  },

  pending: (s) => (s.phase === "write" ? missing(s.lies, everyone(s)) : s.phase === "vote" ? missing(s.votes, everyone(s)) : []),
  aside: (s) => [fact(s)],

  view(s, seat) {
    switch (s.phase) {
      case "write": {
        const again = s.retry[seat];
        return {
          sub: again ? `again${again}` : "",
          blocks: [
            { t: "eyebrow", text: L("True story. Fill in the blank with a lie.", "É tudo verdade. Complete com uma mentira.", "Es un dato real. Complétalo con una mentira.") },
            fact(s),
            ...(again ? [{ t: "note", text: L("Too close to the truth! Keep it to yourself and invent something else.", "Perto demais da verdade! Guarde segredo e invente outra coisa.", "¡Demasiado cerca de la verdad! Guarda el secreto e inventa otra cosa.") }] : []),
            { t: "input", do: "lie", max: 40, placeholder: L("Something that fits the blank", "Algo que caiba na lacuna", "Algo que quepa en el hueco"), confirm: L("Sounds true to me", "Parece verdade", "Suena a verdad") },
          ],
        };
      }
      case "vote":
        return {
          blocks: [
            { t: "eyebrow", text: L("One of these is true", "Uma dessas é verdade", "Una de estas es verdad") },
            fact(s, false),
            {
              t: "pick", do: "vote", layout: "list", confirm: L("That's the truth", "Essa é a verdade", "Esa es la verdad"),
              options: s.ballot.map((entry, value) => ({ value, label: entry.label })).filter(({ value }) => !s.ballot[value].by.includes(seat)),
            },
          ],
        };
      case "result": {
        const voters = (i) => everyone(s).filter((other) => s.votes[other] === i);
        const lies = s.ballot.map((entry, i) => ({ ...entry, voters: voters(i) })).filter((entry) => !entry.real && (entry.by.length || entry.voters.length));
        const wise = voters(s.ballot.findIndex((entry) => entry.real));
        const author = (entry) => (entry.by.length ? entry.by.map((other) => s.players[other].name).join(" + ") : L("the box", "a caixa", "la caja"));
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: wise.length ? "confetti" : "boom" },
            { t: "card", label: s.item.fact, text: tidyPair(s.item.truth), big: true },
            { t: "text", text: wise.length ? L("Spotted by:", "Quem descobriu:", "Quién la descubrió:") : L("Nobody spotted it. Beautiful lying.", "Ninguém descobriu. Vocês mentem lindamente.", "Nadie la descubrió. Qué bonito mienten.") },
            ...(wise.length ? [{ t: "people", items: wise.map((other) => ({ seat: other })) }] : []),
            { t: "bars", items: lies.sort((a, b) => b.voters.length - a.voters.length).map((entry) => ({ label: L("{lie} ({who})", "{lie} ({who})", "{lie} ({who})", { lie: entry.label, who: author(entry) }), voters: entry.voters, count: entry.voters.length })) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next fact", "Próximo fato", "Siguiente dato"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "lie":
        if (tooClose(action.value, s.item.truth)) {
          s.retry[seat] = (s.retry[seat] ?? 0) + 1;
          return;
        }
        s.lies[seat] = action.value;
        if (!missing(s.lies, everyone(s)).length) openBallot(s, rng);
        return;
      case "vote": {
        s.votes[seat] = action.value;
        if (missing(s.votes, everyone(s)).length) return;
        for (const voter of everyone(s)) {
          const entry = s.ballot[s.votes[voter]];
          if (entry.real) addScore(s, voter, 2);
          entry.by.forEach((liar) => addScore(s, liar, 1));
        }
        return go(s, "result");
      }
      case "next":
        return newRound(s);
    }
  },
};
