import { L, aloudOption, draw, go, missing, range } from "../kit.js";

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
  name: L("Bet You Think I'll Say", "Eu Já Sabia", "Ya lo sabía"),
  tagline: L("One person answers a question in secret. Everyone else guesses what they said.", "Uma pessoa responde uma pergunta em segredo. Os outros tentam adivinhar o que ela respondeu.", "Una persona responde una pregunta en secreto. Los demás intentan adivinar qué respondió."),
  min: 2,
  max: 8,
  best: [2, 4],
  minutes: 10,
  passes: true,
  vibes: ["couples", "talk"],
  crowd: [],
  content: "bet.json",
  how: [
    L("One person is in the hot seat and answers a question in secret.", "Uma pessoa fica na berlinda e responde uma pergunta em segredo.", "Una persona pasa al banquillo y responde una pregunta en secreto."),
    L("Everyone else writes down what they think that answer is.", "Os outros escrevem o que acham que ela respondeu.", "Los demás escriben lo que creen que respondió."),
    L("Reveal it all. No official score: you decide who really knows who.", "Revelem tudo. Sem placar oficial: vocês decidem quem conhece quem.", "Se revela todo. Sin marcador oficial: ustedes deciden quién conoce a quién."),
  ],
  options: [
    aloudOption(L("No typing. Everyone guesses out loud, then the hot seat tells the truth.", "Sem escrever. Todos dão um palpite em voz alta e depois vem a resposta.", "Sin escribir. Todos adivinan en voz alta y luego llega la verdad.")),
    {
      id: "categories", type: "categories", label: L("Questions", "Perguntas", "Preguntas"),
      default: (n) => (n > 2 ? ["know_me", "hypothetical", "ridiculous"] : null),
    },
  ],
  aloud: (s) => { if (s.phase === "answer") go(s, "intro"); },

  setup({ players, options, deck }) {
    const s = { players, deck, pos: 0, round: 0, aloud: options.aloud };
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
            { t: "eyebrow", text: L("Round {n}", "Rodada {n}", "Ronda {n}", { n: s.round }) },
            ...(s.aloud ? [] : [{ t: "crown", seats: [s.subject], plain: true }]),
            { t: "title", text: L("{who} is in the hot seat", "{who} está na berlinda", "{who} está en el banquillo", { who }) },
            { t: "card", text: s.item.prompt, big: true },
            ...(s.aloud ? [{ t: "text", text: L("{who}, think of your answer and keep it to yourself. Everyone else, guess it out loud. Then {who} tells the truth.", "{who}, pense na resposta e não diga ainda. Os outros dão um palpite em voz alta. Depois, {who} conta a verdade.", "{who}, piensa tu respuesta y guárdatela. Los demás, adivinen en voz alta. Luego {who} dice la verdad.", { who }) }] : []),
            { t: "buttons", items: [s.aloud ? { label: L("Next round", "Próxima rodada", "Siguiente ronda"), do: { type: "next" }, kind: "primary" } : { label: L("Answer in secret", "Responder em segredo", "Responder en secreto"), do: { type: "begin" }, kind: "primary" }, { label: L("Different question", "Outra pergunta", "Otra pregunta"), do: { type: "swap" }, kind: "quiet" }] },
          ],
        };
      case "answer":
        return {
          blocks: [
            { t: "eyebrow", text: seat === s.subject ? L("Answer for yourself", "Responda por você", "Responde por ti") : L("What will {who} say?", "O que {who} vai dizer?", "¿Qué va a decir {who}?", { who }) },
            { t: "card", text: s.item.prompt, big: true },
            { t: "input", do: "answer", max: 140, placeholder: seat === s.subject ? L("Your honest answer", "Sua resposta sincera", "Tu respuesta sincera") : L("Your prediction", "Seu palpite", "Tu predicción"), confirm: L("Lock it in", "Confirmar", "Confirmar") },
          ],
        };
      case "reveal":
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: s.item.prompt },
            { t: "card", label: L("{who} said", "{who} disse", "{who} dijo", { who }), text: s.answers[s.subject], big: true },
            { t: "answers", items: everyone(s).filter((i) => i !== s.subject).map((i) => ({ seat: i, text: s.answers[i] })) },
            { t: "text", text: L("{who}, who knows you best?", "{who}, quem te conhece melhor?", "{who}, ¿quién te conoce mejor?", { who }) },
            { t: "buttons", items: [{ label: L("Next round", "Próxima rodada", "Siguiente ronda"), do: { type: "next" }, kind: "primary" }] },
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
