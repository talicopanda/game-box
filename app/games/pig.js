import { L, go, range, sample, shuffle } from "../kit.js";

const everyone = (s) => range(s.players.length);
const HAND = 4;
const WORD = L("PIGGY", "PORCO", "CERDO"); // five letters in every language
export const LETTERS = WORD.en.length;
const ANIMALS = [["🐔", "#ffd45c"], ["🐮", "#e9e4da"], ["🐴", "#d9a679"], ["🐑", "#cfe6f5"], ["🐰", "#f7c9d9"], ["🦆", "#a6dd7e"], ["🐐", "#d6cfb8"], ["🐶", "#ffb27a"], ["🐱", "#ffa3a3"], ["🦃", "#c7a6e8"]];
const kindOf = (card) => Number(card.split("-")[0]);
export const four = (hand) => hand.every((card) => kindOf(card) === kindOf(hand[0]));

function deal(s, rng) {
  do {
    const deck = shuffle(everyone(s).flatMap((kind) => range(HAND).map((i) => `${kind}-${i}`)), rng);
    s.hands = everyone(s).map(() => deck.splice(0, HAND));
  } while (s.hands.some(four)); // nobody is dealt a finished hand
  Object.assign(s, { picks: {}, noses: [], round: s.round + 1 });
  go(s, "pass");
}

function caught(s, seat, early) {
  s.loser = seat;
  s.early = early;
  s.letters[seat] += 1;
  go(s, "caught");
}

const tile = (card, extra) => { const [big, color] = ANIMALS[kindOf(card)]; return { value: card, big, color, ...extra }; };
const spelled = (n) => L(WORD.en.slice(0, n) || "–", WORD.pt.slice(0, n) || "–", WORD.es.slice(0, n) || "–");
const board = (s) => ({ t: "people", items: everyone(s).map((seat) => ({ seat, note: spelled(s.letters[seat]) })) });

