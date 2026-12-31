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

const card = (s, seat) => ({ t: "secret", label: L("Your mission", "Sua missão", "Tu misión"), text: s.missions[seat].prompt, sub: L("Act natural.", "Finja naturalidade.", "Actúa con naturalidad.") });

export default {
  id: "missions",
  name: L("Secret Missions", "Missões Secretas", "Misiones secretas"),
  tagline: L("Everyone gets a secret task to pull off without getting caught. Runs all night while you do other things.", "Cada um recebe uma missão pra cumprir sem ninguém notar. Roda a noite toda, enquanto vocês fazem outras coisas.", "Cada quien recibe una misión para cumplir sin que nadie lo note. Dura toda la noche, mientras hacen otras cosas."),
  min: 3,
  max: 16,
  best: [4, 16],
  minutes: 90,
  passes: true,
  vibes: ["bluff", "loud"],
  crowd: ["family", "new"],
  content: "missions.json",
  how: [
    L("Everyone gets a secret mission, like “get someone to sing” or “get someone to stand on one leg”.", "Cada um recebe uma missão secreta, tipo “faça alguém cantar” ou “faça alguém ficar num pé só”.", "Cada quien recibe una misión secreta, como “haz que alguien cante” o “haz que alguien se pare en un pie”."),
    L("Go back to dinner, or play the other games. Pull yours off without anyone noticing.", "Voltem pro jantar ou joguem outra coisa. Cumpra a sua sem ninguém perceber.", "Vuelvan a la cena o jueguen otra cosa. Cumple la tuya sin que nadie se dé cuenta."),
    L("Did it? Open the app and claim the point. Caught in the act? The mission is burned.", "Conseguiu? Abra o app e pegue seu ponto. Deu na cara? Missão queimada.", "¿Lo lograste? Abre la app y reclama tu punto. ¿Se te notó? Misión quemada."),
  ],
  options: [{ id: "categories", type: "categories", label: L("Missions", "Missões", "Misiones"), default: null }],

  setup({ players, deck }) {
    const s = { players, deck, pos: 0, scores: players.map(() => 0), gains: {}, missions: {}, seen: {}, swapped: {}, log: [], phase: "brief" };
    players.forEach((_, seat) => assign(s, seat));
    return s;
  },

  pending: (s) => (s.phase === "brief" ? missing(s.seen, everyone(s)) : []),
  secret: (s, seat) => (s.phase === "live" ? [card(s, seat)] : null),

  finale: (s) => [
    { t: "fx", kind: "confetti" },
    { t: "eyebrow", text: L("Mission debrief", "Fim da operação", "Fin de la operación") },
    { t: "podium", items: everyone(s).map((seat) => ({ seat, score: s.scores[seat] })).sort((a, b) => b.score - a.score) },
    { t: "text", text: L("Still undercover:", "Missões que ficaram em segredo:", "Misiones que siguen en secreto:") },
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
              { label: L("Mission accepted", "Missão aceita", "Misión aceptada"), do: { type: "seen" }, kind: "primary", peek: true },
              ...(s.swapped[seat] ? [] : [{ label: L("Swap it (once)", "Trocar (só uma vez)", "Cambiarla (una sola vez)"), do: { type: "swap" }, kind: "quiet", peek: true }]),
            ] },
          ],
        };
      case "live":
        return {
          blocks: [
            { t: "eyebrow", text: L("Operation in progress", "Operação em andamento", "Operación en curso") },
            { t: "title", text: L("Trust nobody. Pass the salt.", "Não confie em ninguém. Me passa o sal?", "No confíes en nadie. ¿Me pasas la sal?") },
            seat == null
              ? { t: "pick", do: "claim", options: seatOptions(s, everyone(s)), confirm: L("Reveal this mission", "Revelar a missão", "Revelar la misión"), hint: L("Did someone pull it off, or get caught? Pick them.", "Alguém conseguiu ou deu na cara? Escolha a pessoa.", "¿Alguien lo logró o se le notó? Elige a la persona.") }
              : { t: "buttons", items: [{ label: L("I did it!", "Consegui!", "¡Lo logré!"), do: { type: "claim", value: seat }, by: seat, kind: "primary" }] },
            scoreBlock(s),
          ],
        };
      case "judge": {
        const who = s.players[s.claimer].name;
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: L("{who}'s mission:", "A missão de {who}:", "La misión de {who}:", { who }) },
            { t: "card", text: s.missions[s.claimer].prompt, big: true },
            { t: "text", text: L("The table decides. Did {who} get away with it?", "A mesa decide: {who} conseguiu sem ninguém perceber?", "La mesa decide: ¿{who} lo logró sin que nadie se diera cuenta?", { who }) },
            { t: "buttons", items: [
              { label: L("Pulled it off, +1", "Conseguiu, +1", "Lo logró, +1"), do: { type: "judge", value: true }, kind: "good" },
              { label: L("Busted, no points", "Deu na cara, sem ponto", "Se le notó, sin punto"), do: { type: "judge", value: false }, kind: "bad" },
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
