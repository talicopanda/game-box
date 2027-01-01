import { L, addScore, aloudOption, draw, go, range, scoreBlock, seatOptions, shuffle } from "../kit.js";
import { plain } from "./fibs.js";
import { normal } from "./meld.js";

const everyone = (s) => range(s.players.length);
const LETTERS = "ABCDEFGLMNOPRSTV"; // letters that start plenty of words in all three languages
const GRACE = 10_000; // after somebody says stop
const EARLY = 1500; // how early a phone's clock may say time's up

function newRound(s, rng, now) {
  s.round += 1;
  s.gains = {};
  start(s, rng, now);
}

function start(s, rng, now) {
  if (!s.letters.length) s.letters = shuffle([...LETTERS].filter((one) => one !== s.letter), rng);
  s.letter = s.letters.pop();
  s.topics = range(s.aloud ? 1 : s.size).map(() => draw(s));
  Object.assign(s, { sheets: {}, struck: [], stopper: null, at: 0, last: null });
  s.endsAt = now + s.limit * 1000;
  go(s, s.aloud ? "shout" : "write");
}

const fits = (s, text) => plain(text).startsWith(s.letter.toLowerCase()) || normal(text).startsWith(s.letter.toLowerCase());
const said = (s, seat, at) => s.sheets[seat]?.[at] ?? "";
const complete = (s, seat) => s.topics.every((_topic, at) => said(s, seat, at));

function collect(s) {
  if (!Object.values(s.sheets).some((sheet) => sheet.some(Boolean))) return go(s, "paper");
  // Blanks and wrong letters start crossed out. The table can argue about the rest.
  s.struck = s.topics.map((_topic, at) => everyone(s).filter((seat) => !fits(s, said(s, seat, at))));
  go(s, "check");
}

export function pointsFor(s, seat, at) {
  if (s.struck[at].includes(seat)) return 0;
  const mine = plain(said(s, seat, at));
  return everyone(s).some((one) => one !== seat && !s.struck[at].includes(one) && plain(said(s, one, at)) === mine) ? 5 : 10;
}

const letter = (s) => ({ t: "tiles", size: "l", items: [{ value: s.letter, big: s.letter }] });
const topCard = (s) => ({ t: "card", text: s.topics[s.at].prompt, big: true });

