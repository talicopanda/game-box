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
  L("{who}, any comment?", "{who}, algum comentário?"),
  L("{who}, name one time you nearly did.", "{who}, conte uma vez em que quase aconteceu."),
  L("Whoever knows {who} best: tell us why.", "Quem conhece {who} melhor: conte por quê."),
  L("{who}, who should it have been instead?", "{who}, quem deveria ter sido no seu lugar?"),
  L("{who}, you have ten seconds to defend yourself.", "{who}, você tem dez segundos para se defender."),
];

const prompt = (s) => ({ t: "card", label: L("Who's most likely to…", "Quem é mais provável que…"), text: s.item.prompt, big: true });

export default {
  id: "likely",
  name: L("Most Likely To", "Mais Provável"),
  tagline: L("Find out what your friends really think of you.", "Descubra o que seus amigos realmente acham de você."),
  min: 3,
  max: 16,
  best: [4, 16],
  minutes: 10,
  vibes: ["talk", "loud"],
  content: "likely.json",
  how: [
    L("Read the prompt. Everyone picks the person it fits best.", "Leiam a frase. Cada um escolhe quem combina mais com ela."),
    L("Whoever gets the most votes takes the crown and has to answer for it.", "Quem receber mais votos ganha a coroa e precisa se explicar."),
    L("Keep going until friendships are tested.", "Continuem até as amizades serem testadas."),
  ],
  options: [
    {
      id: "mode", label: L("How to vote", "Como votar"), default: (n, room) => (room ? "secret" : "point"),
      values: [
        { value: "point", label: L("Point", "Apontar"), note: L("Fast. Everyone points on three.", "Rápido. Todo mundo aponta no três.") },
        { value: "secret", label: L("Secret", "Secreto"), note: L("Everyone votes privately, then you see who said what.", "Cada um vota em segredo, depois vocês veem quem votou em quem.") },
      ],
    },
    { id: "categories", type: "categories", label: L("Prompts", "Frases"), default: null },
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
        return { blocks: [prompt(s), { t: "pick", do: "vote", options: seatOptions(s, everyone(s)), confirm: L("Vote", "Votar") }] };
      case "point":
        return {
          blocks: [
            prompt(s),
            { t: "text", text: L("3, 2, 1… point! Then tap whoever got the most fingers.", "3, 2, 1… aponta! Depois toque em quem recebeu mais dedos.") },
            { t: "pick", do: "crown", options: seatOptions(s, everyone(s)), confirm: L("Crown them", "Coroar") },
            { t: "buttons", items: [{ label: L("Skip this one", "Pular esta"), do: { type: "next" }, kind: "quiet" }] },
          ],
        };
      case "result":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "confetti" },
            { t: "crown", seats: s.crowned },
            { t: "title", big: true, text: names(s, s.crowned) },
            { t: "card", label: L("Most likely to", "Mais provável que"), text: s.item.prompt },
            ...(s.mode === "secret" ? [{ t: "bars", items: tallyBars(s) }] : []),
            { t: "text", text: s.follow },
            { t: "buttons", items: [{ label: L("Next one", "Próxima"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat, rng }) {
    const crown = (seats) => {
      s.crowned = seats;
      seats.forEach((winner) => addScore(s, winner, 1));
      const template = sample(FOLLOW_UPS, rng);
      s.follow = L(template.en, template.pt, { who: names(s, seats) });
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
