import { L, draw, go, names, range } from "../kit.js";

const everyone = (s) => range(s.players.length);
const next = (s, seat, dir) => (seat + dir + s.players.length) % s.players.length;

function wrap(s, rng) {
  s.uid += 1;
  const { emoji, name } = draw(s);
  return { key: s.uid, emoji, name, dir: rng() < 0.5 ? 1 : -1 };
}

// Someone gets a brand new gift. Everybody sees it before it's wrapped.
function arrive(s, seat, rng) {
  s.giver = seat;
  s.piles[seat].push(wrap(s, rng));
  s.calm = 0;
  go(s, "new");
}

// You always give away the gift you've had the longest.
function offer(s, seat) {
  s.giver = seat;
  s.to = next(s, seat, s.piles[seat][0].dir);
  go(s, "offer");
}

// What everyone can see. A wrapped gift goes out without its name, even to its owner.
const ring = (s, open) => ({
  t: "ring",
  items: everyone(s).map((seat) => ({
    seat, marks: s.marks[seat],
    gifts: s.piles[seat].map((gift, i) => ({ key: gift.key, dir: gift.dir, ...(open(seat, i) ? { emoji: gift.emoji, name: gift.name } : {}), out: s.phase === "offer" && seat === s.giver && i === 0 })),
  })),
  ...(s.phase === "offer" ? { from: s.giver, to: s.to } : {}),
});

