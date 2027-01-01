import { L, addScore, draw, go, missing, names, range, scoreBlock } from "../kit.js";

const everyone = (s) => range(s.players.length);
const START = 100;
const PAY = 20; // for everyone, before each new box
const STEP = 10;
const TOP = 150;

// One thing for each person to know about (some share when there are more than five), and one nobody has seen.
export const known = (n) => Math.min(n, 5);
const seenBy = (s, seat) => s.box[seat % known(s.players.length)];
const total = (s) => s.box.reduce((sum, item) => sum + item.worth, 0);
const money = (n) => (n < 0 ? `−$${-n}` : `$${n}`);

function newBox(s) {
  s.round += 1;
  s.gains = {};
  if (s.round > 1) everyone(s).forEach((seat) => { s.scores[seat] += PAY; });
  s.box = range(known(s.players.length) + 1).map(() => draw(s));
  Object.assign(s, { seen: {}, bids: {} });
  go(s, "look");
}

// The highest bid that nobody matched. Two people on the same number cancel each other out.
export function winnerOf(bids) {
  const list = Object.entries(bids).map(([seat, bid]) => ({ seat: Number(seat), bid })).filter(({ bid }) => bid > 0);
  return list.filter(({ bid }) => list.filter((other) => other.bid === bid).length === 1).sort((a, b) => b.bid - a.bid)[0]?.seat ?? null;
}

const card = (s, seat) => {
  const { emoji, name, worth } = seenBy(s, seat);
  return { t: "secret", tone: worth < 0 ? "bad" : undefined, label: L("Inside there's", "Dentro há", "Adentro hay"), text: L("{e} {x}", "{e} {x}", "{e} {x}", { e: emoji, x: name }), sub: worth < 0 ? L("Costs whoever wins it **{n}**.", "Quem ganhar perde **{n}**.", "Quien lo gane pierde **{n}**.", { n: money(-worth) }) : L("Worth **{n}**.", "Vale **{n}**.", "Vale **{n}**.", { n: money(worth) }) };
};
const wallet = (s) => ({ t: "people", items: everyone(s).map((seat) => ({ seat, note: money(s.scores[seat]) })) });
const header = (s) => ({ t: "eyebrow", text: L("Box {a} of {b} · {n} things inside", "Caixa {a} de {b} · {n} coisas dentro", "Caja {a} de {b} · {n} cosas adentro", { a: s.round, b: s.rounds, n: s.box.length }) });

