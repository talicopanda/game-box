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
  tagline: L("Everyone passes cards at once. Get four of a kind, quietly touch your nose, and don't be the last to notice.", "Todo mundo passa cartas ao mesmo tempo. Fez quatro iguais? Dedo no nariz, bem quieto. O último a notar perde.", "Todos pasan cartas a la vez. ¿Cuatro iguales? Dedo en la nariz, sin decir nada. Pierde quien se dé cuenta al final."),
  min: 3,
  max: 10,
  best: [4, 8],
  minutes: 10,
  phones: true,
  vibes: ["loud"],
  crowd: ["family", "new"],
  how: [
    L("You have four cards. Everyone passes one to the next person at the same time, over and over.", "Você tem quatro cartas. Todo mundo passa uma pra próxima pessoa ao mesmo tempo, sem parar.", "Tienes cuatro cartas. Todos pasan una a la siguiente persona al mismo tiempo, una y otra vez."),
    L("Four of a kind? Tap the nose, then put a finger on your real one. Say nothing.", "Fez quatro iguais? Toque no nariz da tela e coloque o dedo no seu. Sem falar nada.", "¿Cuatro iguales? Toca la nariz en la pantalla y ponte el dedo en la tuya. No digas nada."),
    L("If you see a finger on a nose, copy it. The last one gets a letter. Spell PIGGY and you lose.", "Viu alguém com o dedo no nariz? Faça igual. O último ganha uma letra. Formou PORCO, perdeu.", "¿Viste a alguien con el dedo en la nariz? Haz lo mismo. El último recibe una letra. Con CERDO, pierdes."),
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
      { t: "title", big: true, text: pig < 0 ? L("No pigs tonight", "Hoje ninguém virou porco", "Hoy nadie fue el cerdo") : L("🐷 {who} is the pig", "🐷 Deu porco: {who}", "🐷 El cerdo es {who}", { who: s.players[pig].name }) },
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
          { t: "title", big: true, text: s.early ? L("False alarm, {who}", "Alarme falso, {who}", "Falsa alarma, {who}", { who }) : L("{who} was last", "{who} foi o último nariz", "{who} fue la última nariz", { who }) },
          { t: "text", text: s.early ? L("Nobody had four of a kind.", "Ninguém tinha quatro iguais.", "Nadie tenía cuatro iguales.") : L("{who} started it.", "Quem começou foi {who}.", "Empezó {who}.", { who: s.players[s.noses[0]].name }) },
          board(s),
          { t: "buttons", items: [{ label: pig ? L("Meet the pig", "Conhecer o porco", "Conocer al cerdo") : L("Deal again", "Dar as cartas de novo", "Repartir de nuevo"), do: { type: "next" }, open: true, kind: "primary" }] },
        ],
      };
    }
    if (seat == null) return { steady: true, blocks: [{ t: "title", text: L("Watch their noses.", "Olho nos narizes.", "Ojo con las narices.") }, board(s)] };
    // Nothing on this screen may hint that somebody has already touched their nose.
    if (s.noses.includes(seat)) return { steady: true, blocks: [{ t: "tiles", size: "l", items: [{ value: "nose", big: "👃" }] }, { t: "title", big: true, text: L("Finger on your nose. Not a word.", "Dedo no nariz. Bico fechado.", "Dedo en la nariz. Ni una palabra.") }, board(s)] };
    const picked = s.picks[seat];
    const next = s.players[(seat + 1) % s.players.length].name;
    return {
      steady: true,
      blocks: [
        { t: "eyebrow", text: L("Pass one to {who}", "Passe uma pra {who}", "Pasa una a {who}", { who: next }) },
        { t: "tiles", do: "pass", by: seat, values: [...s.hands[seat]], items: s.hands[seat].map((card) => tile(card, { on: picked === card })) },
        { t: "note", text: picked ? L("Waiting for the others. Keep your eyes up.", "Esperando o resto. Fique de olho em todo mundo.", "Esperando a los demás. No les quites la vista.") : L("Tap the one you don't want.", "Toque na que você não quer.", "Toca la que no quieras.") },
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
