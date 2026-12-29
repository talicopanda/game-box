import { L, addScore, draw, go, missing, range, scoreBlock, seatOptions } from "../kit.js";

const everyone = (s) => range(s.players.length);

function assign(s, seat) {
  // Two people must never be hunting the same thing at once.
  const busy = new Set(Object.values(s.missions).filter(Boolean).map((m) => m.id));
  let item = draw(s);
  for (let i = 0; busy.has(item.id) && i < s.deck.length; i++) item = draw(s);
  s.missions[seat] = item;
  delete s.seen[seat];
}

const card = (s, seat) => ({ t: "secret", label: L("Your mission", "Sua missão"), text: s.missions[seat].prompt, sub: L("Act natural.", "Aja naturalmente.") });

export default {
  id: "missions",
  name: L("Secret Missions", "Missões Secretas"),
  tagline: L("Runs in the background of your whole evening.", "Roda em segundo plano a noite inteira."),
  min: 3,
  max: 16,
  best: [4, 16],
  minutes: 90,
  vibes: ["bluff", "loud"],
  content: "missions.json",
  how: [
    L("Everyone gets a secret mission, like “get someone to sing” or “make two people arm-wrestle”.", "Cada um recebe uma missão secreta, como “faça alguém cantar” ou “faça dois disputarem queda de braço”."),
    L("Go back to dinner, or play the other games. Pull yours off without anyone noticing.", "Voltem ao jantar ou joguem outra coisa. Cumpra a sua sem ninguém notar."),
    L("Did it? Open the app and claim the point. Caught in the act? The mission is burned.", "Conseguiu? Abra o app e pegue o ponto. No flagra? A missão está queimada."),
  ],
  options: [{ id: "categories", type: "categories", label: L("Missions", "Missões"), default: null }],

  setup({ players, deck }) {
    const s = { players, deck, pos: 0, scores: players.map(() => 0), gains: {}, missions: {}, seen: {}, swapped: {}, log: [], phase: "brief" };
    players.forEach((_, seat) => assign(s, seat));
    return s;
  },

  pending: (s) => (s.phase === "brief" ? missing(s.seen, everyone(s)) : []),
  secret: (s, seat) => (s.phase === "live" ? [card(s, seat)] : null),

  finale: (s) => [
    { t: "fx", kind: "confetti" },
    { t: "eyebrow", text: L("Mission debrief", "Fim da operação") },
    { t: "podium", items: everyone(s).map((seat) => ({ seat, score: s.scores[seat] })).sort((a, b) => b.score - a.score) },
    { t: "text", text: L("Still undercover:", "Ainda em segredo:") },
    { t: "answers", items: everyone(s).map((seat) => ({ seat, text: s.missions[seat].prompt })) },
  ],

  view(s, seat) {
    switch (s.phase) {
      case "brief":
        return {
          sub: s.missions[seat].id,
          blocks: [
            card(s, seat),
            { t: "buttons", items: [
              { label: L("Mission accepted", "Missão aceita"), do: { type: "seen" }, kind: "primary", peek: true },
              ...(s.swapped[seat] ? [] : [{ label: L("Swap it (once)", "Trocar (só uma vez)"), do: { type: "swap" }, kind: "quiet", peek: true }]),
            ] },
          ],
        };
      case "live":
        return {
          blocks: [
            { t: "eyebrow", text: L("Operation in progress", "Operação em andamento") },
            { t: "title", text: L("Trust nobody. Pass the salt.", "Não confie em ninguém. Passe o sal.") },
            seat == null
              ? { t: "pick", do: "claim", options: seatOptions(s, everyone(s)), confirm: L("Reveal this mission", "Revelar a missão"), hint: L("Someone pulled it off, or got caught? Pick them.", "Alguém conseguiu, ou foi pego? Escolha a pessoa.") }
              : { t: "buttons", items: [{ label: L("I did it!", "Consegui!"), do: { type: "claim", value: seat }, by: seat, kind: "primary" }] },
            scoreBlock(s),
          ],
        };
      case "judge": {
        const who = s.players[s.claimer].name;
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: L("{who}'s mission was to", "A missão de {who} era", { who }) },
            { t: "card", text: s.missions[s.claimer].prompt, big: true },
            { t: "text", text: L("The table decides. Did {who} get away with it?", "A mesa decide. {who} conseguiu sem ser notado?", { who }) },
            { t: "buttons", items: [
              { label: L("Pulled it off, +1", "Conseguiu, +1"), do: { type: "judge", value: true }, kind: "good" },
              { label: L("Busted, no points", "No flagra, sem pontos"), do: { type: "judge", value: false }, kind: "bad" },
            ] },
          ],
        };
      }
    }
  },

  act(s, action, { seat }) {
    switch (action.type) {
      case "seen":
        s.seen[seat] = true;
        if (!missing(s.seen, everyone(s)).length) go(s, "live");
        return;
      case "swap":
        s.swapped[seat] = true;
        return assign(s, seat);
      case "claim":
        s.claimer = action.value;
        s.gains = {};
        return go(s, "judge");
      case "judge":
        if (action.value) addScore(s, s.claimer, 1);
        assign(s, s.claimer);
        delete s.swapped[s.claimer];
        return go(s, "brief");
    }
  },
};
