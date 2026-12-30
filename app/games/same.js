import { L, addScore, draw, go, missing, range, scoreBlock } from "../kit.js";
import { plain } from "./fibs.js";

const everyone = (s) => range(s.players.length);

function newRound(s) {
  s.round += 1;
  s.item = draw(s);
  s.words = {};
  s.gains = {};
  go(s, "write");
}

// People write the same thing in different ways, so this is only the first guess.
// The table can still merge groups by hand.
function gather(s) {
  const groups = new Map();
  for (const seat of everyone(s)) {
    const key = plain(s.words[seat]) || s.words[seat];
    if (groups.has(key)) groups.get(key).seats.push(seat);
    else groups.set(key, { label: s.words[seat], seats: [seat] });
  }
  s.groups = [...groups.values()];
  sortGroups(s);
  go(s, "sort");
}

const sortGroups = (s) => s.groups.sort((a, b) => b.seats.length - a.seats.length);

export function settle(s) {
  const alone = s.groups.filter((group) => group.seats.length === 1);
  if (s.mode === "different") {
    s.winners = alone.flatMap((group) => group.seats);
  } else {
    const [first, second] = s.groups;
    const herd = first.seats.length > 1 && first.seats.length !== second?.seats.length;
    s.winners = herd ? first.seats : [];
    // One lonely answer while everybody else found company: that's the black sheep.
    if (alone.length === 1 && s.groups.length > 1) s.sheep = alone[0].seats[0];
  }
  s.winners.forEach((seat) => addScore(s, seat, 1));
  go(s, "result");
}

const champion = (s) => everyone(s).find((seat) => s.scores[seat] >= s.goal && seat !== s.sheep && s.scores[seat] === Math.max(...everyone(s).filter((other) => other !== s.sheep).map((other) => s.scores[other])));
const names = (s, group) => { const list = group.seats.map((seat) => s.players[seat].name).join(", "); return L(list, list); };
const groupBars = (s) => ({ t: "bars", items: s.groups.map((group) => ({ label: group.label, voters: group.seats, count: group.seats.length })) });

export default {
  id: "same",
  name: L("Same Brain", "Mesma Cabeça"),
  tagline: L("Don't be right. Be like everyone else.", "Não precisa acertar. Precisa pensar igual."),
  min: 3,
  max: 16,
  best: [4, 12],
  minutes: 15,
  vibes: ["talk", "brain"],
  content: "same.json",
  how: [
    L("Everyone secretly answers the same question. There is no right answer.", "Todos respondem em segredo à mesma pergunta. Não existe resposta certa."),
    L("If yours is the most common answer, you score. If two answers tie, nobody does.", "Se a sua for a resposta mais comum, você pontua. Se houver empate, ninguém pontua."),
    L("The only one with an odd answer becomes the black sheep, and the black sheep can't win.", "Quem ficar sozinho com uma resposta estranha vira a ovelha negra, e a ovelha negra não pode vencer."),
  ],
  options: [
    {
      id: "mode", label: L("You score by", "Pontua quem"), default: "same",
      values: [
        { value: "same", label: L("Matching", "Combinar"), note: L("Think like the group.", "Pense como o grupo.") },
        { value: "different", label: L("Standing out", "Ser diferente"), note: L("Score when nobody else wrote your answer.", "Pontue quando ninguém mais escrever a sua resposta.") },
      ],
    },
    { id: "goal", label: L("Play to", "Jogar até"), default: 6, values: [4, 6, 10].map((n) => ({ value: n, label: L(`${n}`, `${n}`) })) },
    { id: "categories", type: "categories", label: L("Questions", "Perguntas"), default: null },
  ],

  setup({ players, options, deck }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0), mode: options.mode, goal: options.goal, sheep: null };
    newRound(s);
    return s;
  },

  pending: (s) => (s.phase === "write" ? missing(s.words, everyone(s)) : []),
  aside: (s) => [{ t: "card", text: s.item.prompt, big: true }],

  finale(s) {
    const items = everyone(s).map((seat) => ({ seat, score: s.scores[seat] })).sort((a, b) => (a.seat === s.sheep) - (b.seat === s.sheep) || b.score - a.score);
    return [
      { t: "fx", kind: "confetti" },
      { t: "eyebrow", text: L("Great minds", "Grandes mentes") },
      { t: "title", big: true, text: L("{who} wins!", "{who} venceu!", { who: s.players[items[0].seat].name }) },
      ...(s.sheep != null ? [{ t: "note", text: L("**{who}** is the black sheep and couldn't win.", "**{who}** é a ovelha negra e não podia vencer.", { who: s.players[s.sheep].name }) }] : []),
      { t: "podium", items },
    ];
  },

  view(s) {
    const card = (big) => ({ t: "card", text: s.item.prompt, big });
    switch (s.phase) {
      case "write":
        return {
          blocks: [
            { t: "eyebrow", text: s.mode === "same" ? L("What will most people say?", "O que a maioria vai dizer?") : L("What will nobody else say?", "O que ninguém mais vai dizer?") },
            card(true),
            { t: "input", do: "word", max: 30, placeholder: L("Your answer", "Sua resposta"), confirm: L("Lock it in", "Confirmar") },
          ],
        };
      case "sort":
        return {
          blocks: [
            card(false),
            ...(s.groups.length > 1
              ? [{ t: "pick", do: "merge", many: 2, layout: "words", hint: L("Same thing in different words? Pick two to join them.", "É a mesma coisa com outras palavras? Escolha duas para juntar."), options: s.groups.map((group, value) => ({ value, label: group.label, sub: names(s, group) })), confirm: L("Join these two", "Juntar as duas") }]
              : [groupBars(s)]),
            { t: "buttons", items: [{ label: L("Looks right, count it", "Está certo, pode contar"), do: { type: "count" }, kind: "good" }] },
          ],
        };
      case "result": {
        const top = s.groups[0];
        const title = s.mode === "different"
          ? s.winners.length ? L("{n} stood out", "{n} se destacaram", { n: s.winners.length }) : L("You all think alike", "Vocês pensam igual")
          : s.winners.length ? L("“{w}” it is", "Deu “{w}”", { w: top.label }) : L("The herd is split", "O rebanho se dividiu");
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.winners.length ? "confetti" : "boom" },
            { t: "eyebrow", text: s.item.prompt },
            { t: "title", big: true, text: title },
            groupBars(s),
            ...(s.sheep != null ? [{ t: "note", text: L("🐑 **{who}** is the black sheep, until someone else is.", "🐑 **{who}** é a ovelha negra, até alguém tomar o lugar.", { who: s.players[s.sheep].name }) }] : []),
            scoreBlock(s),
            { t: "buttons", items: [{ label: champion(s) == null ? L("Next question", "Próxima pergunta") : L("Final score", "Placar final"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat }) {
    switch (action.type) {
      case "word":
        s.words[seat] = action.value;
        if (!missing(s.words, everyone(s)).length) gather(s);
        return;
      case "merge": {
        const [a, b] = [...action.value].sort((x, y) => x - y);
        s.groups[a].seats.push(...s.groups[b].seats);
        s.groups.splice(b, 1);
        sortGroups(s);
        return go(s, "sort");
      }
      case "count":
        return settle(s);
      case "next":
        if (champion(s) == null) return newRound(s);
        s.over = true;
        s.step += 1;
    }
  },
};