export default {
  id: "stop",
  name: L("Stop!", "Stop", "¡Basta!"),
  tagline: L("One letter, a handful of odd categories. Fill them all in before someone yells stop. Unique answers score double.", "Uma letra e várias categorias curiosas. Preencha tudo antes que alguém grite stop. Resposta única vale o dobro.", "Una letra y varias categorías curiosas. Completa todo antes de que alguien grite basta. Lo único vale el doble."),
  min: 2,
  max: 10,
  best: [3, 8],
  minutes: 15,
  phones: "best",
  onePhone: L("On one phone, you shout your answers. With one each, everyone types a full sheet against the clock.", "Em um só celular, vocês gritam as respostas. Com um por pessoa, cada um preenche a sua folha contra o relógio.", "En un solo celular, gritan las respuestas. Con uno por persona, cada quien llena su hoja contra el reloj."),
  vibes: ["loud", "brain", "couples"],
  crowd: ["family", "new"],
  content: "stop.json",
  how: [
    L("A letter comes up. Write something that starts with it for every category.", "Sai uma letra. Escreva algo que comece com ela para cada categoria.", "Sale una letra. Escribe algo que empiece con ella para cada categoría."),
    L("When you finish, tap stop. Everyone else gets 10 more seconds.", "Quando terminar, toque em stop. Os outros têm só mais 10 segundos.", "Cuando termines, toca basta. Los demás tienen solo 10 segundos más."),
    L("Check the answers together. 10 points if it's yours alone, 5 if somebody else had it too.", "Confiram as respostas juntos. São 10 pontos se só você pensou nela, 5 se alguém repetiu.", "Revisen las respuestas juntos. Son 10 puntos si solo tú la pensaste, 5 si alguien la repitió."),
  ],
  aloud: (s, { rng, now }) => { if (s.phase !== "check" && s.phase !== "result") start(s, rng, now); },
  options: [
    { ...aloudOption(L("No typing: one category at a time, and the first to shout a valid answer scores. If you'd rather write but have only one phone, turn this off and use paper.", "Sem escrever: uma categoria por vez, e pontua quem gritar primeiro. Se preferirem escrever com um só celular, desliguem esta opção e usem papel.", "Sin escribir: una categoría a la vez, y suma quien grite primero. Si prefieren escribir con un solo celular, apaguen esta opción y usen papel.")), default: (_n, room) => !room },
    { id: "size", label: L("Categories at a time", "Categorias por vez", "Categorías a la vez"), default: 5, when: (o) => !o.aloud, values: [4, 5, 6].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
    { id: "limit", label: L("Time limit", "Tempo máximo", "Tiempo máximo"), default: 120, when: (o) => !o.aloud, values: [60, 120, 180].map((n) => ({ value: n, label: L(`${n / 60} min`, `${n / 60} min`, `${n / 60} min`) })) },
    { id: "rounds", label: L("Letters", "Letras", "Letras"), default: 4, when: (o) => !o.aloud, values: [2, 4, 6].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
    { id: "categories", type: "categories", label: L("Categories", "Categorias", "Categorías"), default: null },
  ],

  setup({ players, options, deck, rng, now }) {
    const s = { players, deck, pos: 0, round: 0, letters: [], letter: null, aloud: options.aloud, size: options.size, limit: options.limit, rounds: options.rounds, scores: players.map(() => 0) };
    newRound(s, rng, now);
    return s;
  },

  pending: () => [],

  view(s, seat) {
    switch (s.phase) {
      case "shout":
        return {
          blocks: [
            letter(s),
            topCard(s),
            { t: "pick", do: "first", instant: true, hint: L("Tap whoever gave a valid answer first.", "Toque em quem deu uma resposta válida primeiro.", "Toca a quien dio primero una respuesta válida."), options: seatOptions(s, everyone(s)) },
            { t: "buttons", items: [{ label: L("Nobody has one, skip it", "Ninguém respondeu, pular", "Nadie respondió, saltar"), do: { type: "skip" }, kind: "quiet" }] },
            ...(s.scores.some(Boolean) ? [scoreBlock(s)] : []),
          ],
        };
      case "write": {
        const status = s.stopper == null
          ? L("Everything has to start with it", "Tudo precisa começar com ela", "Todo tiene que empezar con ella")
          : L("{who} said stop! Finish now.", "{who} gritou stop! Termine agora.", "¡{who} gritó basta! Termina ahora.", { who: s.players[s.stopper].name });
        const clock = { t: "timer", endsAt: s.endsAt, total: s.stopper == null ? s.limit : GRACE / 1000, do: "timeup", open: true };
        // One phone on the table: it shows the letter, and everybody writes on paper.
        if (seat == null) return { steady: true, blocks: [letter(s), { t: "chips", items: s.topics.map((topic) => topic.prompt) }, clock, { t: "buttons", items: [{ label: L("Somebody said stop", "Alguém gritou stop", "Alguien gritó basta"), do: { type: "paper" }, kind: "primary" }] }] };
        return {
          steady: true,
          blocks: [
            { t: "title", big: true, text: L("Letter {x}", "Letra {x}", "Letra {x}", { x: s.letter }) },
            { t: "eyebrow", text: status },
            clock,
            { t: "form", do: "write", by: seat, fields: s.topics.map((topic) => topic.prompt), values: s.sheets[seat] ?? s.topics.map(() => ""), max: 40, hurry: s.stopper != null },
            ...(s.stopper == null && complete(s, seat) ? [{ t: "buttons", items: [{ label: L("STOP!", "STOP!", "¡BASTA!"), do: { type: "stop" }, by: seat, kind: "bad" }] }] : []),
          ],
        };
      }
      case "paper":
        return {
          blocks: [
            letter(s),
            { t: "title", big: true, text: L("Time's up", "Tempo esgotado", "Se acabó el tiempo") },
            { t: "text", text: L("Read your answers out. 10 points if nobody else has it, 5 if somebody does, 0 for a blank.", "Leiam as respostas. São 10 pontos se ninguém repetiu, 5 se alguém repetiu e 0 em branco.", "Lean sus respuestas. Son 10 puntos si nadie la repitió, 5 si alguien la repitió y 0 en blanco.") },
            { t: "chips", items: s.topics.map((topic) => topic.prompt) },
            { t: "buttons", items: [{ label: L("Next letter", "Próxima letra", "Siguiente letra"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      case "check": {
        const wrote = everyone(s).filter((one) => said(s, one, s.at));
        const blank = everyone(s).filter((one) => !said(s, one, s.at));
        return {
          steady: true,
          blocks: [
            { t: "eyebrow", text: L("Letter {x} · {a} of {b}", "Letra {x} · {a} de {b}", "Letra {x} · {a} de {b}", { x: s.letter, a: s.at + 1, b: s.topics.length }) },
            topCard(s),
            ...(wrote.length ? [{
              t: "pick", do: "strike", open: true, instant: true, hint: L("Tap an answer to cross it out or bring it back.", "Toque em uma resposta para riscar ou recuperar.", "Toca una respuesta para tacharla o recuperarla."),
              options: wrote.map((one) => { const out = s.struck[s.at].includes(one); return { value: `${one}:${out ? 0 : 1}`, seat: one, note: said(s, one, s.at), sub: out ? L("Doesn't count", "Não vale", "No cuenta") : L("+{n}", "+{n}", "+{n}", { n: pointsFor(s, one, s.at) }), ...(out ? { kind: "struck" } : {}) }; }),
            }] : []),
            ...(blank.length ? [{ t: "note", text: L("Blank: {who}", "Em branco: {who}", "En blanco: {who}", { who: blank.map((one) => s.players[one].name).join(", ") }) }] : []),
            { t: "buttons", items: [{ label: s.at + 1 < s.topics.length ? L("Next category", "Próxima categoria", "Siguiente categoría") : L("Add it up", "Somar os pontos", "Sumar los puntos"), do: { type: "on", value: s.at }, kind: "primary" }] },
          ],
        };
      }
      case "result":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "win" },
            { t: "eyebrow", text: L("Letter {a} of {b}", "Letra {a} de {b}", "Letra {a} de {b}", { a: s.round, b: s.rounds }) },
            { t: "title", big: true, text: L("That was {x}", "Esta foi a letra {x}", "Esa fue la letra {x}", { x: s.letter }) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: s.round < s.rounds ? L("Next letter", "Próxima letra", "Siguiente letra") : L("Final score", "Placar final", "Marcador final"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat, rng, now }) {
    const { type, value } = action;
    switch (type) {
      case "first":
        s.gains = {};
        addScore(s, value, 1);
        return start(s, rng, now);
      case "skip":
        s.gains = {};
        return start(s, rng, now);
      // No go() while writing: it would wipe what people are typing.
      case "write":
        s.sheets[seat] = value;
        return;
      case "stop":
        s.stopper = seat;
        s.endsAt = Math.min(s.endsAt, now + GRACE);
        return;
      case "timeup":
        if (now >= s.endsAt - EARLY) collect(s);
        return;
      case "paper":
        return go(s, "paper");
      case "strike": {
        const [one, out] = value.split(":").map(Number);
        s.struck[s.at] = out ? [...s.struck[s.at], one] : s.struck[s.at].filter((other) => other !== one);
        return;
      }
      case "on":
        if (s.at + 1 < s.topics.length) { s.at += 1; return go(s, "check"); }
        everyone(s).forEach((one) => addScore(s, one, s.topics.reduce((sum, _topic, at) => sum + pointsFor(s, one, at), 0)));
        return go(s, "result");
      case "next":
        if (s.phase === "paper" || s.round < s.rounds) return newRound(s, rng, now);
        s.over = true;
        s.step += 1;
    }
  },
};
