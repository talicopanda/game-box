import { L, addScore, draw, go, missing, range, scoreBlock } from "../kit.js";
import { ballotBlocks, isVoting, voteAct, voteButtons, votePending, voteView } from "./suspects.js";

const everyone = (s) => range(s.players.length);
const TRIES = 3; // orders before the faker gets away with it

const KINDS = {
  raise: {
    all: L("Raise your hand, or don't", "Levantar a mão ou não", "Levantar la mano o no"),
    faker: L("Everyone else knows when to raise a hand. Raise yours or don't, and look sure.", "O resto sabe quando levantar a mão. Levante ou não, mas com convicção.", "Los demás saben cuándo levantar la mano. Levántala o no, pero con seguridad."),
  },
  point: {
    all: L("Point at somebody", "Apontar pra alguém", "Señalar a alguien"),
    faker: L("Everyone else knows who to point at. Point at somebody, and look sure.", "O resto sabe pra quem apontar. Aponte pra alguém com convicção.", "Los demás saben a quién señalar. Señala a alguien con seguridad."),
  },
  fingers: {
    all: L("Hold up fingers, from 0 to 10", "Mostrar os dedos, de 0 a 10", "Mostrar los dedos, de 0 a 10"),
    faker: L("Everyone else is about to hold up a number of fingers, from 0 to 10. Pick a number.", "O resto vai mostrar um número com os dedos, de 0 a 10. Escolha um.", "Los demás van a mostrar un número con los dedos, de 0 a 10. Elige uno."),
  },
  face: {
    all: L("Make a face", "Fazer uma cara", "Poner una cara"),
    faker: L("Everyone else knows which face to make. Make one that could be anything.", "O resto sabe que cara fazer. Faça uma que sirva pra tudo.", "Los demás saben qué cara poner. Pon una que sirva para todo."),
  },
};

function newRound(s, rng) {
  s.round += 1;
  s.faker = Math.floor(rng() * s.players.length);
  s.gains = {};
  s.cleared = [];
  s.tries = 0;
  newOrder(s);
}

function newOrder(s) {
  s.tries += 1;
  s.item = draw(s);
  s.ready = {};
  s.votes = null;
  go(s, "peek");
}

const kind = (s) => KINDS[s.item.category];
const count = (s) => ({ t: "eyebrow", text: L("Round {n} · order {a} of {b}", "Rodada {n} · ordem {a} de {b}", "Ronda {n} · orden {a} de {b}", { n: s.round, a: s.tries, b: TRIES }) });
const card = (s, seat) => (seat === s.faker
  ? { label: L("You don't know the order", "Você não sabe a ordem", "No sabes cuál es la orden"), text: L("You're faking it", "Você vai fingir", "Te toca fingir"), sub: kind(s).faker }
  : { label: kind(s).all, text: s.item.prompt });

function escaped(s) {
  addScore(s, s.faker, 2);
  s.caught = false;
  go(s, "result");
}
// Down to two suspects, a vote can't tell anybody anything.
const canGoOn = (s) => s.tries < TRIES && s.players.length - s.cleared.length > 2;

