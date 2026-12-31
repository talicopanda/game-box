import { L, go, missing, range } from "../kit.js";

const everyone = (s) => range(s.players.length);
const MOST = 7; // longer books than this drag

function newRound(s) {
  const n = s.players.length;
  s.round += 1;
  const size = s.style === "all" ? Math.min(n, MOST) : n;
  // A book is one phrase and everything it turned into. `order` is who holds it when.
  const owners = s.style === "all" ? everyone(s) : [(s.round - 1) % n];
  s.books = owners.map((owner) => ({ owner, order: range(size).map((k) => (owner + k) % n), entries: [] }));
  s.size = size;
  s.turn = 0;
  s.done = {};
  s.ideas = everyone(s).map((seat) => range(6).map((i) => s.deck[(s.pos + seat * 6 + i) % s.deck.length].word));
  s.pos = (s.pos + n * 6) % s.deck.length;
  go(s, "work");
}

const holders = (s) => s.books.map((book) => book.order[s.turn]);
const bookOf = (s, seat) => s.books[holders(s).indexOf(seat)];
const lastText = (book) => [...book.entries].reverse().find((entry) => entry.text)?.text;
const entryBlocks = (s, entry, main) => [
  ...(entry.text ? [main ? { t: "card", label: s.players[entry.seat].name, text: entry.text, big: true } : { t: "card", label: s.players[entry.seat].name, text: entry.text }] : [
    { t: "starter", seat: entry.seat, text: L("{who} drew this", "{who} desenhou isso", "{who} dibujó esto", { who: s.players[entry.seat].name }) },
    { t: "sketch", strokes: entry.strokes, small: !main, replay: main },
  ]),
];

