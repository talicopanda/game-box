import { L, addScore, draw, go, missing, range, scoreBlock } from "../kit.js";

const listeners = (s) => range(s.players.length).filter((seat) => seat !== s.teller);

function newRound(s, rng) {
  s.round += 1;
  s.teller = (s.round - 1) % s.players.length;
  s.item = draw(s);
  s.honest = rng() < 0.5;
  s.votes = {};
  s.gains = {};
  go(s, "prep");
}

const order = (s) => (s.honest
  ? { t: "secret", label: L("Your orders", "Suas ordens"), text: L("Tell the truth", "Conte a verdade"), sub: L("A real story. Feel free to make it sound fishy.", "Uma história real. Pode fazer parecer suspeita.") }
  : { t: "secret", tone: "bad", label: L("Your orders", "Suas ordens"), text: L("Make it up", "Invente tudo"), sub: L("Completely invented. Details are your friend.", "Totalmente inventada. Detalhes ajudam.") });
const topic = (s) => ({ t: "card", label: L("Tell us about", "Conte sobre"), text: s.item.prompt, big: true });

export default {
  id: "tall",
  name: L("Tall Tales", "História de Pescador"),
  tagline: L("True story, or invented ten seconds ago?", "História real ou inventada há dez segundos?"),
  min: 2,
  max: 6,
  best: [2, 5],
  minutes: 10,
  vibes: ["couples", "bluff", "talk"],
  content: "tall.json",
  how: [
    L("The storyteller gets a topic and a secret order: tell the truth, or make it all up.", "Quem conta recebe um tema e uma ordem secreta: dizer a verdade ou inventar tudo."),
    L("Tell the story. Everyone else gets three questions to poke holes in it.", "Conte a história. Os outros têm três perguntas para achar furos."),
    L("True or false? You score for calling it right; the storyteller scores for everyone they fool.", "Verdade ou mentira? Ponto para quem acertar; quem conta pontua por cada pessoa enganada."),
  ],
  options: [{ id: "categories", type: "categories", label: L("Stories about", "Histórias sobre"), default: null }],

  setup({ players, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0) };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "prep" ? [s.teller] : s.phase === "vote" ? missing(s.votes, listeners(s)) : []),
  secret: (s, seat) => (s.phase === "tell" && seat === s.teller ? [order(s)] : null),
  aside: (s) => (s.phase === "prep"
    ? [{ t: "title", text: L("{who} is getting a story straight.", "{who} está preparando a história.", { who: s.players[s.teller].name }) }]
    : [topic(s), { t: "text", text: L("Keep a straight face.", "Mantenha a cara séria.") }]),

  view(s) {
    const who = s.players[s.teller].name;
    switch (s.phase) {
      case "prep":
        return {
          blocks: [
            topic(s), order(s),
            { t: "buttons", items: [
              { label: L("I'm ready", "Tudo pronto"), do: { type: "ready" }, kind: "primary", peek: true },
              { label: L("Different topic", "Outro tema"), do: { type: "swap" }, kind: "quiet" },
            ] },
          ],
        };
      case "tell":
        return {
          blocks: [
            { t: "eyebrow", text: L("{who} has the floor", "{who} com a palavra", { who }) },
            topic(s),
            { t: "text", text: L("Hear it out, then ask up to three questions.", "Ouçam tudo e façam até três perguntas.") },
            { t: "buttons", items: [{ label: L("True or false?", "Verdade ou mentira?"), do: { type: "vote" }, kind: "primary" }] },
          ],
        };
      case "vote":
        return {
          blocks: [
            { t: "eyebrow", text: L("Your verdict", "Seu veredito") },
            { t: "title", text: L("Did that really happen to {who}?", "Isso aconteceu mesmo com {who}?", { who }) },
            { t: "pick", do: "judge", layout: "sides", confirm: L("Lock it in", "Confirmar"), options: [{ value: true, label: L("True", "Verdade"), kind: "good" }, { value: false, label: L("Made up", "Mentira"), kind: "bad" }] },
          ],
        };
      case "result": {
        const fooled = listeners(s).filter((seat) => s.votes[seat] !== s.honest);
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: fooled.length ? "boom" : "confetti" },
            { t: "eyebrow", text: fooled.length ? L("{who} got away with it", "{who} enganou direitinho", { who }) : L("Nobody was fooled", "Ninguém caiu") },
            { t: "title", big: true, text: s.honest ? L("It was true!", "Era verdade!") : L("All made up!", "Tudo mentira!") },
            { t: "answers", items: listeners(s).map((seat) => ({ seat, text: s.votes[seat] ? L("Believed it", "Acreditou") : L("Didn't buy it", "Não caiu nessa") })) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next storyteller", "Próxima história"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "swap":
        s.item = draw(s);
        return go(s, "prep");
      case "ready":
        return go(s, "tell");
      case "vote":
        return go(s, "vote");
      case "judge":
        s.votes[seat] = action.value;
        if (missing(s.votes, listeners(s)).length) return;
        listeners(s).forEach((i) => addScore(s, s.votes[i] === s.honest ? i : s.teller, 1));
        return go(s, "result");
      case "next":
        return newRound(s, rng);
    }
  },
};
