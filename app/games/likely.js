import { L, addScore, draw, go, leaders, missing, names, range, sample, seatOptions, tally } from "../kit.js";

const everyone = (s) => range(s.players.length);

function newRound(s) {
  s.round += 1;
  s.item = draw(s);
  s.gains = {};
  s.votes = {};
  go(s, s.mode === "point" ? "point" : "vote");
}

const FOLLOW_UPS = [
  L("{who}, any comment?", "{who}, alguma declaração?", "{who}, ¿algo que declarar?"),
  L("{who}, has this already happened? Be honest.", "{who}, isso já aconteceu? Diga a verdade.", "{who}, ¿esto ya pasó? Di la verdad."),
  L("Whoever knows {who} best: tell us why.", "Quem mais conhece {who} explica por quê.", "Quien mejor conozca a {who}, que explique por qué."),
  L("{who}, who deserved this crown more?", "{who}, quem merecia mais essa coroa?", "{who}, ¿quién merecía más esta corona?"),
  L("{who}, you have ten seconds to defend yourself.", "{who}, você tem dez segundos para se defender.", "{who}, tienes diez segundos para defenderte."),
];

const prompt = (s) => ({ t: "card", label: L("Who's most likely to…?", "Quem aqui é mais capaz de…?", "¿Quién es más capaz de…?"), text: s.item.prompt, big: true });

export default {
  id: "likely",
  name: L("Most Likely To", "É a Sua Cara", "¿Quién de nosotros?"),
  tagline: L("“Who's most likely to…?” Everyone points or votes in secret, and the winner has to explain.", "“Quem aqui é mais capaz de…?” Todos apontam ou votam em segredo, e quem ganhar se explica.", "“¿Quién es más capaz de…?” Todos señalan o votan en secreto, y quien gane da explicaciones."),
  min: 3,
  max: 16,
  best: [4, 16],
  minutes: 10,
  vibes: ["talk", "loud"],
  crowd: [],
  content: "likely.json",
  how: [
    L("Read the prompt. Everyone picks the person it fits best.", "Leiam a frase e escolham a pessoa que mais combina com ela.", "Lean la frase y elijan a la persona a la que mejor le queda."),
    L("Whoever gets the most votes takes the crown and has to explain why.", "Quem tiver mais votos leva a coroa e precisa se explicar.", "Quien reciba más votos se lleva la corona y tiene que dar explicaciones."),
    L("Play as many rounds as you like.", "Joguem quantas rodadas quiserem.", "Jueguen todas las rondas que quieran."),
  ],
  options: [
    {
      id: "mode", label: L("How to vote", "Como votar", "Cómo votar"), default: (n, room) => (room ? "secret" : "point"),
      values: [
        { value: "point", label: L("Point", "Apontar", "Señalar"), note: L("Fast. Everyone points on three.", "Rápido. No três, todos apontam.", "Rápido. A la cuenta de tres, todos señalan.") },
        { value: "secret", label: L("Secret", "Em segredo", "En secreto"), note: L("Everyone votes privately, then you see who picked who.", "Cada um vota em segredo. Depois vocês veem quem votou em quem.", "Cada quien vota en secreto. Después ven quién votó por quién.") },
      ],
    },
    { id: "categories", type: "categories", label: L("Prompts", "Frases", "Frases"), default: null },
  ],

  setup({ players, options, deck }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0), mode: options.mode };
    newRound(s);
    return s;
  },

  pending: (s) => (s.phase === "vote" ? missing(s.votes, everyone(s)) : []),
  aside: (s) => [prompt(s)],

  view(s) {
    switch (s.phase) {
      case "vote":
        return { blocks: [prompt(s), { t: "pick", do: "vote", options: seatOptions(s, everyone(s)), confirm: L("Vote", "Votar", "Votar") }] };
      case "point":
        return {
          blocks: [
            prompt(s),
            { t: "text", text: L("3, 2, 1… point! Then tap whoever got the most fingers.", "3, 2, 1… apontem! Depois toquem em quem recebeu mais dedos.", "3, 2, 1… ¡señalen! Luego toquen a quien recibió más dedos.") },
            { t: "pick", do: "crown", options: seatOptions(s, everyone(s)), confirm: L("Crown them", "Coroar", "Coronar") },
            { t: "buttons", items: [{ label: L("Skip this one", "Pular esta", "Saltar esta"), do: { type: "next" }, kind: "quiet" }] },
          ],
        };
      case "result":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "confetti" },
            { t: "crown", seats: s.crowned },
            { t: "title", big: true, text: names(s, s.crowned) },
            { t: "card", label: L("Most likely to", "Ninguém é mais capaz de", "Nadie es más capaz de"), text: s.item.prompt },
            ...(s.mode === "secret" ? [{ t: "bars", items: tallyBars(s) }] : []),
            { t: "text", text: s.follow },
            { t: "buttons", items: [{ label: L("Next one", "Próxima", "Siguiente"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat, rng }) {
    const crown = (seats) => {
      s.crowned = seats;
      seats.forEach((winner) => addScore(s, winner, 1));
      const template = sample(FOLLOW_UPS, rng);
      s.follow = L(template.en, template.pt, template.es, { who: names(s, seats) });
      go(s, "result");
    };
    switch (action.type) {
      case "vote":
        s.votes[seat] = action.value;
        if (!missing(s.votes, everyone(s)).length) crown(leaders(tally(Object.values(s.votes))).sort((a, b) => a - b));
        return;
      case "crown":
        return crown([action.value]);
      case "next":
        return newRound(s);
    }
  },
};

function tallyBars(s) {
  const by = new Map();
  for (const [voter, target] of Object.entries(s.votes)) by.set(target, [...(by.get(target) ?? []), Number(voter)]);
  return [...by].map(([seat, voters]) => ({ seat, voters, count: voters.length })).sort((a, b) => b.count - a.count);
}