export default {
  id: "blind",
  name: L("Blind Auction", "Leilão às Cegas", "Subasta a ciegas"),
  tagline: L("You each know one thing inside a sealed box. Talk, bluff, then all bid at once. It could be worthless.", "Cada um conhece uma coisa dentro da caixa. Conversem, blefem e deem o lance juntos. Ela pode não valer nada.", "Cada quien conoce una cosa de la caja cerrada. Hablen, engañen y oferten a la vez. Puede no valer nada."),
  min: 3,
  max: 8,
  best: [4, 6],
  minutes: 15,
  phones: "best",
  onePhone: L("On one phone, you pass it around to peek and to bid. With one each, everyone does it at once.", "Em um só celular, vocês o passam para espiar e dar lances. Com um por pessoa, todos fazem isso ao mesmo tempo.", "En un solo celular, lo pasan para mirar y ofertar. Con uno por persona, todos lo hacen a la vez."),
  vibes: ["bluff", "talk"],
  crowd: ["family", "new"],
  content: "blind.json",
  how: [
    L("Every box has treasures and trouble. You each secretly see one thing in it. One thing nobody sees.", "Toda caixa tem tesouros e problemas. Cada um vê uma coisa em segredo. E há uma que ninguém vê.", "Cada caja tiene tesoros y problemas. Cada quien ve una cosa en secreto. Y hay una que nadie ve."),
    L("Say whatever you like about it. Then everyone bids in secret, at the same time.", "Diga o que quiser sobre ela. Depois todo mundo dá um lance em segredo, ao mesmo tempo.", "Di lo que quieras sobre ella. Luego todos ofertan en secreto, al mismo tiempo."),
    L("The highest bid nobody matched wins: pay it, keep what's inside. Most money at the end wins.", "Leva o maior lance que ninguém repetiu: pague e fique com tudo. Vence quem terminar com mais dinheiro.", "Gana la oferta más alta que nadie repitió: págala y quédate con todo. Gana quien termine con más dinero."),
  ],
  options: [{ id: "rounds", label: L("Boxes", "Caixas", "Cajas"), default: 5, values: [3, 5, 8].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) }],

  setup({ players, options, deck }) {
    const s = { players, deck, pos: 0, round: 0, rounds: options.rounds, scores: players.map(() => START) };
    newBox(s);
    return s;
  },

  pending: (s) => (s.phase === "look" ? missing(s.seen, everyone(s)) : s.phase === "bid" ? missing(s.bids, everyone(s)) : []),
  secret: (s, seat) => (["talk", "bid"].includes(s.phase) ? [card(s, seat)] : null),
  aside: (s) => [header(s), { t: "title", text: s.phase === "look" ? L("Everyone is looking at their clue.", "Cada um está vendo a sua informação.", "Cada quien está viendo su información.") : L("The bids are coming in.", "Os lances estão chegando.", "Están llegando las ofertas.") }, wallet(s)],

  finale(s) {
    const top = Math.max(...s.scores);
    return [
      { t: "fx", kind: "confetti" },
      { t: "eyebrow", text: L("Going, going, gone", "Dou-lhe uma, dou-lhe duas, vendido", "A la una, a las dos, vendido") },
      { t: "title", big: true, text: L("Best deal: {who}", "Melhor negócio: {who}", "Mejor negocio: {who}", { who: names(s, everyone(s).filter((seat) => s.scores[seat] === top)) }) },
      { t: "podium", items: everyone(s).map((seat) => ({ seat, score: s.scores[seat] })).sort((a, b) => b.score - a.score) },
    ];
  },

  view(s, seat) {
    switch (s.phase) {
      case "look":
        return { blocks: [header(s), card(s, seat), { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary", peek: true }] }] };
      case "talk":
        return {
          blocks: [
            header(s),
            { t: "tiles", size: "l", items: [{ value: "box", big: "📦" }] },
            { t: "title", big: true, text: L("What's in the box?", "O que há na caixa?", "¿Qué hay en la caja?") },
            { t: "text", text: L("Say what you saw, or something else.", "Conte o que você viu, ou outra coisa.", "Cuenta lo que viste, u otra cosa.") },
            wallet(s),
            { t: "buttons", items: [{ label: L("Start bidding", "Abrir os lances", "Abrir las ofertas"), do: { type: "open" }, kind: "primary" }] },
          ],
        };
      case "bid": {
        const most = Math.min(TOP, s.scores[seat]);
        return {
          blocks: [
            header(s),
            { t: "title", text: L("You have {n}. What's your bid?", "Você tem {n}. Qual é o seu lance?", "Tienes {n}. ¿Cuánto ofreces?", { n: money(s.scores[seat]) }) },
            { t: "pick", do: "bid", layout: "trio", options: range(Math.floor(most / STEP) + 1).map((i) => ({ value: i * STEP, label: i ? L(`$${i * STEP}`, `$${i * STEP}`, `$${i * STEP}`) : L("Pass", "Passo", "Paso") })), confirm: L("Lock it in", "Confirmar", "Confirmar") },
          ],
        };
      }
      case "reveal": {
        const sum = total(s);
        const won = s.winner == null ? 0 : sum - s.bids[s.winner];
        const who = s.winner == null ? "" : s.players[s.winner].name;
        const price = s.winner == null ? "" : money(s.bids[s.winner]);
        const n = known(s.players.length);
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.winner != null && won > 0 ? "confetti" : "boom" },
            { t: "eyebrow", text: s.winner == null ? L("Nobody wins the box", "Ninguém levou a caixa", "Nadie se llevó la caja") : L("{who} paid {p}", "{who} pagou {p}", "{who} pagó {p}", { who, p: price }) },
            { t: "title", big: true, text: s.winner == null ? L("It was worth {n}", "Valia {n}", "Valía {n}", { n: money(sum) }) : won > 0 ? L("{who} makes {n}", "{who} lucrou {n}", "{who} ganó {n}", { who, n: money(won) }) : won < 0 ? L("{who} loses {n}", "{who} perdeu {n}", "{who} perdió {n}", { who, n: money(-won) }) : L("{who} breaks even", "{who} não ganhou nem perdeu", "{who} no ganó ni perdió", { who }) },
            { t: "tiles", size: "w", items: s.box.map((item, i) => ({ value: i, big: item.emoji, name: item.name, note: money(item.worth), ...(item.worth < 0 ? { color: "#ff9a8a" } : {}) })) },
            { t: "rules", open: true, title: L("Who knew what", "Quem sabia do quê", "Quién sabía qué"), items: [...range(n).map((i) => L("{e} {who}", "{e} {who}", "{e} {who}", { e: s.box[i].emoji, who: names(s, everyone(s).filter((one) => one % n === i)) })), L("{e} nobody", "{e} ninguém", "{e} nadie", { e: s.box[n].emoji })] },
            { t: "answers", items: everyone(s).sort((a, b) => s.bids[b] - s.bids[a]).map((one) => ({ seat: one, text: s.bids[one] ? money(s.bids[one]) : L("Passed", "Passou", "Pasó") })) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: s.round < s.rounds ? L("Next box (+{n} each)", "Próxima caixa (+{n} para todos)", "Siguiente caja (+{n} para todos)", { n: money(PAY) }) : L("Final score", "Placar final", "Marcador final"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat }) {
    switch (action.type) {
      case "seen":
        s.seen[seat] = true;
        if (!missing(s.seen, everyone(s)).length) go(s, "talk");
        return;
      case "open":
        return go(s, "bid");
      case "bid":
        s.bids[seat] = action.value;
        if (missing(s.bids, everyone(s)).length) return;
        s.winner = winnerOf(s.bids);
        // Nobody goes into debt.
        if (s.winner != null) addScore(s, s.winner, Math.max(-s.scores[s.winner], total(s) - s.bids[s.winner]));
        return go(s, "reveal");
      case "next":
        if (s.round < s.rounds) return newBox(s);
        s.over = true;
        s.step += 1;
    }
  },
};
