import { L, draw, go, range, shuffle } from "../kit.js";
import { TEAMS } from "./fishbowl.js";

const FREE = 2;
const MINE = 3;
// How many words for whoever starts, for the other side, and for nobody. The mine is one more.
export const SIZES = { 20: [7, 6, 6], 24: [9, 8, 6] };
const KINDS = ["pink", "blue", "free", "mine"];
const CLOCK = L("The clock", "O relógio", "El reloj");

const solo = (s) => s.mode === "together";
const giver = (s, team) => s.teams[team][(s.round - 1) % s.teams[team].length];
const givers = (s) => (solo(s) ? [giver(s, 0)] : [giver(s, 0), giver(s, 1)]);
const side = (s, team) => (solo(s) && team === 1 ? CLOCK : TEAMS[team]);
export const left = (s, team) => s.key.filter((kind, at) => kind === team && !s.open.includes(at)).length;
const who = (s) => s.players[giver(s, s.team)].name;

function split(s, rng) {
  const mixed = shuffle(range(s.players.length), rng);
  return solo(s) ? [mixed, []] : [mixed.filter((_seat, i) => i % 2 === 0), mixed.filter((_seat, i) => i % 2)];
}

function newBoard(s, rng) {
  s.round += 1;
  s.team = solo(s) ? 0 : (s.round - 1) % 2;
  const [first, second, free] = SIZES[s.size];
  const counts = [[s.team, first], [1 - s.team, second], [FREE, free], [MINE, 1]];
  s.words = range(s.size).map(() => draw(s).word);
  s.key = shuffle(counts.flatMap(([kind, n]) => range(n).map(() => kind)), rng);
  Object.assign(s, { open: [], aim: null, last: null, taken: null, tries: 0, winner: null });
  go(s, "clue");
}

function end(s, winner) {
  s.winner = winner;
  s.points[winner] += 1;
  go(s, "result");
}

function turnOver(s, rng) {
  s.taken = null;
  if (solo(s)) {
    // Nobody plays the other side, so the clock opens one of its words after every turn.
    const rest = range(s.size).filter((at) => s.key[at] === 1 && !s.open.includes(at));
    s.taken = rest[Math.floor(rng() * rest.length)];
    s.open.push(s.taken);
    if (!left(s, 1)) return end(s, 1);
  }
  go(s, "over");
}

// Only clue-givers, and everybody once it's over, may see what the closed words are.
const field = (s, key, extra) => ({
  t: "field",
  items: s.words.map((text, at) => ({ value: at, text, open: s.open.includes(at), aim: s.aim === at, ...(key || s.open.includes(at) ? { kind: KINDS[s.key[at]] } : {}) })),
  ...extra,
});
const count = (s) => ({ t: "teams", items: s.teams.map((seats, i) => ({ name: side(s, i), seats, score: left(s, i), tint: i, win: s.team === i })) });
const wins = (s) => ({ t: "teams", items: s.teams.map((seats, i) => ({ name: side(s, i), seats, score: s.points[i], tint: i, win: s.winner === i })) });

