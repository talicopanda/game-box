import { L, go, missing, range, shuffle } from "../kit.js";

const everyone = (s) => range(s.players.length);
export const TEAMS = [L("Team Pink", "Time Rosa"), L("Team Blue", "Time Azul"), L("Team Lime", "Time Limão")];

export const LAPS = [
  { name: L("Describe it", "Descreva"), rule: L("Say anything except the words on the slip.", "Diga qualquer coisa, menos as palavras do papel.") },
  { name: L("One word", "Uma palavra"), rule: L("Same slips. You get exactly one word.", "Os mesmos papéis. Você só pode dizer uma palavra.") },
  { name: L("Charades", "Mímica"), rule: L("Same slips again. Not a sound.", "Os mesmos papéis de novo. Nem um pio.") },
];

function makeTeams(s, rng) {
  const mixed = shuffle(everyone(s), rng);
  s.teams = range(s.teamCount).map((t) => mixed.filter((_, i) => i % s.teamCount === t));
}

const giver = (s) => s.teams[s.team][s.turns[s.team] % s.teams[s.team].length];
const teamsBlock = (s) => ({
  t: "teams",
  items: s.teams.map((seats, i) => ({ name: TEAMS[i], seats, score: s.lap == null ? null : s.points[i], tint: i, win: s.over ? s.points[i] === Math.max(...s.points) : i === s.team && s.lap != null })),
});

function startLap(s, lap, rng) {
  s.lap = lap;
  s.bowl = shuffle(range(s.words.length), rng);
  go(s, "lap");
}

