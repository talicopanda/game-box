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
  [0.85, L("Are you all the same person?", "Vocês são a mesma pessoa?", "¿Seguro que no son la misma persona?")],
  [0.65, L("Totally in sync.", "Sintonia de verdade.", "Sintonía de verdad.")],
  [0.45, L("You've clearly met before.", "Dá pra ver que vocês já se conheciam.", "Se nota que ya se conocían.")],
  [0.2, L("Same table, different planets.", "Mesma mesa, planetas diferentes.", "Misma mesa, distintos planetas.")],
  [0, L("Have you considered talking more?", "Já pensaram em conversar mais?", "¿Han pensado en hablar más?")],
];

export default {
  id: "dial",
  name: L("On the Dial", "Sintonia", "En sintonía"),
  tagline: L("One person sees a target between two extremes and gives one clue. Everyone else turns the dial to find it.", "Uma pessoa vê o alvo entre dois extremos e dá uma dica. O resto gira o ponteiro pra achar.", "Una persona ve el objetivo entre dos extremos y da una pista. Los demás giran la aguja para encontrarlo."),
  min: 2,
  max: 12,
  best: [2, 8],
  minutes: 15,
  vibes: ["team", "talk"],
  crowd: ["family", "new"],
  content: "dial.json",
  how: [
    L("One person sees a hidden target between two opposites, like “cold” and “hot”.", "Uma pessoa vê um alvo escondido entre dois opostos, como “frio” e “quente”.", "Una persona ve un objetivo oculto entre dos opuestos, como “frío” y “caliente”."),
    L("They give one clue that lands right there: “coffee you forgot about”.", "Ela dá uma dica que cai bem ali: “café que você esqueceu na mesa”.", "Da una pista que caiga justo ahí: “el café que olvidaste en la mesa”."),
    L("Everyone else argues and turns the dial. The closer you get, the more the team scores.", "O resto discute e gira o ponteiro. Quanto mais perto, mais pontos pro time.", "Los demás discuten y giran la aguja. Cuanto más cerca, más puntos para el equipo."),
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
            { t: "title", text: L("Give a clue that lands on the target.", "Dê uma dica que caia bem no alvo.", "Da una pista que caiga justo en el objetivo.") },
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
            { t: "text", text: mine ? L("Not a word. Not even an eyebrow.", "Nem um pio. Nem uma sobrancelha.", "Ni una palabra. Ni una ceja.") : L("Drag the dial. {who} stays silent.", "Arrastem o ponteiro. {who} fica em silêncio.", "Arrastren la aguja. {who} guarda silencio.", { who: psychic }) },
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
            { t: "title", big: true, text: { 4: L("Bullseye! +4", "Na mosca! +4", "¡En el blanco! +4"), 3: L("So close. +3", "Quase. +3", "Por poquito. +3"), 2: L("In the area. +2", "Por ali. +2", "Por ahí. +2"), 0: L("Way off", "Passou longe", "Ni cerca") }[points] },
            { t: "dial", left, right, value: s.guess, target: s.target, reveal: true },
            { t: "text", text: s.clue == null ? L("{who}, explain yourself.", "Explica essa, {who}.", "A ver, {who}, explica eso.", { who: psychic }) : L("The clue was “{c}”. {who}, explain yourself.", "A dica era “{c}”. Explica essa, {who}.", "La pista era “{c}”. A ver, {who}, explica eso.", { c: s.clue, who: psychic }) },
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
