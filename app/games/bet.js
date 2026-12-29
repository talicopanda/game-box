import { L, draw, go, missing, range } from "../kit.js";

const everyone = (s) => range(s.players.length);

function newRound(s) {
  s.round += 1;
  s.item = draw(s);
  s.subject = (s.round - 1) % s.players.length;
  s.answers = {};
  go(s, "intro");
}

export default {
  id: "bet",
  name: L("Bet You Think I'll Say", "Aposto Que Você Acha"),
  tagline: L("One answers. Everyone else predicts it.", "Um responde. Os outros tentam adivinhar."),
  min: 2,
  max: 8,
  best: [2, 4],
  minutes: 10,
  vibes: ["couples", "talk"],
  content: "bet.json",
  how: [
    L("One person is in the hot seat and answers a question in secret.", "Uma pessoa fica na berlinda e responde uma pergunta em segredo."),
    L("Everyone else writes down what they think that answer is.", "Os outros escrevem o que acham que ela respondeu."),
    L("Reveal it all. No official score: decide for yourselves who really knows whom.", "Revelem tudo. Sem placar oficial: vocês decidem quem conhece quem."),
  ],
  options: [{
    id: "categories", type: "categories", label: L("Questions", "Perguntas"),
    default: (n) => (n > 2 ? ["know_me", "hypothetical", "ridiculous"] : null),
  }],

  setup({ players, deck }) {
    const s = { players, deck, pos: 0, round: 0 };
    newRound(s);
    return s;
  },

  // The hot seat answers first, so the phone starts with them.
  pending(s) {
    if (s.phase !== "answer") return [];
    const n = s.players.length;
    return missing(s.answers, everyone(s).map((i) => (s.subject + i) % n));
  },
  aside: (s) => [{ t: "card", text: s.item.prompt }],

  view(s, seat) {
    const who = s.players[s.subject].name;
    switch (s.phase) {
      case "intro":
        return {
          blocks: [
            { t: "eyebrow", text: L("Round {n}", "Rodada {n}", { n: s.round }) },
            { t: "crown", seats: [s.subject], plain: true },
            { t: "title", text: L("{who} is in the hot seat", "{who} está na berlinda", { who }) },
            { t: "card", text: s.item.prompt, big: true },
            { t: "buttons", items: [{ label: L("Answer in secret", "Responder em segredo"), do: { type: "begin" }, kind: "primary" }, { label: L("Different question", "Outra pergunta"), do: { type: "swap" }, kind: "quiet" }] },
          ],
        };
      case "answer":
        return {
          blocks: [
            { t: "eyebrow", text: seat === s.subject ? L("Answer for yourself", "Responda por você") : L("What will {who} say?", "O que {who} vai dizer?", { who }) },
            { t: "card", text: s.item.prompt, big: true },
            { t: "input", do: "answer", max: 140, placeholder: seat === s.subject ? L("Your honest answer", "Sua resposta sincera") : L("Your prediction", "Seu palpite"), confirm: L("Lock it in", "Confirmar") },
          ],
        };
      case "reveal":
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: s.item.prompt },
            { t: "card", label: L("{who} said", "{who} disse", { who }), text: s.answers[s.subject], big: true },
            { t: "answers", items: everyone(s).filter((i) => i !== s.subject).map((i) => ({ seat: i, text: s.answers[i] })) },
            { t: "text", text: L("{who}, who knows you best?", "{who}, quem conhece você melhor?", { who }) },
            { t: "buttons", items: [{ label: L("Next round", "Próxima rodada"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat }) {
    switch (action.type) {
      case "swap":
        s.item = draw(s);
        return go(s, "intro");
      case "begin":
        return go(s, "answer");
      case "answer":
        s.answers[seat] = action.value;
        if (!missing(s.answers, everyone(s)).length) go(s, "reveal");
        return;
      case "next":
        return newRound(s);
    }
  },
};
