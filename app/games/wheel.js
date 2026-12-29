import { L, addScore, draw, go, missing, names, range, scoreBlock } from "../kit.js";

const everyone = (s) => range(s.players.length);
const choices = (s) => s.item.options.slice(0, s.players.length === 3 ? 3 : 4);

function newRound(s, now) {
  s.round += 1;
  s.item = draw(s);
  s.picks = {};
  s.gains = {};
  s.endsAt = now + s.seconds * 1000;
  go(s, "talk");
}

export const pairs = (s) => range(4).map((value) => everyone(s).filter((seat) => s.picks[seat] === value)).filter((group) => group.length === 2);

export default {
  id: "wheel",
  name: L("Third Wheel", "Segurando Vela"),
  tagline: L("Match exactly one person. Somebody gets left out.", "Combine com só uma pessoa. Alguém vai sobrar."),
  min: 3,
  max: 5,
  best: [3, 4],
  minutes: 10,
  vibes: ["bluff", "loud"],
  content: "wheel.json",
  how: [
    L("A question appears with a few answers. Whisper, promise and make deals out loud before the timer ends.", "Surge uma pergunta com algumas respostas. Prometam e negociem em voz alta até o tempo acabar."),
    L("Then everyone picks in secret. Promises are not binding.", "Depois cada um escolhe em segredo. Promessa não é contrato."),
    L("You score only if exactly one other person picked the same. Three's a crowd, and alone is holding the candle.", "Você só pontua se exatamente uma outra pessoa escolher igual. Três é demais, e quem fica só segura vela."),
  ],
  options: [{ id: "seconds", label: L("Time to scheme", "Tempo para tramar"), default: 30, values: [20, 30, 60].map((n) => ({ value: n, label: L(`${n}s`, `${n}s`) })) }],

  setup({ players, options, deck, now }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0), seconds: options.seconds };
    newRound(s, now);
    return s;
  },

  pending: (s) => (s.phase === "pick" ? missing(s.picks, everyone(s)) : []),
  aside: (s) => [{ t: "card", text: s.item.prompt, big: true }, { t: "text", text: L("Too late to change your story now.", "Agora é tarde para mudar a versão.") }],

  view(s) {
    const card = { t: "card", text: s.item.prompt, big: true };
    switch (s.phase) {
      case "talk":
        return {
          blocks: [
            { t: "eyebrow", text: L("Make a deal", "Façam um acordo") }, card,
            { t: "chips", items: choices(s) },
            { t: "timer", endsAt: s.endsAt, total: s.seconds },
            { t: "buttons", items: [{ label: L("Choose in secret", "Escolher em segredo"), do: { type: "close" }, kind: "primary" }] },
          ],
        };
      case "pick":
        return { blocks: [card, { t: "pick", do: "pick", layout: "list", options: choices(s).map((label, value) => ({ value, label })), confirm: L("Lock it in", "Confirmar") }] };
      case "result": {
        const lucky = pairs(s);
        const out = everyone(s).filter((seat) => !lucky.flat().includes(seat));
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: lucky.length ? "confetti" : "boom" },
            { t: "title", big: true, text: lucky.length ? names(s, lucky[0]) : L("Nobody pairs up", "Ninguém fez par") },
            ...lucky.slice(1).map((group) => ({ t: "title", text: L("And {who}", "E {who}", { who: names(s, group) }) })),
            { t: "text", text: !lucky.length ? L("So much for trust.", "Lá se foi a confiança.") : out.length === 1 ? L("{who} is holding the candle.", "{who} ficou segurando vela.", { who: names(s, out) }) : out.length ? L("{who} got left out.", "{who} sobraram.", { who: names(s, out) }) : L("Everyone found someone. How sweet.", "Todo mundo achou alguém. Que fofo.") },
            { t: "answers", items: everyone(s).map((seat) => ({ seat, text: choices(s)[s.picks[seat]] })) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next round", "Próxima rodada"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, now }) {
    switch (action.type) {
      case "close":
        return go(s, "pick");
      case "pick":
        s.picks[seat] = action.value;
        if (missing(s.picks, everyone(s)).length) return;
        pairs(s).flat().forEach((i) => addScore(s, i, 1));
        return go(s, "result");
      case "next":
        return newRound(s, now);
    }
  },
};
