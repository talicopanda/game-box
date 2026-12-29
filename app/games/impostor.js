import { L, addScore, draw, go, missing, names, range, scoreBlock, shuffle } from "../kit.js";
import { ballotBlocks, isVoting, voteAct, voteButtons, votePending, voteView } from "./suspects.js";

const everyone = (s) => range(s.players.length);

function newRound(s, rng) {
  const n = s.players.length;
  s.round += 1;
  s.item = draw(s);
  s.gains = {};
  s.seen = {};
  s.votes = null;
  s.stolen = null;
  s.imps = shuffle(range(n), rng).slice(0, s.count);
  // Going first with no word is brutal, so only some impostors have to.
  const starters = rng() < 0.75 ? everyone(s).filter((seat) => !s.imps.includes(seat)) : everyone(s);
  s.starter = shuffle(starters, rng)[0];
  go(s, "deal");
}

function card(s, seat) {
  const bad = s.imps.includes(seat);
  const category = s.cats[s.item.category];
  if (s.mode === "undercover") {
    return {
      t: "secret",
      label: L("Your word", "Sua palavra"),
      text: bad ? s.item.near : s.item.word,
      sub: L("Someone has a slightly different word. It could be you.", "Alguém recebeu uma palavra um pouco diferente. Pode ser você."),
    };
  }
  if (!bad) return { t: "secret", label: category, text: s.item.word, sub: L("Prove you know it without giving it away.", "Prove que você sabe, sem entregar.") };
  return {
    t: "secret",
    tone: "bad",
    label: L("You are the", "Você é o"),
    text: L("Impostor", "Impostor"),
    sub: s.hint ? L("Your only hint: {c}", "Sua única dica: {c}", { c: category }) : L("No hints. Blend in.", "Sem dicas. Disfarce."),
  };
}

function settle(s) {
  const caught = s.imps.filter((seat) => s.accused.includes(seat));
  s.win = caught.length === s.imps.length;
  if (s.mode === "classic" && caught.length) return go(s, "steal");
  score(s);
}

function score(s) {
  for (const seat of s.imps) {
    if (!s.accused.includes(seat)) addScore(s, seat, 2);
    else if (s.stolen) addScore(s, seat, 1);
  }
  if (s.win && !s.stolen) everyone(s).filter((seat) => !s.imps.includes(seat)).forEach((seat) => addScore(s, seat, 1));
  go(s, "result");
}

