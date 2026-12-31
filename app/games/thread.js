import { L, draw, go, missing, range, shuffle } from "../kit.js";

const LIVES = 3;
const everyone = (s) => range(s.players.length);
const hand = (s, seat) => s.cards.filter((card) => card.seat === seat).map((card) => card.n).sort((a, b) => a - b);

export const handSize = (n) => (n === 2 ? 3 : n === 3 ? 2 : 1);

function newTheme(s) {
  s.item = draw(s);
  go(s, "theme");
}

function deal(s, rng) {
  const size = handSize(s.players.length);
  const numbers = shuffle(range(100), rng).slice(0, size * s.players.length).map((i) => i + 1);
  s.cards = everyone(s).flatMap((seat) =>
    numbers.slice(seat * size, (seat + 1) * size).sort((a, b) => a - b).map((n, i) => ({ id: `${seat}-${i}`, seat, i, n })));
  s.order = shuffle(s.cards.map((card) => card.id), rng);
  s.seen = {};
  s.flipped = 0;
  s.slips = [];
  go(s, "deal");
}

const RANK = {
  2: [L("lower", "menor", "menor"), L("higher", "maior", "mayor")],
  3: [L("low", "baixa", "baja"), L("middle", "média", "media"), L("high", "alta", "alta")],
};
// The fewest cards you'd have to pull out for the rest to be in order. One card in the
// wrong place counts once, however many others it happens to sit in front of.
export function misplaced(numbers) {
  const tails = [];
  for (const n of numbers) {
    const at = tails.findIndex((tail) => tail > n);
    tails[at < 0 ? tails.length : at] = n;
  }
  return numbers.length - tails.length;
}
const cardNote = (s, card) => RANK[handSize(s.players.length)]?.[card.i];
const scale = (s) => ({ t: "scale", title: s.item.theme, low: s.item.low, high: s.item.high });

