import { L, addScore, aloudOption, draw, go, missing, names, range, scoreBlock, seatOptions } from "../kit.js";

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
  s.gains = {};
  ask(s);
}

// `said` is about this round, so switching later can't change how it is shown.
function ask(s) {
  s.guesses = {};
  s.backs = {};
  s.said = s.aloud;
  go(s, s.aloud ? "say" : "guess");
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
  tagline: L("Guess the answer to a number question nobody knows, then bet on whose guess is closest.", "Dê um palpite para uma pergunta com número e depois aposte em quem chegou mais perto.", "Adivina la respuesta de una pregunta con números y luego apuesta por quién quedó más cerca."),
  min: 2,
  max: 12,
  best: [3, 10],
  minutes: 10,
  passes: true,
  vibes: ["brain", "talk"],
  crowd: ["family", "new"],
  content: "ballpark.json",
  how: [
    L("Everyone secretly guesses the answer to a number question.", "Cada um dá em segredo um palpite para uma pergunta com número.", "Cada quien da en secreto una respuesta aproximada a una pregunta con números."),
    L("See all the guesses, then secretly bet on the one you trust most. It can be your own.", "Vejam todos os palpites e apostem em segredo no que parecer melhor. Pode ser o seu.", "Vean todas las respuestas y apuesten en secreto por la que más les convenza. Puede ser la propia."),
    L("The closest guess scores 2. Everyone who bet on it scores 1.", "O palpite mais próximo vale 2. Quem apostou nele ganha 1.", "La respuesta más cercana suma 2. Quien apostó por ella suma 1."),
  ],
  options: [aloudOption(L("No typing. Say your numbers, see the answer, tap who came closest.", "Sem escrever. Falem os números, vejam a resposta e toquem em quem chegou mais perto.", "Sin escribir. Digan sus números, vean la respuesta y toquen a quien quedó más cerca.")), { id: "backing", type: "toggle", when: (o) => !o.aloud, label: L("Bet on a guess", "Apostar em um palpite", "Apostar por una respuesta"), note: L("Turn it off for quicker rounds.", "Desligue para rodadas mais rápidas.", "Desactívalo para tener rondas más rápidas."), default: (n) => n > 2 }],
  aloud: (s) => { if (["guess", "back", "say"].includes(s.phase)) ask(s); },

  setup({ players, options, deck }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0), backing: options.backing, aloud: options.aloud };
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
            { t: "input", do: "guess", mode: "number", max: 11, placeholder: L("Your best guess", "Seu melhor palpite", "Tu mejor intento"), confirm: L("Lock it in", "Confirmar", "Confirmar") },
          ],
        };
      case "say":
        return {
          blocks: [
            { t: "eyebrow", text: L("Round {n}", "Rodada {n}", "Ronda {n}", { n: s.round }) },
            question(s),
            { t: "text", text: L("Everyone thinks of a number. When you're ready, say them one at a time, without copying.", "Cada um pensa em um número. Quando todos estiverem prontos, falem um de cada vez, sem copiar.", "Cada quien piensa un número. Cuando estén listos, díganlos por turnos, sin copiar.") },
            { t: "buttons", items: [{ label: L("Show the answer", "Mostrar a resposta", "Mostrar la respuesta"), do: { type: "reveal" }, kind: "primary" }] },
          ],
        };
      case "judge":
        return {
          blocks: [
            { t: "card", label: s.item.prompt, text: shown(s.item.answer), big: true },
            { t: "pick", do: "closest", atLeast: 1, hint: L("Who came closest? Pick more than one if they tied.", "Quem chegou mais perto? Se empatou, escolha mais de um.", "¿Quién quedó más cerca? Si hubo empate, elige a más de una persona."), options: seatOptions(s, everyone(s)), confirm: L("2 points", "2 pontos", "2 puntos") },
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
            { t: "title", text: s.best.some((seat) => s.guesses[seat] === s.item.answer) ? L("{who} got it exactly right!", "{who} acertou exatamente!", "¡{who} acertó exactamente!", { who: names(s, s.best) }) : L("{who} came closest", "Mais perto: {who}", "Más cerca: {who}", { who: names(s, s.best) }) },
            ...(s.said ? [] : [{ t: "answers", items: everyone(s).sort((a, b) => Math.abs(s.guesses[a] - s.item.answer) - Math.abs(s.guesses[b] - s.item.answer)).map((seat) => ({ seat, text: shown(s.guesses[seat]) })) }]),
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
      case "reveal":
        return go(s, "judge");
      case "closest":
        s.best = action.value;
        s.best.forEach((winner) => addScore(s, winner, 2));
        return go(s, "result");
      case "back":
        s.backs[seat] = action.value;
        if (!missing(s.backs, everyone(s)).length) settle(s);
        return;
      case "next":
        return newRound(s);
    }
  },
};
