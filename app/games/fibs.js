import { L, addScore, aloudOption, draw, go, missing, range, scoreBlock, seatOptions, shuffle } from "../kit.js";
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
export const tidy = (text) => {
  const trimmed = text.trim().replace(/[.!]+$/, "");
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};
export const tidyPair = (pair) => L(tidy(pair.en), tidy(pair.pt), tidy(pair.es));

function newRound(s) {
  s.round += 1;
  s.item = draw(s);
  s.gains = {};
  ask(s);
}

// Out loud, one person knows the truth and mixes it with two lies. `said` is about this
// round, so switching later can't change how it is shown.
function ask(s) {
  s.lies = {};
  s.retry = {};
  s.votes = {};
  s.said = s.aloud;
  s.reader = (s.round - 1) % s.players.length;
  go(s, s.aloud ? "read" : "write");
}

const listeners = (s) => everyone(s).filter((seat) => seat !== s.reader);
function found(s, wise) {
  s.wise = wise;
  wise.forEach((seat) => addScore(s, seat, 2));
  const fooled = listeners(s).length - wise.length;
  if (fooled) addScore(s, s.reader, fooled);
  go(s, "result");
}

// Typed lies exist in one language only, so the truth and the box's lies are put on the
// ballot in one language too: that of the phone running the game.
function openBallot(s, rng, lang) {
  const lies = new Map();
  for (const seat of everyone(s)) {
    const key = plain(s.lies[seat]);
    if (lies.has(key)) lies.get(key).by.push(seat);
    else lies.set(key, { label: tidy(s.lies[seat]), by: [seat] });
  }
  // Small tables get a few of our own lies, or there'd be nothing to choose from.
  const house = s.item.decoys.filter((pair) => ![pair.en, pair.pt, pair.es].some((text) => lies.has(plain(text))));
  const extra = house.slice(0, Math.max(0, 4 - lies.size)).map((pair) => ({ label: tidy(pair[lang]), by: [] }));
  s.ballot = shuffle([{ label: tidy(s.item.truth[lang]), by: [], real: true }, ...lies.values(), ...extra], rng);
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
  passes: true,
  vibes: ["brain", "bluff"],
  crowd: ["family", "new"],
  content: "fibs.json",
  how: [
    L("You get a strange but true fact with a piece missing.", "Aparece um fato estranho, mas verdadeiro, com um pedaço faltando.", "Sale un dato raro pero real, con una parte en blanco."),
    L("Everyone secretly invents an answer that could pass for real.", "Todo mundo inventa em segredo uma resposta que pareça verdade.", "Cada quien inventa en secreto una respuesta que podría ser verdad."),
    L("Find the truth for 2 points. Win 1 more for everyone who falls for your lie.", "Achar a verdade vale 2 pontos. Cada pessoa que cair na sua mentira vale mais 1.", "Encontrar la verdad vale 2 puntos. Cada persona que crea tu mentira te da 1 más."),
  ],
  options: [aloudOption(L("No typing. One person sees the truth and reads it out, mixed with two lies.", "Sem escrever. Uma pessoa vê a verdade e lê em voz alta, misturada com duas mentiras.", "Sin escribir. Una persona ve la verdad y la lee en voz alta, mezclada con dos mentiras."))],
  aloud: (s) => { if (["write", "vote", "read"].includes(s.phase)) ask(s); },

  setup({ players, options, deck }) {
    const s = { players, aloud: options.aloud, deck, pos: 0, round: 0, scores: players.map(() => 0) };
    newRound(s);
    return s;
  },

  pending: (s) => (s.phase === "write" ? missing(s.lies, everyone(s)) : s.phase === "vote" ? missing(s.votes, everyone(s)) : s.phase === "read" ? [s.reader] : []),
  aside: (s) => (s.phase === "read" ? [
    { t: "eyebrow", text: L("{who} is reading", "{who} está lendo", "{who} está leyendo", { who: s.players[s.reader].name }) },
    fact(s),
    { t: "text", text: L("You'll hear three answers. On three, hold up one, two or three fingers for the true one.", "Vocês vão ouvir três respostas. No três, mostrem com os dedos qual é a verdadeira: 1, 2 ou 3.", "Van a oír tres respuestas. A la cuenta de tres, muestren con los dedos cuál es la verdadera: 1, 2 o 3.") },
  ] : [fact(s)]),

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
      case "read":
        return {
          blocks: [
            { t: "eyebrow", text: L("{who}, don't let anyone see this", "{who}, não deixe ninguém ver isso", "{who}, que nadie vea esto", { who: s.players[seat].name }) },
            { t: "note", text: L("Read the fact out loud, then all three answers in any order. On three, everyone holds up 1, 2 or 3 fingers.", "Leia o fato em voz alta e depois as três respostas, em qualquer ordem. No três, todo mundo vota com os dedos: 1, 2 ou 3.", "Lee el dato en voz alta y luego las tres respuestas, en cualquier orden. A la cuenta de tres, todos votan con los dedos: 1, 2 o 3.") },
            fact(s, false),
            { t: "card", label: L("The truth", "A verdade", "La verdad"), text: tidyPair(s.item.truth) },
            { t: "text", text: L("Two lies you can use, or make up your own:", "Duas mentiras prontas, ou invente as suas:", "Dos mentiras listas, o inventa las tuyas:") },
            { t: "chips", items: s.item.decoys.map(tidyPair) },
            { t: "buttons", items: [{ label: L("Everyone's voted", "Todo mundo votou", "Ya votaron todos"), do: { type: "voted" }, kind: "primary" }] },
          ],
        };
      case "judge":
        return {
          blocks: [
            { t: "card", label: s.item.fact, text: tidyPair(s.item.truth), big: true },
            { t: "pick", do: "found", atLeast: 1, hint: L("Who picked the truth?", "Quem escolheu a verdade?", "¿Quién eligió la verdad?"), options: seatOptions(s, listeners(s)), confirm: L("2 points each", "2 pontos pra cada", "2 puntos para cada quien") },
            { t: "buttons", items: [{ label: L("{who} fooled everyone", "{who} enganou todo mundo", "{who} engañó a todos", { who: s.players[s.reader].name }), do: { type: "nobody" }, kind: "quiet" }] },
          ],
        };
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
        const lies = s.said ? [] : s.ballot.map((entry, i) => ({ ...entry, voters: voters(i) })).filter((entry) => !entry.real && (entry.by.length || entry.voters.length));
        const wise = s.said ? s.wise : voters(s.ballot.findIndex((entry) => entry.real));
        const author = (entry) => (entry.by.length ? entry.by.map((other) => s.players[other].name).join(" + ") : L("the box", "a caixa", "la caja"));
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: wise.length ? "confetti" : "boom" },
            { t: "card", label: s.item.fact, text: tidyPair(s.item.truth), big: true },
            { t: "text", text: wise.length ? L("Spotted by:", "Quem descobriu:", "Quién la descubrió:") : L("Nobody spotted it. Beautiful lying.", "Ninguém descobriu. Vocês mentem lindamente.", "Nadie la descubrió. Qué bonito mienten.") },
            ...(wise.length ? [{ t: "people", items: wise.map((other) => ({ seat: other })) }] : []),
            ...(s.said ? [] : [{ t: "bars", items: lies.sort((a, b) => b.voters.length - a.voters.length).map((entry) => ({ label: L("{lie} ({who})", "{lie} ({who})", "{lie} ({who})", { lie: entry.label, who: author(entry) }), voters: entry.voters, count: entry.voters.length })) }]),
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next fact", "Próximo fato", "Siguiente dato"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng, lang }) {
    switch (action.type) {
      case "lie":
        if (tooClose(action.value, s.item.truth)) {
          s.retry[seat] = (s.retry[seat] ?? 0) + 1;
          return;
        }
        s.lies[seat] = action.value;
        if (!missing(s.lies, everyone(s)).length) openBallot(s, rng, lang);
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
      case "voted":
        return go(s, "judge");
      case "found":
        return found(s, action.value);
      case "nobody":
        return found(s, []);
      case "next":
        return newRound(s);
    }
  },
};