export default {
  id: "thread",
  name: L("Common Thread", "Fio da Meada", "El hilo"),
  tagline: L("Everyone gets a secret number. Hint at it using a theme, then line up from lowest to highest together.", "Cada um recebe um número secreto. Deem dicas dentro de um tema e se ordenem do menor pro maior.", "Cada quien recibe un número secreto. Den pistas sobre un tema y ordénense de menor a mayor."),
  min: 2,
  max: 12,
  best: [3, 8],
  minutes: 10,
  passes: true,
  vibes: ["team", "talk"],
  crowd: ["family", "new"],
  content: "thread.json",
  how: [
    L("Everyone gets a secret number from 1 to 100. The table gets a theme: “animals, from harmless to terrifying”.", "Cada um recebe um número secreto de 1 a 100. A mesa recebe um tema: “animais, de inofensivo a apavorante”.", "Cada quien recibe un número secreto del 1 al 100. La mesa, un tema: “animales, de inofensivo a aterrador”."),
    L("Say something from the theme that matches your number. A 90 might be a hippo.", "Fale algo do tema que combine com o seu número. Um 90 pode ser um hipopótamo.", "Di algo del tema que vaya con tu número. Un 90 podría ser un hipopótamo."),
    L("Talk it through and line everyone up from low to high. Every card out of order costs a life.", "Conversem e se ordenem do menor pro maior. Cada carta fora do lugar custa uma vida.", "Conversen y ordénense de menor a mayor. Cada carta fuera de lugar cuesta una vida."),
  ],
  options: [{ id: "categories", type: "categories", label: L("Themes", "Temas", "Temas"), default: null }],

  setup({ players, deck }) {
    const s = { players, deck, pos: 0, round: 1, lives: LIVES, cleared: 0 };
    newTheme(s);
    return s;
  },

  pending: (s) => (s.phase === "deal" ? missing(s.seen, everyone(s)) : []),

  secret: (s, seat) => (s.phase === "line" ? [{ t: "secret", label: L("Your number", "Seu número", "Tu número"), text: hand(s, seat).join("  ·  "), huge: true }] : null),

  finale: (s) => [
    { t: "eyebrow", text: s.lives > 0 ? L("Still holding on", "O fio aguentou", "El hilo aguantó") : L("The thread snapped", "O fio arrebentou", "El hilo se rompió") },
    { t: "title", big: true, text: s.cleared === 1 ? L("1 perfect line", "1 fila perfeita", "1 fila perfecta") : L("{n} perfect lines", "{n} filas perfeitas", "{n} filas perfectas", { n: s.cleared }) },
    { t: "text", text: L("Rounds played together: {n}.", "Rodadas jogadas: {n}.", "Rondas jugadas: {n}.", { n: s.round }) },
  ],

  view(s, seat) {
    const head = { t: "hearts", n: s.lives, of: LIVES, text: L("Round {n}", "Rodada {n}", "Ronda {n}", { n: s.round }) };
    switch (s.phase) {
      case "theme":
        return {
          blocks: [head, { t: "title", text: L("This round's scale", "A escala da vez", "La escala de esta ronda") }, scale(s), {
            t: "buttons",
            items: [
              { label: L("Deal the numbers", "Distribuir os números", "Repartir los números"), do: { type: "deal" }, kind: "primary" },
              { label: L("Different theme", "Outro tema", "Otro tema"), do: { type: "swap" }, kind: "quiet" },
            ],
          }],
        };
      case "deal": {
        const numbers = hand(s, seat);
        return {
          blocks: [
            scale(s),
            { t: "secret", label: numbers.length > 1 ? L("Your numbers", "Seus números", "Tus números") : L("Your number", "Seu número", "Tu número"), text: numbers.join("  ·  "), huge: true, sub: L("Think of something from the theme that fits. Never say the number.", "Pense em algo do tema que combine. Nunca fale o número.", "Piensa en algo del tema que encaje. Nunca digas el número.") },
            { t: "buttons", items: [{ label: L("I've got something", "Já sei o que dizer", "Ya sé qué decir"), do: { type: "seen" }, kind: "primary", peek: true }] },
          ],
        };
      }
      case "line":
        return {
          blocks: [
            scale(s),
            { t: "text", text: L("Say your answers out loud, debate, then drag everyone into order.", "Falem as respostas em voz alta, discutam e arrastem todo mundo pra ordem certa.", "Digan sus respuestas en voz alta, discutan y arrastren a cada quien a su lugar.") },
            { t: "order", do: "order", open: true, low: s.item.low, high: s.item.high, items: s.order.map((id) => { const card = s.cards.find((c) => c.id === id); return { id, seat: card.seat, note: cardNote(s, card) }; }) },
            { t: "buttons", items: [{ label: L("That's our order", "Essa é a nossa ordem", "Este es nuestro orden"), do: { type: "lock" }, kind: "primary" }] },
          ],
        };
      case "flip":
      case "result": {
        const done = s.phase === "result";
        const perfect = done && !s.slips.length;
        return {
          tone: done ? "color" : undefined,
          blocks: [
            head,
            ...(done
              ? [{ t: "fx", kind: perfect ? "confetti" : s.lives > 0 ? "none" : "boom" },
                 { t: "title", big: true, text: perfect ? L("Perfect line!", "Fila perfeita!", "¡Fila perfecta!") : s.lives > 0 ? L("So close", "Foi por pouco", "Por poquito") : L("The thread snapped", "O fio arrebentou", "El hilo se rompió") }]
              : [{ t: "title", text: L("Moment of truth", "Hora da verdade", "Hora de la verdad") }]),
            {
              t: "numbers",
              items: s.order.map((id, i) => {
                const card = s.cards.find((c) => c.id === id);
                return { seat: card.seat, note: cardNote(s, card), n: i < s.flipped ? card.n : null, bad: s.slips.includes(id) };
              }),
            },
            {
              t: "buttons",
              items: !done
                ? [{ label: L("Flip the next one", "Virar a próxima", "Voltear la siguiente"), do: { type: "flip" }, kind: "primary" }, { label: L("Flip them all", "Virar todas", "Voltear todas"), do: { type: "flipall" }, kind: "quiet" }]
                : s.lives > 0
                  ? [{ label: L("Next round", "Próxima rodada", "Siguiente ronda"), do: { type: "next" }, kind: "primary" }]
                  : [{ label: L("Start over", "Recomeçar", "Empezar de nuevo"), do: { type: "restart" }, kind: "primary" }],
            },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng }) {
    const flip = () => {
      const shown = s.order.slice(0, s.flipped + 1).map((id) => s.cards.find((c) => c.id === id).n);
      if (misplaced(shown) > s.slips.length) {
        s.slips.push(s.order[s.flipped]);
        s.lives = Math.max(0, s.lives - 1);
      }
      s.flipped += 1;
    };
    switch (action.type) {
      case "swap":
        return newTheme(s);
      case "deal":
        return deal(s, rng);
      case "seen":
        s.seen[seat] = true;
        if (!missing(s.seen, everyone(s)).length) go(s, "line");
        return;
      case "order":
        s.order = action.value;
        return;
      case "lock":
        flip();
        return go(s, "flip");
      case "flip":
      case "flipall":
        do flip(); while (action.type === "flipall" && s.flipped < s.order.length);
        if (s.flipped < s.order.length) return go(s, "flip");
        if (!s.slips.length) {
          s.cleared += 1;
          s.lives = Math.min(LIVES, s.lives + 1);
        }
        return go(s, "result");
      case "next":
        s.round += 1;
        return newTheme(s);
      case "restart":
        Object.assign(s, { round: 1, lives: LIVES, cleared: 0 });
        return newTheme(s);
    }
  },
};
