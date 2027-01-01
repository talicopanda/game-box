import { L, addScore, draw, go, missing, range, scoreBlock, shuffle } from "../kit.js";

const BOTH = [0, 1];
const other = (seat) => 1 - seat;

// Six spies, nine topics, three topics each. Every topic belongs to exactly two spies, and no
// two spies share more than one. So one topic leaves two suspects, and two topics settle it.
export function makeSpies(names, topics, rng) {
  const [who, what] = [shuffle(names, rng).slice(0, 6), shuffle(topics, rng).slice(0, 9)];
  const spies = who.map((name, i) => ({ name, topics: shuffle(range(3).map((j) => what[i < 3 ? i * 3 + j : j * 3 + (i - 3)]), rng) }));
  return shuffle(spies, rng);
}

function newRound(s, rng) {
  s.round += 1;
  s.item = draw(s);
  s.spies = makeSpies(s.names, s.topics, rng);
  s.secret = shuffle(range(6), rng).slice(0, 2);
  s.cover = shuffle(s.covers, rng).slice(0, 2);
  Object.assign(s, { seen: {}, stopper: null, claim: null, guess: null, winner: null, gains: {} });
  go(s, "brief");
}

const mine = (s, seat) => s.spies[s.secret[seat]];
const list = (spy) => L("{n}: {a}, {b}, {c}", "{n}: {a}, {b}, {c}", "{n}: {a}, {b}, {c}", { n: spy.name, a: spy.topics[0], b: spy.topics[1], c: spy.topics[2] });
const card = (s, seat) => [
  { t: "secret", label: L("You're really", "Na verdade, você é", "En realidad eres"), text: mine(s, seat).name, sub: L("Get {who} to talk about: **{a}**, **{b}** and **{c}**.", "Faça {who} falar sobre: **{a}**, **{b}** e **{c}**.", "Haz que {who} hable de: **{a}**, **{b}** y **{c}**.", { who: s.players[other(seat)].name, a: mine(s, seat).topics[0], b: mine(s, seat).topics[1], c: mine(s, seat).topics[2] }) },
];

function finish(s, winner) {
  s.winner = winner;
  if (winner != null) addScore(s, winner, 2);
  go(s, "result");
}