export default {
  id: "hands",
  name: L("Red-Handed", "Mão Amarela", "Manos en la masa"),
  tagline: L("Everyone secretly gets the same order and obeys on three. One person has no idea and just copies.", "Todo mundo recebe a mesma ordem em segredo e obedece no três. Uma pessoa não sabe qual é e só imita.", "Todos reciben la misma orden en secreto y obedecen a la cuenta de tres. Alguien no la sabe y solo imita."),
  min: 3,
  max: 12,
  best: [4, 9],
  minutes: 10,
  passes: true,
  vibes: ["bluff", "loud"],
  crowd: ["family", "new"],
  content: "hands.json",
  how: [
    L("Everyone secretly reads an order, like “raise your hand if you've ever fallen asleep at the movies”. One person only knows it's about raising hands.", "Todo mundo lê uma ordem em segredo, tipo “levante a mão se já dormiu no cinema”. Uma pessoa só sabe que é de levantar a mão.", "Todos leen en secreto una orden, como “levanta la mano si te has dormido en el cine”. Una persona solo sabe que es de levantar la mano."),
    L("On three, everyone does it at once. Then the order is shown, and people explain themselves.", "No três, todo mundo obedece junto. Depois a ordem aparece, e cada um que se explique.", "A la cuenta de tres, todos obedecen a la vez. Luego aparece la orden, y cada quien se explica."),
    L("Catch the faker for 1 point each. Each wrong accusation gives the faker 1, and getting away gives 2.", "Pegar quem fingiu vale 1 ponto pra cada um. Acusação errada dá 1 pra quem finge, e escapar dá mais 2.", "Atrapar a quien finge vale 1 punto para cada quien. Cada acusación equivocada le da 1, y escapar le da 2."),
  ],
  options: [{ id: "categories", type: "categories", label: L("Orders", "Ordens", "Órdenes"), default: null }],

  setup({ players, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0) };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "peek" ? missing(s.ready, everyone(s)) : votePending(s)),
  aside: (s) => [count(s), { t: "title", text: s.phase === "peek" ? L("Read it, then keep a straight face.", "Leiam e façam cara de paisagem.", "Lean y pongan cara de nada.") : L("The votes are coming in.", "Os votos estão chegando.", "Van llegando los votos.") }],
  secret: (s, seat) => (s.phase === "act" ? [{ t: "card", big: true, ...card(s, seat) }] : null),

  view(s, seat) {
    if (isVoting(s)) return voteView(s, seat, L("Who was faking it?", "Quem estava fingindo?", "¿Quién estaba fingiendo?"));
    switch (s.phase) {
      case "peek":
        return {
          blocks: [
            count(s),
            { t: "title", text: L("{who}, don't react", "{who}, sem reação", "{who}, sin reaccionar", { who: s.players[seat].name }) },
            { t: "secret", ...card(s, seat), ...(seat === s.faker ? { tone: "bad" } : {}) },
            { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "ready" }, kind: "primary", peek: true }] },
          ],
        };
      case "act":
        return {
          blocks: [
            count(s),
            { t: "title", big: true, text: L("3, 2, 1… now!", "3, 2, 1… já!", "3, 2, 1… ¡ya!") },
            { t: "note", text: kind(s).all },
            { t: "text", text: L("Everyone at the same time. Then freeze, and look around.", "Todo mundo ao mesmo tempo. Depois, congelem e olhem em volta.", "Todos al mismo tiempo. Luego quédense quietos y miren alrededor.") },
            { t: "buttons", items: [{ label: L("Show the order", "Mostrar a ordem", "Mostrar la orden"), do: { type: "show" }, kind: "primary" }] },
          ],
        };
      case "talk": {
        const buttons = voteButtons();
        if (canGoOn(s)) buttons.items.push({ label: L("Not sure yet. Another order", "Ainda não dá pra saber. Outra ordem", "Todavía no se sabe. Otra orden"), do: { type: "more" }, kind: "quiet" });
        return {
          blocks: [
            { t: "card", label: L("The order was", "A ordem era", "La orden era"), text: s.item.prompt, big: true },
            { t: "text", text: L("Anyone look out of place? Make them explain.", "Alguém destoou? Peçam explicações.", "¿Alguien desentonó? Pidan explicaciones.") },
            buttons,
          ],
        };
      }
      case "miss":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "boom" },
            { t: "crown", seats: [s.accused[0]], plain: true },
            { t: "title", big: true, text: L("{who} knew the order", "{who} sabia a ordem", "{who} sabía la orden", { who: s.players[s.accused[0]].name }) },
            { t: "text", text: L("The faker is still among you, one point richer.", "Quem finge continua aí, com um ponto a mais.", "Quien finge sigue ahí, con un punto más.") },
            ...ballotBlocks(s),
            { t: "buttons", items: [{ label: L("Next order", "Próxima ordem", "Siguiente orden"), do: { type: "more" }, kind: "primary" }] },
          ],
        };
      case "result":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.caught ? "confetti" : "boom" },
            { t: "eyebrow", text: s.caught ? L("Caught!", "No flagra!", "¡Con las manos en la masa!") : L("Got away with it", "Escapou", "Se salió con la suya") },
            { t: "crown", seats: [s.faker], plain: s.caught },
            { t: "title", big: true, text: L("{who} was faking it", "{who} estava fingindo", "{who} estaba fingiendo", { who: s.players[s.faker].name }) },
            ...ballotBlocks(s),
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next round", "Próxima rodada", "Siguiente ronda"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "ready":
        s.ready[seat] = true;
        if (!missing(s.ready, everyone(s)).length) go(s, "act");
        return;
      case "show":
        return go(s, "talk");
      case "more":
        return newOrder(s);
      case "next":
        return newRound(s, rng);
      default:
        voteAct(s, action, seat, {
          count: 1,
          done() {
            if (s.accused[0] === s.faker) {
              everyone(s).filter((one) => one !== s.faker).forEach((one) => addScore(s, one, 1));
              s.caught = true;
              return go(s, "result");
            }
            addScore(s, s.faker, 1);
            s.cleared.push(s.accused[0]);
            if (canGoOn(s)) go(s, "miss"); else escaped(s);
          },
        });
    }
  },
};
