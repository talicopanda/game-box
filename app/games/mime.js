import { L, addScore, go, levelName, names, range, scoreBlock, seatOptions, shuffle } from "../kit.js";
import { TEAMS } from "./fishbowl.js";

const everyone = (s) => range(s.players.length);

// "all" and "together" are one big team that takes turns acting.
function makeTeams(s, rng) {
  const mixed = shuffle(everyone(s), rng);
  const n = s.mode === "teams" ? s.teamCount : 1;
  s.teams = range(n).map((t) => mixed.filter((_seat, i) => i % n === t));
  // Every team gets the same number of turns, even when one is a person short.
  s.total = n * Math.max(...s.teams.map((team) => team.length)) * s.each;
}

const actor = (s) => s.teams[s.team][s.turns[s.team] % s.teams[s.team].length];
const actorName = (s) => s.players[actor(s)].name;

// The next unseen word of that difficulty, moved to where the app looks for cards already dealt.
export function drawLevel(s, level) {
  let at = s.deck.findIndex((item, i) => i >= s.pos && item.level === level);
  if (at < 0) { s.pos = 0; at = s.deck.findIndex((item) => item.level === level); }
  const [item] = s.deck.splice(at, 1);
  s.deck.splice(s.pos, 0, item);
  s.pos += 1;
  s.item = item;
  s.dealt += 1;
}

const board = (s, win) => (s.mode === "teams"
  ? { t: "teams", items: s.teams.map((seats, i) => ({ name: TEAMS[i], seats, score: s.phase === "teams" ? null : s.points[i], tint: i, win: win ? win.includes(i) : i === s.team && s.phase !== "teams" })) }
  : s.mode === "all" ? scoreBlock(s)
    : { t: "note", text: L("Points so far: {n}", "Pontos até agora: {n}", "Puntos hasta ahora: {n}", { n: s.points[0] }) });
const turnOf = (s) => ({ t: "eyebrow", text: L("Turn {a} of {b}", "Vez {a} de {b}", "Turno {a} de {b}", { a: s.turn + 1, b: s.total }) });

function finish(s) {
  s.over = true;
  s.step += 1;
}