export default {
  id: "double",
  name: L("Double Life", "Vida Dupla", "Doble vida"),
  tagline: L("Two spies at dinner. Get the other one to talk about your three topics before they work out who you are.", "Dois espiões num jantar. Faça o outro falar dos seus três assuntos antes que descubram quem você é.", "Dos espías en una cena. Haz que la otra persona hable de tus tres temas antes de que te descubra."),
  min: 2,
  max: 2,
  best: [2, 2],
  minutes: 10,
  passes: true,
  vibes: ["couples", "bluff", "talk"],
  crowd: [],
  content: "double.json",
  how: [
    L("You each get a cover to play and a secret identity with three topics.", "Cada um recebe um disfarce para interpretar e uma identidade secreta com três assuntos.", "Cada quien recibe una fachada y una identidad secreta con tres temas."),
    L("Chat in character. Get the other person to say something about each of your topics.", "Conversem no personagem. Faça a outra pessoa falar alguma coisa de cada assunto seu.", "Conversen en personaje. Haz que la otra persona diga algo de cada uno de tus temas."),
    L("When you're done, or if you work out who they are first, stop the dinner. Whoever makes a mistake loses.", "Quando conseguir, ou se descobrir antes quem é a outra pessoa, pare o jantar. Quem errar perde.", "Cuando lo logres, o si descubres antes quién es, detén la cena. Quien se equivoque pierde."),
  ],
  options: [{ id: "minutes", label: L("Dinner lasts", "Duração do jantar", "Duración de la cena"), default: 8, values: [5, 8, 12].map((n) => ({ value: n, label: L(`${n} min`, `${n} min`, `${n} min`) })) }],

  setup({ players, options, content, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0), minutes: options.minutes, names: content.spies, topics: content.topics, covers: content.covers };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "deal" ? missing(s.seen, BOTH) : []),
  secret: (s, seat) => (s.phase === "dinner" ? card(s, seat) : null),
  aside: (s) => [{ t: "card", text: s.item.prompt }, { t: "text", text: L("Everyone is reading their identity.", "Cada um está lendo a sua identidade.", "Cada quien está leyendo su identidad.") }],

  view(s, seat) {
    const name = (one) => s.players[one].name;
    switch (s.phase) {
      case "brief":
        return {
          blocks: [
            { t: "eyebrow", text: L("Tonight", "Hoje à noite", "Esta noche") },
            { t: "card", text: s.item.prompt, big: true },
            { t: "text", text: L("You're pretending to be:", "Vocês fingem ser:", "Ustedes fingen ser:") },
            { t: "answers", items: BOTH.map((one) => ({ seat: one, text: s.cover[one] })) },
            { t: "buttons", items: [
              { label: L("Get your real identities", "Ver as identidades reais", "Ver las identidades reales"), do: { type: "deal" }, kind: "primary" },
              { label: L("Different covers", "Outros disfarces", "Otras fachadas"), do: { type: "swap" }, kind: "quiet" },
            ] },
          ],
        };
      case "deal":
        return { blocks: [...card(s, seat), { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary", peek: true }] }] };
      case "dinner":
        return {
          blocks: [
            { t: "timer", endsAt: s.endsAt, total: s.minutes * 60 },
            { t: "rules", open: true, title: L("The other spy is one of these", "O outro espião é um desses", "El otro espía es uno de estos"), items: s.spies.map(list) },
            { t: "buttons", items: [
              { label: L("Stop the dinner", "Parar o jantar", "Detener la cena"), do: { type: "stop" }, open: true, kind: "primary" },
              { label: L("Time's up, call it a draw", "Acabou o tempo, deu empate", "Se acabó el tiempo, empate"), do: { type: "draw" }, kind: "quiet" },
            ] },
          ],
        };
      case "who":
        return { blocks: [{ t: "title", big: true, text: L("Who stopped the dinner?", "Quem parou o jantar?", "¿Quién detuvo la cena?") }, { t: "pick", do: "who", instant: true, options: BOTH.map((one) => ({ value: one, seat: one })) }] };
      case "claim":
        return {
          blocks: [
            { t: "crown", seats: [s.stopper], plain: true },
            { t: "title", big: true, text: L("{who}, why?", "{who}, por quê?", "{who}, ¿por qué?", { who: name(s.stopper) }) },
            { t: "buttons", items: [
              { label: L("My mission is done", "Cumpri minha missão", "Cumplí mi misión"), do: { type: "claim", value: "done" }, by: s.stopper, kind: "primary" },
              { label: L("I know who you are", "Já sei quem você é", "Ya sé quién eres"), do: { type: "claim", value: "caught" }, by: s.stopper, kind: "good" },
              { label: L("Cancel and continue", "Cancelar e continuar", "Cancelar y continuar"), do: { type: "claim", value: "back" }, by: s.stopper, kind: "quiet" },
            ] },
          ],
        };
      case "judge":
        return {
          blocks: [
            { t: "eyebrow", text: L("{who} is really", "{who} é", "{who} es", { who: name(s.stopper) }) },
            { t: "title", big: true, text: mine(s, s.stopper).name },
            { t: "text", text: L("{who}, did you say something about all three?", "{who}, você falou alguma coisa sobre os três?", "{who}, ¿dijiste algo sobre los tres?", { who: name(other(s.stopper)) }) },
            { t: "chips", items: mine(s, s.stopper).topics },
            { t: "buttons", items: [
              { label: L("Yes, all three", "Sim, sobre os três", "Sí, sobre los tres"), do: { type: "judge", value: true }, by: other(s.stopper), kind: "good" },
              { label: L("No, not all of them", "Não, faltou algum", "No, faltó alguno"), do: { type: "judge", value: false }, by: other(s.stopper), kind: "bad" },
            ] },
          ],
        };
      case "accuse":
        return {
          blocks: [
            { t: "title", text: L("{a}, who is {b} really?", "{a}, quem é {b} de verdade?", "{a}, ¿quién es {b} en realidad?", { a: name(s.stopper), b: name(other(s.stopper)) }) },
            { t: "pick", do: "accuse", by: s.stopper, layout: "list", options: s.spies.map((spy, value) => ({ value, label: spy.name })), confirm: L("That's you", "É você", "Eres tú") },
          ],
        };
      case "result":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.winner == null ? "none" : "confetti" },
            { t: "eyebrow", text: s.winner == null ? L("End of the dinner", "Fim do jantar", "Fin de la cena")
              : s.claim === "done" ? s.winner === s.stopper ? L("Mission accomplished", "Missão cumprida", "Misión cumplida") : L("Mission incomplete", "Missão incompleta", "Misión incompleta")
                : s.winner === s.stopper ? L("Cover blown", "Disfarce descoberto", "Fachada descubierta") : L("Wrong spy", "Espião errado", "Espía equivocado") },
            { t: "title", big: true, text: s.winner == null ? L("Nobody found out a thing", "Ninguém descobriu nada", "Nadie descubrió nada") : L("{who} wins the night", "{who} venceu a noite", "{who} ganó la noche", { who: name(s.winner) }) },
            { t: "answers", items: BOTH.map((one) => ({ seat: one, text: list(mine(s, one)) })) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Another dinner", "Outro jantar", "Otra cena"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat, rng, now }) {
    switch (action.type) {
      case "swap":
        s.item = draw(s);
        s.cover = shuffle(s.covers, rng).slice(0, 2);
        return go(s, "brief");
      case "deal":
        return go(s, "deal");
      case "seen":
        s.seen[seat] = true;
        if (missing(s.seen, BOTH).length) return;
        s.endsAt = now + s.minutes * 60000;
        return go(s, "dinner");
      case "stop":
        s.stopper = seat;
        return go(s, seat == null ? "who" : "claim"); // a shared phone can't tell who tapped
      case "who":
        s.stopper = action.value;
        return go(s, "claim");
      case "claim":
        if (action.value === "back") return go(s, "dinner");
        s.claim = action.value;
        return go(s, action.value === "done" ? "judge" : "accuse");
      case "judge":
        return finish(s, action.value ? s.stopper : other(s.stopper));
      case "accuse":
        return finish(s, action.value === s.secret[other(s.stopper)] ? s.stopper : other(s.stopper));
      case "draw":
        return finish(s, null);
      case "next":
        return newRound(s, rng);
    }
  },
};
