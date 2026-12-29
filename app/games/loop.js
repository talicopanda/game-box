import { L, addScore, draw, go, missing, range, scoreBlock, shuffle } from "../kit.js";
import { ballotBlocks, isVoting, voteAct, voteButtons, votePending, voteView } from "./suspects.js";

const everyone = (s) => range(s.players.length);

function newRound(s, rng) {
  s.round += 1;
  s.item = draw(s);
  s.gains = {};
  s.seen = {};
  s.votes = null;
  s.outsider = Math.floor(rng() * s.players.length);
  s.ring = shuffle(everyone(s), rng);
  s.questions = shuffle(s.cats[s.item.category].questions, rng).slice(0, s.players.length);
  s.q = 0;
  const others = s.words.filter((w) => w.category === s.item.category && w.id !== s.item.id);
  s.choices = shuffle([s.item, ...shuffle(others, rng).slice(0, 5)], rng).map((w) => ({ value: w.id, label: w.word }));
  go(s, "deal");
}

function card(s, seat) {
  const category = s.cats[s.item.category].name;
  return seat === s.outsider
    ? { t: "secret", tone: "bad", label: category, text: L("You're out of the loop", "Você está por fora"), sub: L("Bluff through the questions and work out what it is.", "Enrole nas respostas e descubra o que é.") }
    : { t: "secret", label: category, text: s.item.word, sub: L("One person doesn't know this. Don't make it easy.", "Uma pessoa não sabe disso. Não facilite.") };
}

export default {
  id: "loop",
  name: L("Out of the Loop", "Por Fora"),
  tagline: L("Awkward questions. One person winging every answer.", "Perguntas estranhas. Alguém inventando todas as respostas."),
  min: 3,
  max: 12,
  best: [4, 8],
  minutes: 10,
  vibes: ["bluff", "talk"],
  content: "loop.json",
  how: [
    L("Everyone knows the secret thing except one person, who only knows the category.", "Todo mundo sabe o segredo, menos uma pessoa, que só conhece a categoria."),
    L("The app tells you who asks whom, and what to ask. Answer honestly but not too honestly.", "O app diz quem pergunta para quem, e o quê. Responda com sinceridade, mas nem tanta."),
    L("Vote on who's bluffing. They still score by picking the right answer from six.", "Votem em quem está blefando. A pessoa ainda pontua se acertar entre seis opções."),
  ],
  options: [{ id: "categories", type: "categories", label: L("Topics", "Assuntos"), default: null }],

  setup({ players, content, deck, rng }) {
    const s = {
      players, deck, pos: 0, round: 0, scores: players.map(() => 0), words: content.items,
      cats: Object.fromEntries(content.categories.map((c) => [c.id, { name: c.name, questions: c.questions }])),
    };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "deal" ? missing(s.seen, everyone(s)) : votePending(s)),
  secret: (s, seat) => (["result", "deal", "unmask"].includes(s.phase) ? null : [card(s, seat)]),

  view(s, seat) {
    if (isVoting(s)) return voteView(s, seat, L("Who's out of the loop?", "Quem está por fora?"));
    const n = s.players.length;
    switch (s.phase) {
      case "deal":
        return { blocks: [card(s, seat), { t: "buttons", items: [{ label: L("Got it", "Entendi"), do: { type: "seen" }, kind: "primary", peek: true }] }] };
      case "ask":
        return {
          blocks: [
            { t: "eyebrow", text: L("Question {a} of {b}", "Pergunta {a} de {b}", { a: s.q + 1, b: s.questions.length }) },
            { t: "pair", a: s.ring[s.q % n], b: s.ring[(s.q + 1) % n], link: L("asks", "pergunta para") },
            { t: "card", text: s.questions[s.q], big: true },
            { t: "buttons", items: [{ label: L("Next question", "Próxima pergunta"), do: { type: "asked" }, kind: "primary" }] },
          ],
        };
      case "free":
        return {
          blocks: [
            { t: "eyebrow", text: L("Open floor", "Palavra aberta") },
            { t: "title", text: L("Anyone can ask anyone anything.", "Qualquer um pergunta o que quiser a qualquer um.") },
            { t: "text", text: L("Follow up on the shifty answers. When you've heard enough, vote.", "Cutuquem as respostas suspeitas. Quando bastar, votem.") },
            voteButtons(),
          ],
        };
      case "unmask": {
        const who = s.players[s.outsider].name;
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: s.accused[0] === s.outsider ? L("You got them", "Vocês acertaram") : L("Wrong person!", "Pessoa errada!") },
            { t: "title", big: true, text: L("{who} was out of the loop", "{who} estava por fora", { who }) },
            { t: "text", text: L("{who}, what were they talking about?", "{who}, do que eles estavam falando?", { who }) },
            { t: "pick", do: "guess", by: s.outsider, options: s.choices, confirm: L("Final answer", "Resposta final") },
          ],
        };
      }
      case "result": {
        const right = s.guess === s.item.id;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: right ? "confetti" : "boom" },
            { t: "title", big: true, text: right ? L("Nailed it!", "Na mosca!") : L("Not even close", "Passou longe") },
            { t: "card", label: L("It was", "Era"), text: s.item.word, big: true, sub: right ? undefined : L("{who} said “{w}”", "{who} disse “{w}”", { who: s.players[s.outsider].name, w: s.choices.find((c) => c.value === s.guess).label }) },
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
        if (!missing(s.seen, everyone(s)).length) go(s, "ask");
        return;
      case "asked":
        s.q += 1;
        return go(s, s.q < s.questions.length ? "ask" : "free");
      case "guess":
        s.guess = action.value;
        if (s.guess === s.item.id) addScore(s, s.outsider, 1);
        return go(s, "result");
      case "next":
        return newRound(s, rng);
      default:
        voteAct(s, action, seat, {
          count: 1,
          done() {
            const caught = s.accused[0] === s.outsider;
            if (!caught) addScore(s, s.outsider, 1);
            everyone(s)
              .filter((i) => i !== s.outsider && (s.votes ? s.votes[i] === s.outsider : caught))
              .forEach((i) => addScore(s, i, 1));
            go(s, "unmask");
          },
        });
    }
  },
};
