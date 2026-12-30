import { L, addScore, draw, go, missing, range, scoreBlock, shuffle } from "../kit.js";
import { normal } from "./meld.js";

const everyone = (s) => range(s.players.length);
const ARTICLE = /^(a|an|the|their|your|o|os|as|um|uma|uns|umas)\s+/i;
export const plain = (text) => normal(text.trim().replace(ARTICLE, ""));

// Close counts: "cards" gives away "playing cards".
export function tooClose(lie, truth) {
  const guess = plain(lie);
  return [truth.en, truth.pt].map(plain).some((real) => guess === real || guess.includes(real) || (guess.length > 3 && real.includes(guess)));
}

// Everything on the ballot is written the same way, so style can't give it away.
const tidy = (text) => {
  const trimmed = text.trim().replace(/[.!]+$/, "");
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};
const tidyPair = (pair) => L(tidy(pair.en), tidy(pair.pt));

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
  const house = s.item.decoys.filter((pair) => !lies.has(plain(pair.en)) && !lies.has(plain(pair.pt)));
  const extra = house.slice(0, Math.max(0, 4 - lies.size)).map((pair) => ({ label: tidyPair(pair), by: [] }));
  s.ballot = shuffle([{ label: tidyPair(s.item.truth), by: [], real: true }, ...lies.values(), ...extra], rng);
  go(s, "vote");
}

const fact = (s, big = true) => ({ t: "card", text: s.item.fact, big });

export default {
  id: "fibs",
  name: L("Fibs", "Lorota"),
  tagline: L("The truth is ridiculous. Your lie has to be better.", "A verdade é ridícula. A sua mentira tem que ser melhor."),
  min: 2,
  max: 10,
  best: [3, 8],
  minutes: 15,
  vibes: ["brain", "bluff"],
  content: "fibs.json",
  how: [
    L("You get a strange but true fact with a piece missing.", "Vocês recebem um fato estranho, mas verdadeiro, com um pedaço faltando."),
    L("Everyone secretly invents an answer that could pass for real.", "Cada um inventa em segredo uma resposta que pareça de verdade."),
    L("Find the truth for 2 points. Win 1 more for everyone who falls for your lie.", "Ache a verdade e ganhe 2 pontos. Ganhe mais 1 por pessoa que cair na sua mentira."),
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
            { t: "eyebrow", text: L("True story. Fill the gap with a lie.", "É verdade. Preencha com uma mentira.") },
            fact(s),
            ...(again ? [{ t: "note", text: L("Too close to the truth! Keep it to yourself and invent something else.", "Perto demais da verdade! Guarde para você e invente outra coisa.") }] : []),
            { t: "input", do: "lie", max: 40, placeholder: L("Something that fits the gap", "Algo que caiba na lacuna"), confirm: L("Sounds true to me", "Parece verdade") },
          ],
        };
      }
      case "vote":
        return {
          blocks: [
            { t: "eyebrow", text: L("One of these is true", "Uma destas é verdade") },
            fact(s, false),
            {
              t: "pick", do: "vote", layout: "list", confirm: L("That's the truth", "Essa é a verdade"),
              options: s.ballot.map((entry, value) => ({ value, label: entry.label })).filter(({ value }) => !s.ballot[value].by.includes(seat)),
            },
          ],
        };
      case "result": {
        const voters = (i) => everyone(s).filter((other) => s.votes[other] === i);
        const lies = s.ballot.map((entry, i) => ({ ...entry, voters: voters(i) })).filter((entry) => !entry.real && (entry.by.length || entry.voters.length));
        const wise = voters(s.ballot.findIndex((entry) => entry.real));
        const author = (entry) => (entry.by.length ? entry.by.map((other) => s.players[other].name).join(" + ") : L("the box", "a caixa"));
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: wise.length ? "confetti" : "boom" },
            { t: "card", label: s.item.fact, text: tidyPair(s.item.truth), big: true },
            { t: "text", text: wise.length ? L("Spotted by:", "Quem descobriu:") : L("Nobody spotted it. Beautiful lying.", "Ninguém descobriu. Que belas mentiras.") },
            ...(wise.length ? [{ t: "people", items: wise.map((other) => ({ seat: other })) }] : []),
            { t: "bars", items: lies.sort((a, b) => b.voters.length - a.voters.length).map((entry) => ({ label: L("{lie} ({who})", "{lie} ({who})", { lie: entry.label, who: author(entry) }), voters: entry.voters, count: entry.voters.length })) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next fact", "Próximo fato"), do: { type: "next" }, kind: "primary" }] },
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
