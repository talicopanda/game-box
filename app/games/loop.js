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
    ? { t: "secret", tone: "bad", label: category, text: L("You're out of the loop", "Você está por fora", "No tienes ni idea"), sub: L("Answer as if you knew, and work out what it is.", "Responda como se soubesse e descubra o que é.", "Responde como si supieras y descubre qué es.") }
    : { t: "secret", label: category, text: s.item.word, sub: L("One person doesn't know this. Don't give it away.", "Uma pessoa não sabe disso. Não entregue a resposta.", "Una persona no sabe esto. No reveles la respuesta.") };
}

export default {
  id: "loop",
  name: L("Out of the Loop", "Por Fora", "Ni idea"),
  tagline: L("Answer odd questions about a secret word. One person doesn't know it and has to bluff.", "Respondam perguntas estranhas sobre uma palavra secreta. Uma pessoa não sabe qual é e precisa blefar.", "Respondan preguntas raras sobre una palabra secreta. Una persona no la sabe y tiene que fingir."),
  min: 3,
  max: 12,
  best: [4, 8],
  minutes: 10,
  passes: true,
  vibes: ["bluff", "talk"],
  crowd: ["family", "new"],
  content: "loop.json",
  how: [
    L("Everyone knows the secret word except one person, who only knows the category.", "Todos sabem a palavra secreta, menos uma pessoa, que só sabe a categoria.", "Todos saben la palabra secreta, menos una persona, que solo sabe la categoría."),
    L("The app tells you who asks who, and what. Be honest, but don't give the word away.", "O app diz quem pergunta a quem, e o quê. Responda com sinceridade, mas sem entregar a palavra.", "La app dice quién le pregunta a quién, y qué. Responde con sinceridad, pero sin revelar la palabra."),
    L("Vote on who's bluffing. They can still score by spotting the word among six.", "Votem em quem está blefando. Essa pessoa ainda pontua se achar a palavra entre seis.", "Voten por quien está fingiendo. Esa persona aún suma si encuentra la palabra entre seis."),
  ],
  options: [{ id: "categories", type: "categories", label: L("Topics", "Assuntos", "Temas"), default: null }],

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
    if (isVoting(s)) return voteView(s, seat, L("Who's out of the loop?", "Quem está por fora?", "¿Quién no tiene ni idea?"));
    const n = s.players.length;
    switch (s.phase) {
      case "deal":
        return { blocks: [card(s, seat), { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary", peek: true }] }] };
      case "ask":
        return {
          blocks: [
            { t: "eyebrow", text: L("Question {a} of {b}", "Pergunta {a} de {b}", "Pregunta {a} de {b}", { a: s.q + 1, b: s.questions.length }) },
            { t: "pair", a: s.ring[s.q % n], b: s.ring[(s.q + 1) % n], link: L("asks", "pergunta a", "le pregunta a") },
            { t: "card", text: s.questions[s.q], big: true },
            { t: "buttons", items: [{ label: L("Next question", "Próxima pergunta", "Siguiente pregunta"), do: { type: "asked" }, kind: "primary" }] },
          ],
        };
      case "free":
        return {
          blocks: [
            { t: "eyebrow", text: L("Open floor", "Perguntas livres", "Preguntas libres") },
            { t: "title", text: L("Anyone can ask anyone anything.", "Perguntem o que quiserem a quem quiserem.", "Pregunten lo que sea a quien sea.") },
            { t: "text", text: L("Follow up on the suspicious answers. When you've heard enough, vote.", "Insistam nas respostas suspeitas. Quando quiserem decidir, votem.", "Insistan en las respuestas sospechosas. Cuando quieran decidir, voten.") },
            voteButtons(),
          ],
        };
      case "unmask": {
        const who = s.players[s.outsider].name;
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: s.accused[0] === s.outsider ? L("You got them", "Vocês acertaram", "Acertaron") : L("Wrong person!", "Pessoa errada!", "¡Persona equivocada!") },
            { t: "title", big: true, text: L("{who} was out of the loop", "{who} estava por fora", "{who} no tenía ni idea", { who }) },
            { t: "text", text: L("{who}, what were they talking about?", "{who}, do que os outros estavam falando?", "{who}, ¿de qué hablaban los demás?", { who }) },
            { t: "pick", do: "guess", by: s.outsider, options: s.choices, confirm: L("Final answer", "Resposta final", "Respuesta final") },
          ],
        };
      }
      case "result": {
        const right = s.guess === s.item.id;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: right ? "confetti" : "boom" },
            { t: "title", big: true, text: right ? L("Correct!", "Acertou!", "¡Correcto!") : L("Wrong", "Errou", "Falló") },
            { t: "card", label: L("It was", "Era", "Era"), text: s.item.word, big: true, sub: right ? undefined : L("{who} said “{w}”", "{who} disse “{w}”", "{who} dijo “{w}”", { who: s.players[s.outsider].name, w: s.choices.find((c) => c.value === s.guess).label }) },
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
