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
      label: L("Your word", "Sua palavra", "Tu palabra"),
      text: bad ? s.item.near : s.item.word,
      sub: L("Someone has a slightly different word. It could be you.", "Alguém recebeu uma palavra um pouco diferente. Pode ser você.", "Alguien tiene una palabra un poco distinta. Podrías ser tú."),
    };
  }
  if (!bad) return { t: "secret", label: category, text: s.item.word, sub: L("Prove you know it without giving it away.", "Mostre que você sabe, sem entregar a palavra.", "Demuestra que la sabes, sin revelarla.") };
  return {
    t: "secret",
    tone: "bad",
    label: L("You are the", "Você é o", "Eres el"),
    text: L("Impostor", "Impostor", "Impostor"),
    sub: s.hint ? L("Your only hint: {c}", "Sua única dica: {c}", "Tu única pista: {c}", { c: category }) : L("No hints. Try not to be noticed.", "Sem dicas. Tente não ser notado.", "Sin pistas. Intenta que no se note."),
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
  name: L("Impostor", "Impostor", "Impostor"),
  tagline: L("Everyone gets the same secret word except one person. Give clues, then vote out the faker.", "Todo mundo recebe a mesma palavra, menos uma pessoa. Deem dicas e votem em quem está fingindo.", "Todos reciben la misma palabra, menos una persona. Den pistas y voten por quien está fingiendo."),
  min: 3,
  max: 16,
  best: [4, 12],
  minutes: 5,
  passes: true,
  vibes: ["bluff"],
  crowd: ["family", "new"],
  content: "impostor.json",
  how: [
    L("Everyone secretly sees the same word, except the impostor.", "Todo mundo vê a mesma palavra em segredo, menos o impostor.", "Todos ven la misma palabra en secreto, menos el impostor."),
    L("Take turns giving a one-word clue. Be clear enough to be trusted, vague enough to keep the word safe.", "Cada um dá uma dica de uma palavra só: clara para ganhar confiança, vaga para não revelar a palavra.", "Cada persona da una pista de una palabra: clara para generar confianza, vaga para no revelarla."),
    L("Discuss, then vote. An impostor who is caught can still win the round by naming the word.", "Discutam e votem. Mesmo descoberto, o impostor vence a rodada se acertar a palavra.", "Discutan y voten. Aunque lo descubran, el impostor gana la ronda si adivina la palabra."),
  ],
  options: [
    {
      id: "mode",
      label: L("Mode", "Modo", "Modo"),
      default: "classic",
      values: [
        { value: "classic", label: L("Classic", "Clássico", "Clásico"), note: L("The impostor knows who they are.", "O impostor sabe que é o impostor.", "El impostor sabe que lo es.") },
        { value: "undercover", label: L("Undercover", "Às escuras", "A ciegas"), note: L("The impostor gets a similar word and isn't told.", "O impostor recebe uma palavra parecida e não é avisado.", "El impostor recibe una palabra parecida y no se le avisa.") },
      ],
    },
    {
      id: "impostors",
      label: L("Impostors", "Impostores", "Impostores"),
      default: (n) => (n >= 9 ? 2 : 1),
      values: (n) => range(Math.min(3, Math.max(1, Math.floor((n - 1) / 2)))).map((i) => ({ value: i + 1, label: L(`${i + 1}`, `${i + 1}`, `${i + 1}`) })),
    },
    { id: "hint", type: "toggle", label: L("Tell the impostor the category", "Contar a categoria para o impostor", "Decirle la categoría al impostor"), default: true, when: (o) => o.mode === "classic" },
    { id: "categories", type: "categories", label: L("Words about", "Palavras sobre", "Palabras sobre"), default: null },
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
    if (isVoting(s)) return voteView(s, seat, L("Who's faking it?", "Quem está fingindo?", "¿Quién está fingiendo?"));
    switch (s.phase) {
      case "deal":
        return { blocks: [card(s, seat), { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary", peek: true }] }] };
      case "clues":
        return {
          blocks: [
            { t: "eyebrow", text: L("Round {n}", "Rodada {n}", "Ronda {n}", { n: s.round }) },
            { t: "title", text: L("One-word clues. {who} starts.", "Dicas de uma palavra. {who} começa.", "Pistas de una palabra. Empieza {who}.", { who: s.players[s.starter].name }) },
            { t: "order-line", seats: everyone(s).map((i) => (s.starter + i) % s.players.length) },
            {
              t: "text",
              text: s.count > 1
                ? L("Go around twice. There are **{n} impostors** at this table.", "Duas dicas por pessoa. Há **{n} impostores** nesta mesa.", "Dos pistas por persona. Hay **{n} impostores** en esta mesa.", { n: s.count })
                : L("Go around twice, then start accusing.", "Duas dicas por pessoa, depois comecem as acusações.", "Dos pistas por persona y luego empiecen a acusar."),
            },
            voteButtons(),
          ],
        };
      case "steal":
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: L("The impostor was found", "O impostor foi descoberto", "Descubrieron al impostor") },
            { t: "title", big: true, text: L("Last chance for {who}", "Última chance para {who}", "Última oportunidad para {who}", { who: names(s, s.imps.filter((i) => s.accused.includes(i))) }) },
            { t: "text", text: L("Say the secret word out loud. Everyone else, don't react.", "Diga a palavra secreta em voz alta. Os outros não devem reagir.", "Di la palabra secreta en voz alta. Los demás no deben reaccionar.") },
            { t: "buttons", items: [
              { label: L("They guessed it", "Acertou", "Acertó"), do: { type: "steal", value: true }, kind: "good" },
              { label: L("Wrong", "Errou", "Falló"), do: { type: "steal", value: false }, kind: "bad" },
            ] },
          ],
        };
      case "result": {
        const crew = s.win && !s.stolen;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: crew ? "confetti" : "boom" },
            { t: "eyebrow", text: L("Round {n}", "Rodada {n}", "Ronda {n}", { n: s.round }) },
            { t: "title", big: true, text: s.stolen ? L("Word stolen!", "Palavra roubada!", "¡Palabra robada!") : crew ? L("Caught!", "Descobriram!", "¡Lo descubrieron!") : L("The impostor wasn't caught", "O impostor escapou", "El impostor escapó") },
            { t: "text", text: s.imps.length > 1 ? L("It was {who}.", "Eram {who}.", "Eran {who}.", { who: names(s, s.imps) }) : L("It was {who}.", "Era {who}.", "Era {who}.", { who: names(s, s.imps) }) },
            {
              t: "card", label: L("The word", "A palavra", "La palabra"), text: s.item.word, big: true,
              sub: s.mode === "undercover" ? L("The other word was “{w}”", "A outra palavra era “{w}”", "La otra palabra era “{w}”", { w: s.item.near }) : undefined,
            },
            ...ballotBlocks(s),
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next round", "Próxima rodada", "Siguiente ronda"), do: { type: "next" }, kind: "primary" }] },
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
