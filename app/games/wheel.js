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
  name: L("Third Wheel", "Segurando Vela", "Mal tercio"),
  tagline: L("Negotiate out loud, then secretly pick one of four options. You score only if exactly one person matches you.", "Negociem em voz alta e escolham em segredo uma de quatro opções. Só pontua quem formar uma dupla exata.", "Negocien en voz alta y elijan en secreto una de cuatro opciones. Solo suma quien forme una pareja exacta."),
  min: 3,
  max: 5,
  best: [3, 4],
  minutes: 10,
  passes: true,
  vibes: ["bluff", "loud"],
  crowd: ["family", "new"],
  content: "wheel.json",
  how: [
    L("A question comes up with a few answers. Make promises and deals out loud until time runs out.", "Aparece uma pergunta com algumas respostas. Prometam e negociem em voz alta até o tempo acabar.", "Sale una pregunta con varias respuestas. Prometan y negocien en voz alta hasta que se acabe el tiempo."),
    L("Then everyone picks in secret. Promises don't bind anyone.", "Depois cada um escolhe em segredo. Ninguém é obrigado a cumprir o que prometeu.", "Luego cada quien elige en secreto. Nadie está obligado a cumplir lo que prometió."),
    L("You score only if exactly one other person picks the same. Three or more, or alone, scores nothing.", "Só pontua quem escolher igual a exatamente uma pessoa. Três ou mais iguais, ou nenhuma, não valem nada.", "Solo sumas si exactamente una persona más elige lo mismo. Tres o más iguales, o ninguna, no valen nada."),
  ],
  options: [{ id: "seconds", label: L("Time to negotiate", "Tempo para negociar", "Tiempo para negociar"), default: 30, values: [20, 30, 60].map((n) => ({ value: n, label: L(`${n}s`, `${n}s`, `${n}s`) })) }],

  setup({ players, options, deck, now }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0), seconds: options.seconds };
    newRound(s, now);
    return s;
  },

  pending: (s) => (s.phase === "pick" ? missing(s.picks, everyone(s)) : []),
  aside: (s) => [{ t: "card", text: s.item.prompt, big: true }, { t: "text", text: L("Everyone is choosing in secret.", "Cada um está escolhendo em segredo.", "Cada quien está eligiendo en secreto.") }],

  view(s) {
    const card = { t: "card", text: s.item.prompt, big: true };
    switch (s.phase) {
      case "talk":
        return {
          blocks: [
            { t: "eyebrow", text: L("Make a deal", "Negociem", "Negocien") }, card,
            { t: "chips", items: choices(s) },
            { t: "timer", endsAt: s.endsAt, total: s.seconds },
            { t: "buttons", items: [{ label: L("Pick in secret", "Escolher em segredo", "Elegir en secreto"), do: { type: "close" }, kind: "primary" }] },
          ],
        };
      case "pick":
        return { blocks: [card, { t: "pick", do: "pick", layout: "list", options: choices(s).map((label, value) => ({ value, label })), confirm: L("Lock it in", "Confirmar", "Confirmar") }] };
      case "result": {
        const lucky = pairs(s);
        const out = everyone(s).filter((seat) => !lucky.flat().includes(seat));
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: lucky.length ? "confetti" : "boom" },
            { t: "title", big: true, text: lucky.length ? names(s, lucky[0]) : L("Nobody paired up", "Ninguém fez par", "Nadie hizo pareja") },
            ...lucky.slice(1).map((group) => ({ t: "title", text: L("And {who}", "E {who}", "También {who}", { who: names(s, group) }) })),
            { t: "text", text: !lucky.length ? L("Nobody scores this round.", "Ninguém pontua nesta rodada.", "Nadie suma en esta ronda.") : out.length === 1 ? L("{who} was left without a match.", "{who} ficou sem par.", "{who} se quedó sin pareja.", { who: names(s, out) }) : out.length ? L("{who} were left without a match.", "{who} ficaram sem par.", "{who} se quedaron sin pareja.", { who: names(s, out) }) : L("Everyone found a pair.", "Todos formaram pares.", "Todos formaron pareja.") },
            { t: "answers", items: everyone(s).map((seat) => ({ seat, text: choices(s)[s.picks[seat]] })) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next round", "Próxima rodada", "Siguiente ronda"), do: { type: "next" }, kind: "primary" }] },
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