export default {
  id: "telephone",
  name: L("Broken Telephone", "Telefone Sem Fio", "Teléfono descompuesto"),
  tagline: L("Write a phrase, the next person draws it, the next describes the drawing. See what's left at the end.", "Alguém escreve uma frase, o próximo desenha, o outro descreve o desenho. No fim, vejam o que sobrou.", "Alguien escribe una frase, el siguiente la dibuja, otro describe el dibujo. Al final, vean qué quedó."),
  min: 3,
  max: 12,
  best: [4, 8],
  minutes: 15,
  passes: true,
  vibes: ["loud"],
  crowd: ["family", "new"],
  content: "sketch.json",
  how: [
    L("Someone writes a phrase. The next person draws it, seeing only the phrase.", "Alguém escreve uma frase. A próxima pessoa desenha, vendo só a frase.", "Alguien escribe una frase. La siguiente persona la dibuja, viendo solo la frase."),
    L("The next one sees only the drawing and writes what it is. Then someone draws that, and so on.", "Outra pessoa vê só o desenho e escreve o que acha que é. Aí alguém desenha isso, e por aí vai.", "Otra persona ve solo el dibujo y escribe qué cree que es. Luego alguien dibuja eso, y así siguen."),
    L("At the end, go through it together and find out who ruined it.", "No fim, vejam tudo juntos e descubram quem estragou a frase.", "Al final, vean todo juntos y descubran quién arruinó la frase."),
  ],
  options: [{
    id: "style", label: L("How to play", "Como jogar", "Cómo jugar"), default: (n, room) => (room ? "all" : "one"),
    values: [
      { value: "one", label: L("One phrase", "Uma frase", "Una frase"), note: L("It goes around the table once. Best on one phone.", "Dá uma volta na mesa. Ideal com um celular só.", "Da una vuelta a la mesa. Ideal con un solo celular.") },
      { value: "all", label: L("Everyone at once", "Todo mundo junto", "Todos a la vez"), note: L("Everyone starts their own. Best with a phone each.", "Cada um começa a sua. Ideal com um celular por pessoa.", "Cada quien empieza la suya. Ideal con un celular por persona.") },
    ],
  }],

  setup({ players, options, deck }) {
    const s = { players, deck, pos: 0, round: 0, style: options.style };
    newRound(s);
    return s;
  },

  pending: (s) => (s.phase === "work" ? missing(s.done, holders(s)) : []),
  aside: (s) => [
    { t: "eyebrow", text: L("Step {a} of {b}", "Etapa {a} de {b}", "Paso {a} de {b}", { a: s.turn + 1, b: s.size }) },
    { t: "title", text: s.turn === 0 ? L("Somebody is writing something.", "Tem alguém escrevendo.", "Alguien está escribiendo algo.") : s.turn % 2 ? L("Art is happening.", "Arte em andamento.", "Arte en proceso.") : L("Somebody is squinting at a drawing.", "Alguém está tentando decifrar um desenho.", "Alguien intenta descifrar un dibujo.") },
  ],

  finale: (s) => [
    { t: "eyebrow", text: L("From start to finish", "Do começo ao fim", "De principio a fin") },
    { t: "path", items: s.books.filter((book) => book.entries.length === s.size).map((book) => L("{a} → {b}", "{a} → {b}", "{a} → {b}", { a: book.entries[0].text, b: lastText(book) })) },
    { t: "title", text: L("Nobody is to blame. Everybody is.", "A culpa não é de ninguém. É de todo mundo.", "La culpa no es de nadie. Es de todos.") },
  ],

  view(s, seat) {
    if (s.phase === "work") {
      const book = bookOf(s, seat);
      const previous = book.entries.at(-1);
      const eyebrow = { t: "eyebrow", text: L("Step {a} of {b}", "Etapa {a} de {b}", "Paso {a} de {b}", { a: s.turn + 1, b: s.size }) };
      if (!previous) {
        return {
          blocks: [
            eyebrow,
            { t: "title", text: L("Write something fun to draw", "Escreva algo divertido pra desenhar", "Escribe algo divertido para dibujar") },
            { t: "text", text: L("The stranger, the better. “A shark on a first date” beats “a shark”.", "Quanto mais estranho, melhor. “Um tubarão no primeiro encontro” ganha de “um tubarão”.", "Cuanto más raro, mejor. “Un tiburón en su primera cita” le gana a “un tiburón”.") },
            { t: "input", do: "write", max: 60, placeholder: L("A penguin late for work", "Um pinguim atrasado pro trabalho", "Un pingüino que llega tarde al trabajo"), hints: s.ideas[seat], confirm: L("Pass it on", "Passar adiante", "Pasarlo") },
          ],
        };
      }
      if (previous.text) {
        return { blocks: [eyebrow, { t: "card", label: L("Draw this. No letters or numbers.", "Desenhe isso. Sem letras nem números.", "Dibuja esto. Sin letras ni números."), text: previous.text }, { t: "draw", do: "sketch", confirm: L("Pass it on", "Passar adiante", "Pasarlo") }] };
      }
      return {
        blocks: [
          eyebrow,
          { t: "sketch", strokes: previous.strokes },
          { t: "input", do: "write", max: 60, placeholder: L("What on earth is this?", "O que é isso, gente?", "¿Qué se supone que es esto?"), confirm: L("Pass it on", "Passar adiante", "Pasarlo") },
        ],
      };
    }
    const book = s.books[s.open];
    const last = s.shown === s.size;
    if (s.phase === "end") {
      return {
        tone: "color",
        blocks: [
          { t: "fx", kind: "confetti" },
          { t: "eyebrow", text: L("What happened to {who}'s phrase", "O que aconteceu com a frase de {who}", "Qué pasó con la frase de {who}", { who: s.players[book.owner].name }) },
          { t: "card", label: L("It started as", "Começou assim", "Empezó así"), text: book.entries[0].text },
          { t: "card", label: L("It ended as", "Terminou assim", "Terminó así"), text: lastText(book), big: true },
          { t: "buttons", items: [{ label: s.open < s.books.length - 1 ? L("Next phrase", "Próxima frase", "Siguiente frase") : L("Play again", "Jogar de novo", "Jugar otra vez"), do: { type: "turn" }, kind: "primary" }] },
        ],
      };
    }
    return {
      blocks: [
        { t: "eyebrow", text: L("{who}'s phrase · {a} of {b}", "A frase de {who} · {a} de {b}", "La frase de {who} · {a} de {b}", { who: s.players[book.owner].name, a: s.shown, b: s.size }) },
        ...(s.shown > 1 ? entryBlocks(s, book.entries[s.shown - 2], false) : []),
        ...entryBlocks(s, book.entries[s.shown - 1], true),
        { t: "buttons", items: [{ label: last ? L("Compare", "Comparar", "Comparar") : book.entries[s.shown].text ? L("And that became…", "E isso virou…", "Y eso se convirtió en…") : L("Which was drawn like this…", "Que foi desenhado assim…", "Que alguien dibujó así…"), do: { type: "reveal" }, by: book.owner, kind: "primary" }] },
      ],
    };
  },

  act(s, action, { seat }) {
    switch (action.type) {
      case "write":
      case "sketch": {
        const entry = action.type === "write" ? { seat, text: action.value } : { seat, strokes: action.value };
        bookOf(s, seat).entries.push(entry);
        s.done[seat] = true;
        if (missing(s.done, holders(s)).length) return;
        s.done = {};
        s.turn += 1;
        if (s.turn < s.size) return go(s, "work");
        Object.assign(s, { open: 0, shown: 1 });
        return go(s, "show");
      }
      case "reveal":
        s.shown += 1;
        return go(s, s.shown <= s.size ? "show" : "end");
      case "turn":
        if (s.open === s.books.length - 1) return newRound(s);
        s.open += 1;
        s.shown = 1;
        return go(s, "show");
    }
  },
};