export default {
  id: "field",
  name: L("Minefield", "Campo Minado", "Campo minado"),
  tagline: L("One-word clues point your team to its secret words on the board. Hit the mine and you lose on the spot.", "Com dicas de uma palavra, seu time acha as palavras dele no tabuleiro. Pisou na mina, perdeu na hora.", "Con pistas de una palabra, tu equipo busca sus palabras en el tablero. Si pisan la mina, pierden ahí mismo."),
  min: 2,
  max: 12,
  best: [4, 8],
  minutes: 20,
  vibes: ["team", "brain", "couples"],
  crowd: ["family", "new"],
  content: "field.json",
  how: [
    L("Only the clue-givers know which words belong to each team, and which one hides the mine.", "Só quem dá as dicas sabe quais palavras são de cada time e qual delas esconde a mina.", "Solo quienes dan las pistas saben qué palabras son de cada equipo y cuál esconde la mina."),
    L("Say one word and a number: “ocean, 3”. Your team opens up to that many, plus one.", "Diga uma palavra e um número: “oceano, 3”. Seu time abre até essa quantidade, mais uma.", "Di una palabra y un número: “océano, 3”. Tu equipo abre hasta esa cantidad, más una."),
    L("Open a wrong word and your turn ends. First to find all of theirs wins. With 2 or 3, race the clock.", "Abriu errado, acabou a vez. Vence quem achar todas as suas. Em 2 ou 3, joguem contra o relógio.", "Si abren una equivocada, termina el turno. Gana quien encuentre todas las suyas. Con 2 o 3, jueguen contra el reloj."),
  ],
  options: [
    {
      id: "mode", label: L("Play", "Jogar", "Jugar"), default: (n) => (n < 4 ? "together" : "teams"),
      values: (n) => [
        ...(n < 4 ? [] : [{ value: "teams", label: L("Two teams", "Dois times", "Dos equipos"), note: L("One clue-giver on each side.", "Uma pessoa dá as dicas em cada time.", "Una persona da las pistas en cada equipo.") }]),
        { value: "together", label: L("All together", "Todos juntos", "Todos juntos"), note: L("After every turn, the clock takes a word.", "Depois de cada vez, o relógio leva uma palavra.", "Después de cada turno, el reloj se lleva una palabra.") },
      ],
    },
    { id: "size", label: L("Words", "Palavras", "Palabras"), default: 20, values: [20, 24].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
  ],

  setup({ players, options, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, mode: options.mode, size: options.size, points: [0, 0] };
    s.teams = split(s, rng);
    if (solo(s)) newBoard(s, rng);
    else s.phase = "teams";
    return s;
  },

  pending: (s) => (s.phase === "clue" ? [giver(s, s.team)] : []),
  secret: (s, seat) => (["guess", "over"].includes(s.phase) && givers(s).includes(seat) ? [field(s, true)] : null),
  aside: (s, seat) => [
    { t: "title", text: L("{who} is thinking of a clue", "{who} está pensando na dica", "{who} está pensando en la pista", { who: who(s) }) },
    field(s, givers(s).includes(seat)),
    count(s),
  ],

  finale(s) {
    const [a, b] = s.points;
    return [
      { t: "fx", kind: "confetti" },
      { t: "title", big: true, text: solo(s) ? L("Boards cleared: {n}", "Tabuleiros vencidos: {n}", "Tableros ganados: {n}", { n: a }) : a === b ? L("It's a tie!", "Empate!", "¡Empate!") : L("{t} wins!", "{t} venceu!", "¡Ganó el {t}!", { t: TEAMS[a > b ? 0 : 1] }) },
      { ...wins(s), items: wins(s).items.map((team, i) => ({ ...team, win: a !== b && i === (a > b ? 0 : 1) })) },
    ];
  },

  view(s, seat) {
    switch (s.phase) {
      case "teams":
        return {
          blocks: [
            { t: "title", text: L("Sit with your team", "Sente com o seu time", "Siéntate con tu equipo") },
            { t: "teams", items: s.teams.map((seats, i) => ({ name: TEAMS[i], seats, tint: i })) },
            { t: "note", text: L("The first clues come from **{a}** and **{b}**.", "Quem começa dando as dicas: **{a}** e **{b}**.", "Las primeras pistas las dan **{a}** y **{b}**.", { a: s.players[s.teams[0][0]].name, b: s.players[s.teams[1][0]].name }) },
            { t: "buttons", items: [{ label: L("Let's go", "Vamos lá", "Vamos"), do: { type: "begin" }, kind: "primary" }, { label: L("Shuffle teams", "Sortear de novo", "Mezclar equipos"), do: { type: "mix" }, kind: "quiet" }] },
          ],
        };
      case "clue":
        return {
          blocks: [
            { t: "eyebrow", text: solo(s) ? L("Only you can see this", "Só você pode ver isso", "Solo tú puedes ver esto") : L("{t} · only you can see this", "{t} · só você pode ver isso", "{t} · solo tú puedes ver esto", { t: TEAMS[s.team] }) },
            field(s, true),
            { t: "text", text: L("Say one word and a number out loud. Then tap the number.", "Diga em voz alta uma palavra e um número. Depois toque no número.", "Di en voz alta una palabra y un número. Luego toca el número.") },
            { t: "tiles", size: "s", do: "clue", values: range(left(s, s.team)).map((i) => i + 1), items: range(left(s, s.team)).map((i) => ({ value: i + 1, big: String(i + 1) })) },
          ],
        };
      case "guess": {
        const gives = givers(s).includes(seat);
        // On a shared phone (seat null) whoever holds it taps for the team.
        const plays = seat == null || (!gives && s.teams[s.team].includes(seat));
        const by = seat == null ? {} : { by: seat };
        const values = range(s.size).filter((at) => !s.open.includes(at));
        const hint = gives ? L("Poker face. Not a word.", "Cara de paisagem. Nem um pio.", "Cara de póker. Ni una palabra.")
          : !plays ? L("{t} is choosing.", "{t} está escolhendo.", "{t} está eligiendo.", { t: TEAMS[s.team] })
            : s.last == null ? L("Tap a word to point at it.", "Toque numa palavra pra apontar.", "Toca una palabra para señalarla.") : L("That's one of yours!", "Essa era de vocês!", "¡Esa era de ustedes!");
        const buttons = !plays ? [] : [
          ...(s.aim != null ? [{ label: L("Open “{w}”", "Abrir “{w}”", "Abrir “{w}”", { w: s.words[s.aim] }), do: { type: "open", value: s.aim }, ...by, kind: "primary" }] : []),
          ...(s.last != null ? [{ label: L("Stop here", "Parar por aqui", "Parar aquí"), do: { type: "stop", value: s.last }, ...by, kind: s.aim == null ? "plain" : "quiet" }] : []),
        ];
        return {
          steady: true,
          blocks: [
            { t: "title", text: L("{who}'s clue: up to {n}", "Dica de {who}: até {n}", "Pista de {who}: hasta {n}", { who: who(s), n: s.tries }) },
            field(s, gives, plays ? { do: "aim", ...by, values } : {}),
            { t: "note", text: hint },
            count(s),
            ...(buttons.length ? [{ t: "buttons", items: buttons }] : []),
          ],
        };
      }
      case "over": {
        const kind = s.stopped ? null : s.key[s.last];
        const word = s.words[s.last];
        return {
          blocks: [
            { t: "fx", kind: "none" },
            { t: "title", big: true, text: kind == null || kind === s.team ? L("Turn over", "Acabou a vez", "Se acabó el turno") : kind === FREE ? L("“{w}” is nobody's", "“{w}” não é de ninguém", "“{w}” no es de nadie", { w: word }) : solo(s) ? L("Oops. “{w}” was the clock's", "Ops. “{w}” era do relógio", "Uy. “{w}” era del reloj", { w: word }) : L("Oops. “{w}” belongs to {t}", "Ops. “{w}” é do {t}", "Uy. “{w}” es del {t}", { w: word, t: TEAMS[1 - s.team] }) },
            ...(s.taken != null ? [{ t: "note", text: L("The clock takes “{w}”.", "O relógio leva “{w}”.", "El reloj se lleva “{w}”.", { w: s.words[s.taken] }) }] : []),
            field(s, givers(s).includes(seat)),
            count(s),
            { t: "buttons", items: [{ label: L("Next clue: {who}", "Próxima dica: {who}", "Siguiente pista: {who}", { who: s.players[giver(s, solo(s) ? 0 : 1 - s.team)].name }), do: { type: "next" }, open: true, kind: "primary" }] },
          ],
        };
      }
      case "result": {
        const boom = s.key[s.last] === MINE;
        const lost = solo(s) && s.winner === 1;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: boom || lost ? "boom" : "confetti" },
            { t: "eyebrow", text: boom ? L("💣 “{w}” was the mine", "💣 “{w}” era a mina", "💣 “{w}” era la mina", { w: s.words[s.last] }) : lost ? L("The clock got there first", "O relógio chegou primeiro", "El reloj llegó primero") : L("Every word found", "Todas as palavras encontradas", "Todas las palabras encontradas") },
            { t: "title", big: true, text: solo(s) ? (lost ? L("So close", "Foi por pouco", "Estuvo cerca") : L("You read minds", "Vocês leem mentes", "Ustedes leen la mente")) : L("{t} wins!", "{t} venceu!", "¡Ganó el {t}!", { t: TEAMS[s.winner] }) },
            field(s, true),
            wins(s),
            { t: "buttons", items: [{ label: L("New board", "Novo tabuleiro", "Nuevo tablero"), do: { type: "again" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { rng }) {
    const { type, value } = action;
    switch (type) {
      case "mix":
        s.teams = split(s, rng);
        return go(s, "teams");
      case "begin":
      case "again":
        return newBoard(s, rng);
      case "clue":
        Object.assign(s, { tries: value + 1, aim: null, last: null, stopped: false });
        return go(s, "guess");
      // No go() while guessing: teammates point at words together, and every tap names its word.
      case "aim":
        s.aim = s.aim === value ? null : value;
        return;
      case "open": {
        const kind = s.key[value];
        s.open.push(value);
        Object.assign(s, { last: value, aim: null });
        if (kind === MINE) return end(s, 1 - s.team);
        if (kind !== FREE && !left(s, kind)) return end(s, kind);
        s.tries -= 1;
        if (kind !== s.team || !s.tries) turnOver(s, rng);
        return;
      }
      case "stop":
        s.stopped = true;
        s.aim = null;
        return turnOver(s, rng);
      case "next":
        if (!solo(s)) s.team = 1 - s.team;
        return go(s, "clue");
    }
  },
};
