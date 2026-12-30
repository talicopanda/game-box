import { L, addScore, draw, go, missing, names, range, scoreBlock } from "../kit.js";

const everyone = (s) => range(s.players.length);
const FORMAT = { en: new Intl.NumberFormat("en-US"), pt: new Intl.NumberFormat("pt-BR"), es: new Intl.NumberFormat("es-419") };
const shown = (n) => L(FORMAT.en.format(n), FORMAT.pt.format(n), FORMAT.es.format(n));

// "1.665" and "1,665" both mean one thousand six hundred and sixty-five here.
export function parse(text) {
  return /^-?\d{1,3}([.,]\d{3})+$/.test(text) ? Number(text.replace(/[.,]/g, "")) : Number(text.replace(",", "."));
}

export function closest(s) {
  const gap = (seat) => Math.abs(s.guesses[seat] - s.item.answer);
  const best = Math.min(...everyone(s).map(gap));
  return everyone(s).filter((seat) => gap(seat) === best);
}

function newRound(s) {
  s.round += 1;
  s.item = draw(s);
  s.guesses = {};
  s.backs = {};
  s.gains = {};
  go(s, "guess");
}

function settle(s) {
  s.best = closest(s);
  s.best.forEach((seat) => addScore(s, seat, 2));
  if (s.backing) everyone(s).filter((seat) => s.best.includes(s.backs[seat])).forEach((seat) => addScore(s, seat, 1));
  go(s, "result");
}

const question = (s, big = true) => ({ t: "card", text: s.item.prompt, big });

export default {
  id: "ballpark",
  name: L("Ballpark", "Chutômetro", "A ojo"),
  tagline: L("Guess the answer to a number question nobody knows, then bet on whose guess is closest.", "Chute a resposta de uma pergunta com número e depois aposte em quem chegou mais perto.", "Adivina la respuesta de una pregunta con números y luego apuesta por quién quedó más cerca."),
  min: 2,
  max: 12,
  best: [3, 10],
  minutes: 10,
  vibes: ["brain", "talk"],
  content: "ballpark.json",
  how: [
    L("Everyone secretly guesses the answer to a number question.", "Todo mundo chuta em segredo a resposta de uma pergunta com número.", "Cada quien responde en secreto una pregunta con números, a ojo."),
    L("See all the guesses, then secretly bet on the one you trust most. It can be your own.", "Vejam todos os chutes e apostem em segredo no que parece melhor. Pode ser o seu.", "Vean todas las respuestas y apuesten en secreto por la que más les convenza. Puede ser la propia."),
    L("The closest guess scores 2. Everyone who bet on it scores 1.", "O chute mais próximo vale 2. Quem apostou nele ganha 1.", "La respuesta más cercana suma 2. Quien apostó por ella suma 1."),
  ],
  options: [{ id: "backing", type: "toggle", label: L("Bet on a guess", "Apostar num chute", "Apostar por una respuesta"), note: L("Turn it off for quicker rounds.", "Desligue pra ter rodadas mais rápidas.", "Desactívalo para tener rondas más rápidas."), default: (n) => n > 2 }],

  setup({ players, options, deck }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0), backing: options.backing };
    newRound(s);
    return s;
  },

  pending: (s) => (s.phase === "guess" ? missing(s.guesses, everyone(s)) : s.phase === "back" ? missing(s.backs, everyone(s)) : []),
  aside: (s) => [question(s)],

  view(s) {
    switch (s.phase) {
      case "guess":
        return {
          blocks: [
            { t: "eyebrow", text: L("Round {n}", "Rodada {n}", "Ronda {n}", { n: s.round }) },
            question(s),
            { t: "input", do: "guess", mode: "number", max: 11, placeholder: L("Your best guess", "Seu melhor chute", "Tu mejor intento"), confirm: L("Lock it in", "Confirmar", "Confirmar") },
          ],
        };
      case "back":
        return {
          blocks: [
            question(s, false),
            { t: "title", text: L("Whose guess is closest?", "Quem chegou mais perto?", "¿Quién quedó más cerca?") },
            {
              t: "pick", do: "back", confirm: L("Bet on this one", "Apostar neste", "Apostar por esta"),
              options: everyone(s).sort((a, b) => s.guesses[a] - s.guesses[b]).map((other) => ({ value: other, seat: other, note: shown(s.guesses[other]) })),
            },
          ],
        };
      case "result":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.best.some((seat) => s.guesses[seat] === s.item.answer) ? "confetti" : "none" },
            { t: "card", label: s.item.prompt, text: shown(s.item.answer), big: true },
            { t: "title", text: s.best.some((seat) => s.guesses[seat] === s.item.answer) ? L("{who} nailed it!", "Na mosca, {who}!", "¡Justo en el blanco, {who}!", { who: names(s, s.best) }) : L("{who} came closest", "Mais perto: {who}", "Más cerca: {who}", { who: names(s, s.best) }) },
            { t: "answers", items: everyone(s).sort((a, b) => Math.abs(s.guesses[a] - s.item.answer) - Math.abs(s.guesses[b] - s.item.answer)).map((seat) => ({ seat, text: shown(s.guesses[seat]) })) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next question", "Próxima pergunta", "Siguiente pregunta"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat }) {
    switch (action.type) {
      case "guess":
        s.guesses[seat] = parse(action.value);
        if (missing(s.guesses, everyone(s)).length) return;
        return s.backing ? go(s, "back") : settle(s);
      case "back":
        s.backs[seat] = action.value;
        if (!missing(s.backs, everyone(s)).length) settle(s);
        return;
      case "next":
        return newRound(s);
    }
  },
};