export default {
  id: "impostor",
  name: L("Impostor", "Impostor"),
  tagline: L("One of you has no idea what the word is.", "Alguém aqui não faz ideia de qual é a palavra."),
  min: 3,
  max: 16,
  best: [4, 12],
  minutes: 5,
  vibes: ["bluff"],
  content: "impostor.json",
  how: [
    L("Everyone secretly sees the same word, except the impostor.", "Todo mundo vê a mesma palavra em segredo, menos o impostor."),
    L("Take turns giving a one-word clue. Be clear enough to be trusted, vague enough to keep the word safe.", "Cada um dá uma dica de uma palavra. Clara para confiarem em você, vaga para não entregar."),
    L("Argue, then vote. A caught impostor can still steal the round by naming the word.", "Discutam e votem. Se for pego, o impostor ainda rouba a rodada se acertar a palavra."),
  ],
  options: [
    {
      id: "mode",
      label: L("Mode", "Modo"),
      default: "classic",
      values: [
        { value: "classic", label: L("Classic", "Clássico"), note: L("The impostor knows it.", "O impostor sabe que é.") },
        { value: "undercover", label: L("Undercover", "Infiltrado"), note: L("The odd one gets a similar word and isn't told.", "O infiltrado recebe uma palavra parecida e não sabe.") },
      ],
    },
    {
      id: "impostors",
      label: L("Impostors", "Impostores"),
      default: (n) => (n >= 9 ? 2 : 1),
      values: (n) => range(Math.min(3, Math.max(1, Math.floor((n - 1) / 2)))).map((i) => ({ value: i + 1, label: L(`${i + 1}`, `${i + 1}`) })),
    },
    { id: "hint", type: "toggle", label: L("Tell the impostor the category", "Contar a categoria ao impostor"), default: true, when: (o) => o.mode === "classic" },
    { id: "categories", type: "categories", label: L("Words about", "Palavras sobre"), default: null },
  ],

  setup({ players, options, content, deck, rng }) {
    const s = {
      players, deck, pos: 0, round: 0, scores: players.map(() => 0),
      mode: options.mode, count: options.impostors, hint: options.hint,
      cats: Object.fromEntries(content.categories.map((c) => [c.id, c.name])),
    };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "deal" ? missing(s.seen, everyone(s)) : votePending(s)),

  secret: (s, seat) => (["result", "deal", "steal"].includes(s.phase) ? null : [card(s, seat)]),

  view(s, seat) {
    if (isVoting(s)) return voteView(s, seat, L("Who's faking it?", "Quem está fingindo?"));
    switch (s.phase) {
      case "deal":
        return { blocks: [card(s, seat), { t: "buttons", items: [{ label: L("Got it", "Entendi"), do: { type: "seen" }, kind: "primary", peek: true }] }] };
      case "clues":
        return {
          blocks: [
            { t: "eyebrow", text: L("Round {n}", "Rodada {n}", { n: s.round }) },
            { t: "title", text: L("One-word clues. {who} starts.", "Dicas de uma palavra. {who} começa.", { who: s.players[s.starter].name }) },
            { t: "order-line", seats: everyone(s).map((i) => (s.starter + i) % s.players.length) },
            {
              t: "text",
              text: s.count > 1
                ? L("Go around twice. There are **{n} impostors** at this table.", "Deem duas voltas. Há **{n} impostores** nesta mesa.", { n: s.count })
                : L("Go around twice, then start accusing.", "Deem duas voltas e comecem as acusações."),
            },
            voteButtons(),
          ],
        };
      case "steal":
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: L("Busted", "No flagra") },
            { t: "title", big: true, text: L("{who} was faking it!", "{who} estava fingindo!", { who: names(s, s.imps.filter((i) => s.accused.includes(i))) }) },
            { t: "text", text: L("One last shot: say the secret word out loud. Everyone else, poker faces.", "Última chance: diga a palavra secreta em voz alta. Os outros, cara de paisagem.") },
            { t: "buttons", items: [
              { label: L("They guessed it", "Acertou"), do: { type: "steal", value: true }, kind: "good" },
              { label: L("Not even close", "Passou longe"), do: { type: "steal", value: false }, kind: "bad" },
            ] },
          ],
        };
      case "result": {
        const crew = s.win && !s.stolen;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: crew ? "confetti" : "boom" },
            { t: "eyebrow", text: L("Round {n}", "Rodada {n}", { n: s.round }) },
            { t: "title", big: true, text: s.stolen ? L("Word stolen!", "Palavra roubada!") : crew ? L("Caught!", "Pegaram!") : L("The impostor walks free", "O impostor escapou") },
            { t: "text", text: s.imps.length > 1 ? L("It was {who}.", "Eram {who}.", { who: names(s, s.imps) }) : L("It was {who}.", "Era {who}.", { who: names(s, s.imps) }) },
            {
              t: "card", label: L("The word", "A palavra"), text: s.item.word, big: true,
              sub: s.mode === "undercover" ? L("The odd one had “{w}”", "O infiltrado tinha “{w}”", { w: s.item.near }) : undefined,
            },
            ...ballotBlocks(s),
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next round", "Próxima rodada"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "seen":
        s.seen[seat] = true;
        if (!missing(s.seen, everyone(s)).length) go(s, "clues");
        return;
      case "steal":
        s.stolen = action.value;
        return score(s);
      case "next":
        return newRound(s, rng);
      default:
        voteAct(s, action, seat, { count: s.count, done: () => settle(s) });
    }
  },
};