export default {
  id: "fishbowl",
  name: L("Fishbowl", "Papeizinhos"),
  tagline: L("Same words, three laps, less and less to say.", "As mesmas palavras, três voltas, cada vez menos a dizer."),
  min: 4,
  max: 16,
  best: [6, 16],
  minutes: 25,
  vibes: ["loud", "team"],
  content: "fishbowl.json",
  how: [
    L("Everyone drops a few words, names or in-jokes into the bowl.", "Cada um coloca palavras, nomes ou piadas internas no pote."),
    L("Lap one: describe them. Lap two: one word only. Lap three: charades. The slips stay the same.", "Primeira volta: descrever. Segunda: só uma palavra. Terceira: mímica. Os papéis são os mesmos."),
    L("Your team guesses as many as it can before the buzzer.", "Seu time adivinha o máximo que puder antes do alarme."),
  ],
  options: [
    {
      id: "source", label: L("Words", "Palavras"), default: "ours",
      values: [
        { value: "ours", label: L("We write them", "A gente escreve"), note: L("Better. In-jokes welcome.", "Melhor. Vale piada interna.") },
        { value: "box", label: L("From the box", "Da caixa"), note: L("Faster. Start right away.", "Mais rápido. Comecem já.") },
      ],
    },
    { id: "each", label: L("Slips per person", "Papéis por pessoa"), default: (n) => (n >= 8 ? 3 : 4), values: [2, 3, 4, 5].map((n) => ({ value: n, label: L(`${n}`, `${n}`) })) },
    { id: "seconds", label: L("Turn length", "Tempo por vez"), default: 45, values: [30, 45, 60].map((n) => ({ value: n, label: L(`${n}s`, `${n}s`) })) },
    { id: "teams", label: L("Teams", "Times"), default: 2, values: (n) => (n >= 6 ? [2, 3] : [2]).map((t) => ({ value: t, label: L(`${t}`, `${t}`) })) },
  ],

  setup({ players, options, deck, rng }) {
    const s = {
      players, each: options.each, seconds: options.seconds, teamCount: options.teams, slips: {}, lap: null,
      hints: players.map((_, seat) => range(8).map((i) => deck[(seat * 8 + i) % deck.length].word)),
      points: Array(options.teams).fill(0), turns: Array(options.teams).fill(0), team: 0,
      phase: options.source === "ours" ? "write" : "teams",
    };
    if (options.source === "box") s.words = deck.slice(0, Math.min(deck.length, options.each * players.length)).map((item) => item.word);
    makeTeams(s, rng);
    return s;
  },

  pending(s) {
    if (s.phase === "write") return missing(s.slips, everyone(s));
    return s.phase === "up" || s.phase === "live" ? [giver(s)] : [];
  },

  aside(s) {
    if (s.phase === "write") return null;
    const who = s.players[giver(s)].name;
    return [
      { t: "eyebrow", text: LAPS[s.lap].name },
      { t: "title", big: true, text: s.phase === "live" ? L("{who} is on. Shout it out!", "É a vez de {who}. Gritem!", { who }) : L("{who} is up next", "{who} é a próxima pessoa", { who }) },
      ...(s.phase === "live" ? [{ t: "timer", endsAt: s.endsAt, total: s.seconds }] : []),
      teamsBlock(s),
    ];
  },

  finale(s) {
    if (s.lap == null) return null;
    const best = Math.max(...s.points);
    const winners = s.points.filter((p) => p === best).length;
    return [
      { t: "fx", kind: "confetti" },
      { t: "eyebrow", text: L("The bowl is empty", "O pote está vazio") },
      { t: "title", big: true, text: winners > 1 ? L("It's a tie!", "Empate!") : L("{t} wins!", "{t} venceu!", { t: TEAMS[s.points.indexOf(best)] }) },
      teamsBlock({ ...s, over: true }),
    ];
  },

  view(s, seat) {
    switch (s.phase) {
      case "write":
        return {
          blocks: [
            { t: "eyebrow", text: L("Into the bowl", "Para o pote") },
            { t: "title", text: L("Write {n} things to guess", "Escreva {n} coisas para adivinhar", { n: s.each }) },
            { t: "text", text: L("People, places, films, in-jokes. Anything your friends could act out.", "Pessoas, lugares, filmes, piadas internas. Tudo que dê para fazer em mímica.") },
            { t: "input", do: "slips", lines: s.each, max: 40, placeholder: range(s.each).map((i) => L(`Slip ${i + 1}`, `Papel ${i + 1}`)), hints: s.hints[seat], confirm: L("Drop them in", "Jogar no pote") },
          ],
        };
      case "teams":
        return {
          blocks: [
            { t: "title", text: L("Sit so your team is spread out", "Sentem com os times intercalados") }, teamsBlock(s),
            { t: "buttons", items: [{ label: L("Let's go", "Vamos lá"), do: { type: "ready" }, kind: "primary" }, { label: L("Shuffle teams", "Sortear de novo"), do: { type: "mix" }, kind: "quiet" }] },
          ],
        };
      case "lap":
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: L("Lap {n} of 3", "Volta {n} de 3", { n: s.lap + 1 }) },
            { t: "title", big: true, text: LAPS[s.lap].name },
            { t: "text", text: LAPS[s.lap].rule },
            ...(s.lap ? [teamsBlock(s)] : []),
            { t: "buttons", items: [{ label: L("Start this lap", "Começar a volta"), do: { type: "lap" }, kind: "primary" }] },
          ],
        };
      case "up":
        return {
          blocks: [
            { t: "eyebrow", text: L("Lap {n}: {name}", "Volta {n}: {name}", { n: s.lap + 1, name: LAPS[s.lap].name }) },
            { t: "title", big: true, text: L("Ready, {who}?", "Tudo pronto, {who}?", { who: s.players[seat].name }) },
            { t: "text", text: LAPS[s.lap].rule },
            { t: "note", text: L("{n} slips left in the bowl", "{n} papéis no pote", { n: s.bowl.length }) },
            { t: "buttons", items: [{ label: L("Start the clock", "Começar"), do: { type: "start" }, kind: "primary" }] },
          ],
        };
      case "live":
        return {
          sub: `${s.got.length}-${s.skips}`, steady: true,
          blocks: [
            { t: "timer", endsAt: s.endsAt, total: s.seconds, do: "timeup" },
            { t: "eyebrow", text: LAPS[s.lap].name },
            { t: "card", text: s.words[s.bowl[0]], big: true, fill: true },
            { t: "buttons", row: true, items: [
              { label: L("Skip", "Pular"), do: { type: "skip" }, kind: "plain" },
              { label: L("Got it! ({n})", "Acertou! ({n})", { n: s.got.length }), do: { type: "got" }, kind: "good" },
            ] },
          ],
        };
      case "summary":
        return {
          quick: true,
          blocks: [
            { t: "eyebrow", text: s.bowl.length ? L("Time!", "Tempo!") : L("Bowl empty!", "Pote vazio!") },
            { t: "title", big: true, text: s.got.length === 1 ? L("1 slip", "1 papel") : L("{n} slips", "{n} papéis", { n: s.got.length }) },
            ...(s.got.length ? [{ t: "chips", items: s.got.map((i) => s.words[i]) }] : [{ t: "text", text: L("We don't talk about that turn.", "Não se fala mais nisso.") }]),
            teamsBlock(s),
            { t: "buttons", items: [{ label: s.bowl.length ? L("Next team", "Próximo time") : s.lap < 2 ? L("Next lap", "Próxima volta") : L("Final score", "Placar final"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat, rng, now }) {
    switch (action.type) {
      case "slips":
        s.slips[seat] = action.value;
        if (!missing(s.slips, everyone(s)).length) {
          s.words = Object.values(s.slips).flat();
          s.slips = {};
          go(s, "teams");
        }
        return;
      case "mix":
        makeTeams(s, rng);
        return go(s, "teams");
      case "ready":
        return startLap(s, 0, rng);
      case "lap":
        return go(s, "up");
      case "start":
        Object.assign(s, { got: [], skips: 0, endsAt: now + s.seconds * 1000 });
        return go(s, "live");
      case "got":
        s.got.push(s.bowl.shift());
        s.points[s.team] += 1;
        if (!s.bowl.length) go(s, "summary");
        return;
      case "skip":
        s.skips += 1;
        s.bowl.push(s.bowl.shift());
        return;
      case "timeup":
        return go(s, "summary");
      case "next":
        s.turns[s.team] += 1;
        s.team = (s.team + 1) % s.teamCount;
        if (s.bowl.length) return go(s, "up");
        if (s.lap < 2) return startLap(s, s.lap + 1, rng);
        s.over = true;
        s.step += 1;
    }
  },
};