export default {
  id: "regift",
  name: L("Regifted", "Amigo da Onça", "Regalo reciclado"),
  tagline: L("Wrapped gifts keep moving around the table. Say what you're giving away, even if you've forgotten.", "Presentes embrulhados circulam pela mesa. Diga o que você está dando, mesmo que já tenha esquecido.", "Los regalos envueltos circulan por la mesa. Di qué estás regalando, aunque ya no te acuerdes."),
  min: 3,
  max: 8,
  best: [4, 6],
  minutes: 10,
  vibes: ["bluff", "loud", "brain"],
  crowd: ["family", "new"],
  content: "regift.json",
  how: [
    L("Everyone has a wrapped gift you've all seen once. The arrow shows which way it goes next.", "Cada um tem um presente embrulhado que todos viram uma vez. A seta mostra para que lado ele vai.", "Cada quien tiene un regalo envuelto que todos vieron una vez. La flecha muestra hacia dónde va."),
    L("Give away the one you've had longest and say what it is. The other person accepts it or says “that's not it!”.", "Dê o que está com você há mais tempo e diga o que é. Quem recebe aceita ou diz “não é isso!”.", "Regala el que tienes hace más tiempo y di qué es. Quien lo recibe acepta o dice “¡no es eso!”."),
    L("If you doubt it, the gift is opened. Whoever was wrong keeps it as a penalty. With too many penalties, you lose.", "Em caso de dúvida, o presente é aberto. Quem errou fica com ele como castigo. Quem juntar castigos demais perde.", "Si hay duda, el regalo se abre. Quien se equivocó se lo queda como castigo. Quien junte demasiados pierde."),
  ],
  options: [{ id: "limit", label: L("Penalties to lose", "Castigos para perder", "Castigos para perder"), default: 3, values: [2, 3, 5].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) }],

  setup({ players, options, deck, rng }) {
    const s = { players, deck, pos: 0, uid: 0, limit: options.limit, marks: players.map(() => 0), piles: players.map(() => []), calm: 0, giver: Math.floor(rng() * players.length) };
    s.piles = players.map(() => [wrap(s, rng)]);
    go(s, "look");
    return s;
  },

  pending: () => [],

  finale(s) {
    const best = Math.min(...s.marks);
    return [
      { t: "fx", kind: "confetti" },
      { t: "eyebrow", text: L("Best memory at the table", "A melhor memória da mesa", "La mejor memoria de la mesa") },
      { t: "title", big: true, text: names(s, everyone(s).filter((seat) => s.marks[seat] === best)) },
      { t: "answers", items: everyone(s).sort((a, b) => s.marks[a] - s.marks[b]).map((seat) => ({ seat, text: s.marks[seat] ? "🎁".repeat(s.marks[seat]) : L("No penalties", "Nenhum castigo", "Sin castigos") })) },
    ];
  },

  view(s) {
    const giver = s.players[s.giver].name;
    switch (s.phase) {
      case "look":
        return {
          blocks: [
            { t: "title", text: L("Take a good look at everything", "Olhem tudo com atenção", "Miren todo con atención") },
            ring(s, () => true),
            { t: "buttons", items: [{ label: L("Wrap them up", "Embrulhar tudo", "Envolver todo"), do: { type: "hide" }, open: true, kind: "primary" }] },
          ],
        };
      case "new": {
        const last = s.piles[s.giver].length - 1;
        return {
          steady: true,
          blocks: [
            { t: "title", text: L("{who} just got {gift}", "{who} acabou de ganhar {gift}", "{who} acaba de recibir {gift}", { who: giver, gift: s.piles[s.giver][last].name }) },
            ring(s, (seat, i) => seat === s.giver && i === last),
            { t: "text", text: L("Has everyone seen it?", "Todos viram?", "¿Lo vieron todos?") },
            { t: "buttons", items: [{ label: L("Wrap it up", "Embrulhar", "Envolverlo"), do: { type: "wrap" }, open: true, kind: "primary" }] },
          ],
        };
      }
      case "offer": {
        const to = s.players[s.to].name;
        return {
          steady: true,
          blocks: [
            { t: "title", text: L("{a}, tell {b} what's inside", "{a}, diga para {b} o que tem dentro", "{a}, dile a {b} qué hay adentro", { a: giver, b: to }) },
            ring(s, () => false),
            { t: "buttons", row: "even", items: [
              { label: L("Accept it", "Aceitar", "Aceptar"), do: { type: "take" }, by: s.to, kind: "good" },
              { label: L("That's not it!", "Não é isso!", "¡No es eso!"), do: { type: "doubt" }, by: s.to, kind: "bad" },
            ] },
          ],
        };
      }
      case "check": {
        const gift = s.piles[s.giver][0];
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: L("Unwrapped", "Abrindo o presente", "Se abrió el regalo") },
            { t: "tiles", size: "l", items: [{ value: gift.key, big: gift.emoji }] },
            { t: "title", big: true, text: gift.name },
            { t: "text", text: L("Is that what {who} said?", "Foi isso que {who} disse?", "¿Eso fue lo que dijo {who}?", { who: giver }) },
            { t: "buttons", items: [
              { label: L("Yes: {who} gets a penalty", "Sim: castigo para {who}", "Sí: castigo para {who}", { who: s.players[s.to].name }), do: { type: "blame", value: s.to }, open: true, kind: "good" },
              { label: L("No: {who} gets a penalty", "Não: castigo para {who}", "No: castigo para {who}", { who: giver }), do: { type: "blame", value: s.giver }, open: true, kind: "bad" },
            ] },
          ],
        };
      }
    }
  },

  act(s, action, { rng }) {
    switch (action.type) {
      case "hide":
        return arrive(s, s.giver, rng);
      case "wrap":
        return offer(s, s.giver);
      case "take":
        s.piles[s.to].push(s.piles[s.giver].shift());
        s.calm += 1;
        // Nobody has doubted anything for two laps: more gifts will fix that.
        return s.calm >= s.players.length * 2 ? arrive(s, s.to, rng) : offer(s, s.to);
      case "doubt":
        return go(s, "check");
      case "blame":
        s.piles[s.giver].shift();
        s.marks[action.value] += 1;
        if (s.marks[action.value] < s.limit) return arrive(s, action.value, rng);
        s.over = true;
        s.step += 1;
    }
  },
};