export default {
  id: "mime",
  name: L("Charades", "Mímica", "Mímica"),
  tagline: L("Act out words without a sound while people shout guesses. Harder words are worth more. Mind the clock.", "Faça mímica sem dar um pio enquanto o pessoal chuta. Palavra difícil vale mais. E o tempo tá correndo.", "Actúa palabras sin hacer ruido mientras los demás adivinan. Las difíciles valen más. Y el tiempo corre."),
  min: 2,
  max: 16,
  best: [4, 12],
  minutes: 15,
  vibes: ["loud", "team", "couples"],
  crowd: ["family", "new"],
  content: "mime.json",
  how: [
    L("On your turn, choose how hard you want your words. Easy is 1 point, medium 2, hard 3.", "Na sua vez, escolha a dificuldade das palavras. Fácil vale 1 ponto, média 2, difícil 3.", "En tu turno, elige qué tan difíciles serán tus palabras. Fácil vale 1 punto, media 2, difícil 3."),
    L("Peek at the word, turn it face down and act. No sounds, no letters, no pointing at things.", "Espie a palavra, vire a carta e faça a mímica. Não vale som, letra nem apontar pras coisas.", "Mira la palabra, voltea la carta y actúa. No se vale hacer sonidos ni letras, ni señalar cosas."),
    L("Got it? Tap and go on to the next. As many as you can before the time runs out.", "Acertaram? Toque e parta pra próxima. Quantas der antes do tempo acabar.", "¿Acertaron? Toca y sigue con la próxima. Todas las que puedas antes de que se acabe el tiempo."),
  ],
  options: [
    {
      id: "mode", label: L("Play", "Jogar", "Jugar"), default: (n) => (n < 3 ? "together" : n < 4 ? "all" : "teams"),
      values: (n) => [
        ...(n >= 4 ? [{ value: "teams", label: L("In teams", "Em times", "En equipos"), note: L("Only your own team guesses.", "Só o seu time adivinha.", "Solo tu equipo adivina.") }] : []),
        ...(n >= 3 ? [{ value: "all", label: L("Everyone guesses", "Todos adivinham", "Todos adivinan"), note: L("Whoever gets it scores, and so does the actor.", "Pontua quem acertar, e quem fez a mímica também.", "Suma quien acierte, y también quien actuó.") }] : []),
        ...(n < 4 ? [{ value: "together", label: L("Together", "Juntos", "Juntos"), note: L("One shared score. Beat it next time.", "Um placar só, de todo mundo. Da próxima, superem.", "Un solo marcador para todos. La próxima, supérenlo.") }] : []),
      ],
    },
    { id: "teams", label: L("Teams", "Times", "Equipos"), default: 2, when: (o) => o.mode === "teams", values: (n) => (n >= 6 ? [2, 3] : [2]).map((t) => ({ value: t, label: L(`${t}`, `${t}`, `${t}`) })) },
    { id: "seconds", label: L("Time per turn", "Tempo por vez", "Tiempo por turno"), default: 60, values: [45, 60, 90].map((n) => ({ value: n, label: L(`${n}s`, `${n}s`, `${n}s`) })) },
    { id: "each", label: L("Turns each", "Vezes por pessoa", "Turnos por persona"), default: (n) => (n < 3 ? 3 : n < 8 ? 2 : 1), values: [1, 2, 3].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
    { id: "categories", type: "categories", label: L("Act out", "Mímica de", "Mímica de"), default: null },
  ],

  setup({ players, options, content, deck, rng }) {
    const kinds = Object.fromEntries(content.categories.map(({ id, name }) => [id, name]));
    const s = { players, kinds, deck, pos: 0, mode: options.mode, teamCount: options.teams, seconds: options.seconds, each: options.each, scores: players.map(() => 0), gains: {}, team: 0, turn: 0, dealt: 0, got: [] };
    makeTeams(s, rng);
    s.points = s.teams.map(() => 0);
    s.turns = s.teams.map(() => 0);
    go(s, s.mode === "teams" ? "teams" : "up");
    return s;
  },

  pending: (s) => (["up", "live"].includes(s.phase) ? [actor(s)] : []),

  // The word never goes further than the actor's own screen.
  aside: (s) => (s.phase === "live"
    ? [
      { t: "timer", endsAt: s.endsAt, total: s.seconds },
      { t: "eyebrow", text: s.mode === "teams" ? L("{who} is acting for {t}", "{who} faz a mímica pro {t}", "{who} actúa para el {t}", { who: actorName(s), t: TEAMS[s.team] }) : L("{who} is acting", "{who} tá fazendo a mímica", "{who} está actuando", { who: actorName(s) }) },
      { t: "title", big: true, text: s.kinds[s.item.category] },
      board(s),
    ]
    : [
      turnOf(s),
      { t: "crown", seats: [actor(s)], plain: true },
      { t: "title", big: true, text: L("{who} is up", "Agora é com {who}", "Le toca a {who}", { who: actorName(s) }) },
      board(s),
    ]),

  finale(s) {
    if (s.mode === "all") {
      const top = Math.max(...s.scores);
      return [
        { t: "fx", kind: "confetti" },
        { t: "title", big: true, text: top ? L("{who} wins!", "{who} venceu!", "¡Ganó {who}!", { who: names(s, everyone(s).filter((seat) => s.scores[seat] === top)) }) : L("Not a single one", "Nem unzinha", "Ni una sola") },
        { t: "podium", items: everyone(s).map((seat) => ({ seat, score: s.scores[seat] })).sort((a, b) => b.score - a.score) },
      ];
    }
    const top = Math.max(...s.points);
    const winners = range(s.points.length).filter((i) => s.points[i] === top);
    return [
      { t: "fx", kind: "confetti" },
      { t: "eyebrow", text: L("You can talk again", "Já pode falar", "Ya pueden hablar") },
      { t: "title", big: true, text: s.mode === "together" ? (top === 1 ? L("1 point, together", "1 ponto, juntos", "1 punto, juntos") : L("{n} points, together", "{n} pontos, juntos", "{n} puntos, juntos", { n: top })) : winners.length > 1 ? L("It's a tie!", "Empate!", "¡Empate!") : L("{t} wins!", "{t} venceu!", "¡Ganó el {t}!", { t: TEAMS[winners[0]] }) },
      ...(s.mode === "teams" ? [board(s, winners.length > 1 ? [] : winners)] : []),
    ];
  },

  view(s) {
    switch (s.phase) {
      case "teams":
        return {
          blocks: [
            { t: "title", text: L("Sit with your team", "Sente com o seu time", "Siéntate con tu equipo") },
            board(s),
            { t: "buttons", items: [{ label: L("Let's go", "Vamos lá", "Vamos"), do: { type: "begin" }, kind: "primary" }, { label: L("Shuffle teams", "Sortear de novo", "Mezclar equipos"), do: { type: "mix" }, kind: "quiet" }] },
          ],
        };
      case "up":
        return {
          blocks: [
            turnOf(s),
            { t: "title", big: true, text: L("How brave are you, {who}?", "Vai encarar o quê, {who}?", "¿A qué te animas, {who}?", { who: actorName(s) }) },
            { t: "text", text: L("Pick one and the clock starts. No sounds, no letters, no pointing.", "Escolheu, o tempo começa. Não vale som, letra nem apontar.", "Eliges y el tiempo empieza. Sin sonidos, sin letras y sin señalar.") },
            { t: "pick", do: "level", instant: true, layout: "list", options: [1, 2, 3].map((level) => ({ value: level, label: levelName({ level }), sub: level === 1 ? L("1 point per word", "1 ponto por palavra", "1 punto por palabra") : L("{n} points per word", "{n} pontos por palavra", "{n} puntos por palabra", { n: level }) })) },
          ],
        };
      case "live":
        return {
          sub: `${s.dealt}`, steady: true,
          blocks: [
            { t: "timer", endsAt: s.endsAt, total: s.seconds, do: "timeup" },
            { t: "eyebrow", text: s.kinds[s.item.category] },
            { t: "secret", label: s.kinds[s.item.category], text: s.item.word, sub: L("Tap to hide it, then act.", "Toque pra esconder e faça a mímica.", "Toca para taparla y actúa.") },
            ...(s.mode === "all"
              ? [
                { t: "pick", do: "by", instant: true, hint: L("Tap whoever got it.", "Toque em quem acertou.", "Toca a quien acertó."), options: seatOptions(s, everyone(s).filter((seat) => seat !== actor(s))) },
                { t: "buttons", items: [{ label: L("Skip this word", "Pular essa palavra", "Saltar esta palabra"), do: { type: "skip" }, kind: "quiet" }] },
              ]
              : [{ t: "buttons", row: true, items: [
                { label: L("Skip", "Pular", "Pasar"), do: { type: "skip" }, kind: "plain" },
                { label: L("Got it! ({n})", "Acertou! ({n})", "¡Acertó! ({n})", { n: s.got.length }), do: { type: "got" }, kind: "good" },
              ] }]),
          ],
        };
      case "summary": {
        const n = s.got.length;
        return {
          quick: true,
          blocks: [
            { t: "fx", kind: n ? "win" : "none" },
            { t: "eyebrow", text: L("Time!", "Tempo!", "¡Tiempo!") },
            { t: "title", big: true, text: n ? L("{who}: +{p}", "{who}: +{p}", "{who}: +{p}", { who: actorName(s), p: n * s.level }) : L("Tough crowd", "Plateia difícil", "Público difícil") },
            { t: "chips", items: s.got.length ? s.got : ["–"] },
            { t: "note", text: L("The last one was “{w}”.", "A última era “{w}”.", "La última era “{w}”.", { w: s.item.word }) },
            board(s),
            { t: "buttons", items: [{ label: s.turn + 1 < s.total ? L("Next up", "Próxima pessoa", "Siguiente persona") : L("Final score", "Placar final", "Marcador final"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { rng, now }) {
    const { type, value } = action;
    switch (type) {
      case "mix":
        makeTeams(s, rng);
        return go(s, "teams");
      case "begin":
        return go(s, "up");
      case "level":
        Object.assign(s, { level: value, got: [], gains: {}, endsAt: now + s.seconds * 1000 });
        drawLevel(s, value);
        return go(s, "live");
      case "got":
        s.points[s.team] += s.level;
        s.got.push(s.item.word);
        return drawLevel(s, s.level);
      case "by":
        addScore(s, value, s.level);
        addScore(s, actor(s), s.level);
        s.got.push(s.item.word);
        return drawLevel(s, s.level);
      case "skip":
        return drawLevel(s, s.level);
      case "timeup":
        return go(s, "summary");
      case "next":
        s.turn += 1;
        if (s.turn >= s.total) return finish(s);
        s.turns[s.team] += 1;
        s.team = (s.team + 1) % s.teams.length;
        s.gains = {};
        return go(s, "up");
    }
  },
};