export default {
  id: "pig",
  name: L("Pig", "Jogo do Porco", "El cerdo"),
  tagline: L("Everyone passes cards at once. Get four of a kind, quietly touch your nose, and don't be the last to notice.", "Todos passam cartas ao mesmo tempo. Com quatro iguais, coloque o dedo no nariz em silêncio. O último a notar perde.", "Todos pasan cartas a la vez. Con cuatro iguales, ponte el dedo en la nariz en silencio. Pierde el último en notarlo."),
  min: 3,
  max: 10,
  best: [4, 8],
  minutes: 10,
  phones: true,
  vibes: ["loud"],
  crowd: ["family", "new"],
  how: [
    L("You have four cards. Everyone passes one to the next person at the same time, over and over.", "Você tem quatro cartas. Todos passam uma para a próxima pessoa ao mesmo tempo, sem parar.", "Tienes cuatro cartas. Todos pasan una a la siguiente persona al mismo tiempo, una y otra vez."),
    L("If you get four of a kind, tap the nose on the screen and put a finger on your own. Say nothing.", "Se juntar quatro iguais, toque no nariz da tela e coloque o dedo no seu, em silêncio.", "Si juntas cuatro iguales, toca la nariz en la pantalla y ponte el dedo en la tuya, en silencio."),
    L("If you see a finger on a nose, copy it. The last one gets a letter. Spell PIGGY and you lose.", "Se vir alguém com o dedo no nariz, faça o mesmo. O último ganha uma letra. Quem formar PORCO perde.", "Si ves a alguien con el dedo en la nariz, haz lo mismo. El último recibe una letra. Quien forme CERDO pierde."),
  ],
  options: [],

  setup({ players, rng }) {
    const s = { players, round: 0, letters: players.map(() => 0) };
    deal(s, rng);
    return s;
  },

  pending: () => [],
  // An empty seat passes any card, and never loses a round to people who are really playing:
  // its nose is touched as soon as somebody else's is.
  idle(s, seat, rng) {
    if (s.phase !== "pass" || s.noses.includes(seat)) return null;
    if (s.noses.length) return { type: "nose", value: s.round };
    return s.picks[seat] ? null : { type: "pass", value: sample(s.hands[seat], rng) };
  },

  finale(s) {
    const pig = s.letters.findIndex((n) => n >= LETTERS);
    return [
      { t: "fx", kind: "confetti" },
      { t: "title", big: true, text: pig < 0 ? L("Nobody lost", "Ninguém virou o porco", "Nadie fue el cerdo") : L("🐷 {who} is the pig", "🐷 {who} virou o porco", "🐷 El cerdo es {who}", { who: s.players[pig].name }) },
      board(s),
    ];
  },

  view(s, seat) {
    if (s.phase === "caught") {
      const who = s.players[s.loser].name;
      const pig = s.letters[s.loser] >= LETTERS;
      return {
        tone: "color",
        blocks: [
          { t: "fx", kind: "boom" },
          { t: "crown", seats: [s.loser], plain: true },
          { t: "title", big: true, text: s.early ? L("False alarm, {who}", "Alarme falso, {who}", "Falsa alarma, {who}", { who }) : L("{who} was last", "{who} notou por último", "{who} lo notó al final", { who }) },
          { t: "text", text: s.early ? L("Nobody had four of a kind.", "Ninguém tinha quatro iguais.", "Nadie tenía cuatro iguales.") : L("{who} started it.", "Quem começou foi {who}.", "Empezó {who}.", { who: s.players[s.noses[0]].name }) },
          board(s),
          { t: "buttons", items: [{ label: pig ? L("See the result", "Ver o resultado", "Ver el resultado") : L("Deal again", "Dar as cartas de novo", "Repartir de nuevo"), do: { type: "next" }, open: true, kind: "primary" }] },
        ],
      };
    }
    if (seat == null) return { steady: true, blocks: [{ t: "title", text: L("Watch their noses.", "Observe os narizes.", "Observa las narices.") }, board(s)] };
    // Nothing on this screen may hint that somebody has already touched their nose.
    if (s.noses.includes(seat)) return { steady: true, blocks: [{ t: "tiles", size: "l", items: [{ value: "nose", big: "👃" }] }, { t: "title", big: true, text: L("Put a finger on your nose and say nothing.", "Coloque o dedo no nariz e não fale nada.", "Ponte el dedo en la nariz y no digas nada.") }, board(s)] };
    const picked = s.picks[seat];
    const next = s.players[(seat + 1) % s.players.length].name;
    return {
      steady: true,
      blocks: [
        { t: "eyebrow", text: L("Pass one to {who}", "Passe uma para {who}", "Pasa una a {who}", { who: next }) },
        { t: "tiles", do: "pass", by: seat, values: [...s.hands[seat]], items: s.hands[seat].map((card) => tile(card, { on: picked === card })) },
        { t: "note", text: picked ? L("Waiting for the others. Watch everyone.", "Esperando os outros. Observe todos.", "Esperando a los demás. Obsérvalos.") : L("Tap the one you don't want.", "Toque na que você não quer.", "Toca la que no quieras.") },
        board(s),
        { t: "buttons", items: [{ label: L("👃 Finger on my nose", "👃 Dedo no nariz", "👃 Dedo en la nariz"), do: { type: "nose", value: s.round }, by: seat, kind: "primary" }] },
      ],
    };
  },

  // No go() while passing: the screen stays put, and every tap names its card or its deal.
  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "pass": {
        s.picks[seat] = action.value;
        if (everyone(s).some((one) => !s.noses.includes(one) && !s.picks[one])) return;
        return pass(s);
      }
      case "nose":
        if (!s.noses.length && !four(s.hands[seat])) return caught(s, seat, true);
        s.noses.push(seat);
        if (s.noses.length === s.players.length - 1) return caught(s, everyone(s).find((one) => !s.noses.includes(one)), false);
        if (everyone(s).every((one) => s.noses.includes(one) || s.picks[one])) pass(s);
        return;
      case "next":
        if (s.letters.every((n) => n < LETTERS)) return deal(s, rng);
        s.over = true;
        s.step += 1;
    }
  },
};

// People with a finger on their nose keep passing by themselves, so the game doesn't freeze and give them away.
function pass(s) {
  const given = everyone(s).map((one) => s.picks[one] ?? s.hands[one][0]);
  s.hands = everyone(s).map((one) => [...s.hands[one].filter((card) => card !== given[one]), given[(one - 1 + s.players.length) % s.players.length]]);
  s.picks = {};
}
