import { L, aloudOption, draw, go } from "../kit.js";

export const pointsFor = (target, guess) => {
  const gap = Math.abs(target - guess);
  return gap <= 4 ? 4 : gap <= 9 ? 3 : gap <= 14 ? 2 : 0;
};
const turnsEach = (n) => (n >= 6 ? 1 : n >= 4 ? 2 : 3);

function newRound(s, rng) {
  s.round += 1;
  s.psychic = (s.round - 1) % s.players.length;
  s.item = draw(s);
  s.target = 6 + Math.floor(rng() * 89);
  s.guess = 50;
  s.clue = null;
  go(s, "clue");
}

const RATINGS = [
  [0.85, L("Almost perfect.", "Quase perfeito.", "Casi perfecto.")],
  [0.65, L("Very much in tune.", "Muita sintonia.", "Mucha sintonía.")],
  [0.45, L("A good result.", "Um bom resultado.", "Un buen resultado.")],
  [0.2, L("There's room to improve.", "Ainda dá para melhorar.", "Todavía se puede mejorar.")],
  [0, L("Not in tune yet.", "Ainda falta sintonia.", "Todavía falta sintonía.")],
];

export default {
  id: "dial",
  name: L("On the Dial", "Sintonia", "En sintonía"),
  tagline: L("One person sees a target between two extremes and gives one clue. Everyone else turns the dial to find it.", "Uma pessoa vê o alvo entre dois extremos e dá uma dica. Os outros giram o ponteiro para encontrá-lo.", "Una persona ve el objetivo entre dos extremos y da una pista. Los demás giran la aguja para encontrarlo."),
  min: 2,
  max: 12,
  best: [2, 8],
  minutes: 15,
  vibes: ["team", "talk"],
  crowd: ["family", "new"],
  content: "dial.json",
  how: [
    L("One person sees a hidden target between two opposites, like “cold” and “hot”.", "Uma pessoa vê um alvo escondido entre dois opostos, como “frio” e “quente”.", "Una persona ve un objetivo oculto entre dos opuestos, como “frío” y “caliente”."),
    L("They give one clue that matches that point: “coffee you forgot about”.", "Ela dá uma dica que corresponde a esse ponto: “café que você esqueceu na mesa”.", "Da una pista que corresponda a ese punto: “el café que olvidaste en la mesa”."),
    L("Everyone else argues and turns the dial. The closer you get, the more the team scores.", "Os outros discutem e giram o ponteiro. Quanto mais perto, mais pontos para o time.", "Los demás discuten y giran la aguja. Cuanto más cerca, más puntos para el equipo."),
  ],
  options: [aloudOption(L("No typing. See the target, then say your clue.", "Sem escrever. Veja o alvo e fale a dica.", "Sin escribir. Mira el objetivo y di tu pista."))],
  aloud: (s) => { if (s.phase === "clue") go(s, "clue"); },

  setup({ players, options, deck, rng }) {
    const s = { players, aloud: options.aloud, deck, pos: 0, round: 0, total: 0, rounds: players.length * turnsEach(players.length) };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "clue" ? [s.psychic] : []),

  aside: (s) => [
    { t: "eyebrow", text: L("Round {a} of {b}", "Rodada {a} de {b}", "Ronda {a} de {b}", { a: s.round, b: s.rounds }) },
    { t: "title", text: L("{who} is thinking of a clue.", "{who} está pensando numa dica.", "{who} está pensando en una pista.", { who: s.players[s.psychic].name }) },
    { t: "dial", left: s.item.left, right: s.item.right, value: null },
  ],

  finale(s) {
    const played = s.phase === "result" ? s.round : s.round - 1;
    const ratio = played ? s.total / (played * 4) : 0;
    return [
      { t: "fx", kind: ratio >= 0.45 ? "confetti" : "none" },
      { t: "eyebrow", text: L("Team score", "Placar do time", "Marcador del equipo") },
      { t: "title", big: true, text: L("{a} out of {b}", "{a} de {b}", "{a} de {b}", { a: s.total, b: played * 4 }) },
      { t: "text", text: RATINGS.find(([min]) => ratio >= min)[1] },
    ];
  },

  view(s, seat) {
    const eyebrow = { t: "eyebrow", text: L("Round {a} of {b} · {p} pts", "Rodada {a} de {b} · {p} pts", "Ronda {a} de {b} · {p} pts", { a: s.round, b: s.rounds, p: s.total }) };
    const { left, right } = s.item;
    const psychic = s.players[s.psychic].name;
    switch (s.phase) {
      case "clue":
        return {
          blocks: [
            eyebrow,
            { t: "title", text: L("Give a clue that matches the target.", "Dê uma dica que corresponda ao alvo.", "Da una pista que corresponda al objetivo.") },
            { t: "dial", left, right, value: null, target: s.target },
            ...(s.aloud ? [] : [{ t: "input", do: "clue", max: 60, placeholder: L("Your clue", "Sua dica", "Tu pista"), confirm: L("That's my clue", "Essa é a minha dica", "Esa es mi pista") }]),
            { t: "buttons", items: [...(s.aloud ? [{ label: L("I've got my clue", "Já tenho a dica", "Ya tengo mi pista"), do: { type: "said" }, kind: "primary" }] : []), { label: L("Different card", "Outra carta", "Otra carta"), do: { type: "swap" }, kind: "quiet" }] },
          ],
        };
      case "guess": {
        const mine = seat != null && seat === s.psychic;
        return {
          blocks: [
            eyebrow,
            s.clue == null
              ? { t: "card", text: L("{who}, say your clue out loud", "{who}, fale sua dica em voz alta", "{who}, di tu pista en voz alta", { who: psychic }), big: true }
              : { t: "card", label: L("{who} says", "{who} diz", "{who} dice", { who: psychic }), text: s.clue, big: true },
            { t: "dial", left, right, value: s.guess, ...(mine ? {} : { do: "turn", open: true }) },
            { t: "text", text: mine ? L("Stay silent and don't react.", "Fique em silêncio e não reaja.", "Guarda silencio y no reacciones.") : L("Drag the dial. {who} stays silent.", "Arrastem o ponteiro. {who} fica em silêncio.", "Arrastren la aguja. {who} guarda silencio.", { who: psychic }) },
            ...(mine ? [] : [{ t: "buttons", items: [{ label: L("Lock it in", "Confirmar", "Confirmar"), do: { type: "lock" }, kind: "primary", open: true }] }]),
          ],
        };
      }
      case "result": {
        const points = pointsFor(s.target, s.guess);
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: points === 4 ? "confetti" : points ? "none" : "boom" },
            { t: "title", big: true, text: { 4: L("Bullseye! +4", "No alvo! +4", "¡En el blanco! +4"), 3: L("Very close. +3", "Muito perto. +3", "Muy cerca. +3"), 2: L("Close. +2", "Perto. +2", "Cerca. +2"), 0: L("Far off", "Longe", "Lejos") }[points] },
            { t: "dial", left, right, value: s.guess, target: s.target, reveal: true },
            { t: "text", text: s.clue == null ? L("{who}, explain your clue.", "{who}, explique a sua dica.", "{who}, explica tu pista.", { who: psychic }) : L("The clue was “{c}”. {who}, explain it.", "A dica era “{c}”. {who}, explique.", "La pista era “{c}”. {who}, explícala.", { c: s.clue, who: psychic }) },
            { t: "buttons", items: [{ label: s.round < s.rounds ? L("Next round", "Próxima rodada", "Siguiente ronda") : L("Final score", "Placar final", "Marcador final"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { rng }) {
    switch (action.type) {
      case "swap":
        s.item = draw(s);
        s.target = 6 + Math.floor(rng() * 89);
        return go(s, "clue");
      case "said":
        s.clue = null;
        return go(s, "guess");
      case "clue":
        s.clue = action.value;
        return go(s, "guess");
      case "turn":
        s.guess = action.value;
        return;
      case "lock":
        s.total += pointsFor(s.target, s.guess);
        return go(s, "result");
      case "next":
        if (s.round < s.rounds) return newRound(s, rng);
        s.over = true;
        s.step += 1;
    }
  },
};
