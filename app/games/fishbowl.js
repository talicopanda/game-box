import { L, go, missing, range, shuffle } from "../kit.js";

const everyone = (s) => range(s.players.length);
export const TEAMS = [L("Team Pink", "Time Rosa", "Equipo Rosa"), L("Team Blue", "Time Azul", "Equipo Azul"), L("Team Lime", "Time Limão", "Equipo Lima")];

export const LAPS = [
  { name: L("Describe it", "Descreva", "Describe"), rule: L("Say anything except the words on the slip.", "Diga qualquer coisa, menos as palavras do papel.", "Di lo que quieras, menos las palabras del papelito.") },
  { name: L("One word", "Uma palavra só", "Una sola palabra"), rule: L("Same slips. You get exactly one word.", "Os mesmos papéis. Agora você só pode falar uma palavra.", "Los mismos papelitos. Ahora solo puedes decir una palabra.") },
  { name: L("Charades", "Mímica", "Mímica"), rule: L("Same slips again, without making a sound.", "Os mesmos papéis de novo, sem fazer nenhum som.", "Los mismos papelitos otra vez, sin hacer ningún sonido.") },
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
  name: L("Fishbowl", "Papelzinho", "Papelitos"),
  tagline: L("Two teams, the same words, three rounds against the clock: describe it, say one word, act it out.", "Dois times, as mesmas palavras, três rodadas no relógio: descreva, use uma palavra só, faça mímica.", "Dos equipos, las mismas palabras, tres rondas contra el reloj: describe, di una sola palabra, haz mímica."),
  min: 4,
  max: 16,
  best: [6, 16],
  minutes: 25,
  passes: true,
  vibes: ["loud", "team"],
  crowd: ["family", "new"],
  content: "fishbowl.json",
  how: [
    L("Everyone drops a few words, names or inside jokes into the bowl.", "Cada um coloca palavras, nomes ou piadas internas no pote.", "Cada quien echa palabras, nombres o chistes internos al tazón."),
    L("Round one: describe them. Round two: one word only. Round three: charades. The slips stay the same.", "Primeira rodada: descrever. Segunda: uma palavra só. Terceira: mímica. Os papéis não mudam.", "Primera ronda: describir. Segunda: una sola palabra. Tercera: mímica. Los papelitos no cambian."),
    L("Your team guesses as many as it can before time runs out.", "Seu time adivinha o máximo possível antes que o tempo acabe.", "Tu equipo adivina todos los que pueda antes de que se acabe el tiempo."),
  ],
  options: [
    {
      id: "source", label: L("Words", "Palavras", "Palabras"), default: "ours",
      values: [
        { value: "ours", label: L("We write them", "Nós escrevemos", "Las escribimos"), note: L("More personal. You can use inside jokes.", "Mais pessoal. Vocês podem usar piadas internas.", "Más personal. Pueden usar chistes internos.") },
        { value: "box", label: L("From the box", "Da caixa", "De la caja"), note: L("Faster. Start right away.", "Mais rápido. Comecem na hora.", "Más rápido. Empiezan enseguida.") },
      ],
    },
    { id: "each", label: L("Slips per person", "Papéis por pessoa", "Papelitos por persona"), default: (n) => (n >= 8 ? 3 : 4), values: [2, 3, 4, 5].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
    { id: "seconds", label: L("Turn length", "Tempo por vez", "Tiempo por turno"), default: 45, values: [30, 45, 60].map((n) => ({ value: n, label: L(`${n}s`, `${n}s`, `${n}s`) })) },
    { id: "teams", label: L("Teams", "Times", "Equipos"), default: 2, values: (n) => (n >= 6 ? [2, 3] : [2]).map((t) => ({ value: t, label: L(`${t}`, `${t}`, `${t}`) })) },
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
      { t: "title", big: true, text: s.phase === "live" ? L("It's {who}'s turn. Shout your guesses!", "É a vez de {who}. Gritem os palpites!", "Es el turno de {who}. ¡Griten sus respuestas!", { who }) : L("{who} is up next", "A próxima vez é de {who}", "Sigue {who}", { who }) },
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
      { t: "eyebrow", text: L("The bowl is empty", "O pote está vazio", "El tazón está vacío") },
      { t: "title", big: true, text: winners > 1 ? L("It's a tie!", "Empate!", "¡Empate!") : L("{t} wins!", "{t} venceu!", "¡Ganó el {t}!", { t: TEAMS[s.points.indexOf(best)] }) },
      teamsBlock({ ...s, over: true }),
    ];
  },

  view(s, seat) {
    switch (s.phase) {
      case "write":
        return {
          blocks: [
            { t: "eyebrow", text: L("Into the bowl", "Para o pote", "Para el tazón") },
            { t: "title", text: L("Write {n} things to guess", "Escreva {n} coisas para adivinhar", "Escribe {n} cosas para adivinar", { n: s.each }) },
            { t: "text", text: L("People, places, movies, inside jokes. Anything that can be acted out.", "Pessoas, lugares, filmes, piadas internas. Tudo o que puder ser feito em mímica.", "Personas, lugares, películas, chistes internos. Todo lo que se pueda hacer con mímica.") },
            { t: "input", do: "slips", lines: s.each, max: 40, placeholder: range(s.each).map((i) => L(`Slip ${i + 1}`, `Papel ${i + 1}`, `Papelito ${i + 1}`)), hints: s.hints[seat], confirm: L("Add them", "Colocar no pote", "Poner en el tazón") },
          ],
        };
      case "teams":
        return {
          blocks: [
            { t: "title", text: L("Sit so the teams are mixed up", "Sentem com os times misturados", "Siéntense con los equipos mezclados") }, teamsBlock(s),
            { t: "buttons", items: [{ label: L("Start", "Começar", "Empezar"), do: { type: "ready" }, kind: "primary" }, { label: L("Shuffle teams", "Sortear de novo", "Volver a sortear"), do: { type: "mix" }, kind: "quiet" }] },
          ],
        };
      case "lap":
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: L("Round {n} of 3", "Rodada {n} de 3", "Ronda {n} de 3", { n: s.lap + 1 }) },
            { t: "title", big: true, text: LAPS[s.lap].name },
            { t: "text", text: LAPS[s.lap].rule },
            ...(s.lap ? [teamsBlock(s)] : []),
            { t: "buttons", items: [{ label: L("Start this round", "Começar a rodada", "Empezar la ronda"), do: { type: "lap" }, kind: "primary" }] },
          ],
        };
      case "up":
        return {
          blocks: [
            { t: "eyebrow", text: L("Round {n}: {name}", "Rodada {n}: {name}", "Ronda {n}: {name}", { n: s.lap + 1, name: LAPS[s.lap].name }) },
            { t: "title", big: true, text: L("Ready, {who}?", "Tudo pronto, {who}?", "¿Todo listo, {who}?", { who: s.players[seat].name }) },
            { t: "text", text: LAPS[s.lap].rule },
            { t: "note", text: L("Slips left in the bowl: {n}", "Papéis no pote: {n}", "Papelitos en el tazón: {n}", { n: s.bowl.length }) },
            { t: "buttons", items: [{ label: L("Start the clock", "Começar", "Iniciar el tiempo"), do: { type: "start" }, kind: "primary" }] },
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
              { label: L("Skip", "Pular", "Pasar"), do: { type: "skip" }, kind: "plain" },
              { label: L("Got it! ({n})", "Acertou! ({n})", "¡Acertó! ({n})", { n: s.got.length }), do: { type: "got" }, kind: "good" },
            ] },
          ],
        };
      case "summary":
        return {
          quick: true,
          blocks: [
            { t: "eyebrow", text: s.bowl.length ? L("Time's up!", "Tempo esgotado!", "¡Se acabó el tiempo!") : L("Bowl empty!", "Pote vazio!", "¡Tazón vacío!") },
            { t: "title", big: true, text: s.got.length === 1 ? L("1 slip", "1 papel", "1 papelito") : L("{n} slips", "{n} papéis", "{n} papelitos", { n: s.got.length }) },
            ...(s.got.length ? [{ t: "chips", items: s.got.map((i) => s.words[i]) }] : [{ t: "text", text: L("No points this turn.", "Nenhum ponto nesta vez.", "Ningún punto en este turno.") }]),
            teamsBlock(s),
            { t: "buttons", items: [{ label: s.bowl.length ? L("Next team", "Próximo time", "Siguiente equipo") : s.lap < 2 ? L("Next round", "Próxima rodada", "Siguiente ronda") : L("Final score", "Placar final", "Marcador final"), do: { type: "next" }, kind: "primary" }] },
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
