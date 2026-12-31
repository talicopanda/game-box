import { L, addScore, draw, go, names, range, scoreBlock, shuffle } from "../kit.js";
import { callVote, isVoting, voteAct, voteBlock, voteOption, votePending, winners } from "./applause.js";

const everyone = (s) => range(s.players.length);
const SECONDS = 60;

// Head to head, two people solve the same problem. Otherwise everyone gets their own.
function newRound(s, rng) {
  s.round += 1;
  s.gains = {};
  const n = s.players.length;
  const same = s.style === "duel" ? draw(s) : null;
  const seats = same ? [(s.round * 2 - 2) % n, (s.round * 2 - 1) % n] : shuffle(everyone(s), rng);
  s.stands = seats.map((seat) => ({ seat, item: same ?? draw(s), strokes: null, name: null }));
  s.at = 0;
  go(s, "draw");
}

const mine = (s, seat) => s.stands.find((stand) => stand.seat === seat);
const problem = (stand) => ({ t: "card", label: L("The problem", "O problema", "El problema"), text: stand.item.prompt });

export default {
  id: "pitch",
  name: L("Patent Pending", "Gambiarra", "El invento del siglo"),
  tagline: L("You get a silly problem. Draw an invention that solves it, name it, and sell it to the table.", "Você recebe um problema bobo. Desenhe uma invenção que resolva, dê um nome e venda pra mesa.", "Te toca un problema tonto. Dibuja un invento que lo resuelva, ponle nombre y véndeselo a la mesa."),
  min: 3,
  max: 8,
  best: [4, 7],
  minutes: 20,
  passes: true,
  vibes: ["loud", "talk"],
  crowd: ["family", "new"],
  content: "pitch.json",
  how: [
    L("Draw a machine, gadget or bad idea that solves the problem, and give it a name.", "Desenhe uma máquina, engenhoca ou péssima ideia que resolva o problema, e dê um nome.", "Dibuja una máquina, un aparato o una pésima idea que resuelva el problema, y ponle nombre."),
    L("Then stand up and sell it. You have a minute, and nobody is checking facts.", "Depois, levante e venda. Você tem um minuto, e ninguém vai conferir nada.", "Luego ponte de pie y véndelo. Tienes un minuto, y nadie va a revisar los datos."),
    L("Everyone votes for the one they'd buy. Each vote is a point.", "Todo mundo vota na que compraria. Cada voto vale um ponto.", "Todos votan por el que comprarían. Cada voto es un punto."),
  ],
  options: [
    {
      id: "style", label: L("How to play", "Como jogar", "Cómo jugar"), default: (n, room) => (room ? "all" : "duel"),
      values: [
        { value: "duel", label: L("Two inventors", "Dois inventores", "Dos inventores"), note: L("Same problem, two solutions. Best on one phone.", "Mesmo problema, duas soluções. Ideal com um celular só.", "Mismo problema, dos soluciones. Ideal con un solo celular.") },
        { value: "all", label: L("Everyone invents", "Todo mundo inventa", "Todos inventan"), note: L("A problem each. Best with a phone each.", "Um problema pra cada um. Ideal com um celular por pessoa.", "Un problema para cada quien. Ideal con un celular por persona.") },
      ],
    },
    voteOption,
  ],

  setup({ players, options, deck, rng }) {
    const s = { players, style: options.style, vote: options.vote, deck, pos: 0, round: 0, scores: players.map(() => 0) };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "draw" ? s.stands.filter(({ name }) => name == null).map(({ seat }) => seat).sort((a, b) => a - b) : votePending(s)),
  aside: (s) => (s.phase === "draw"
    ? [{ t: "title", text: L("Somebody is inventing something.", "Tem gente inventando moda.", "Alguien está inventando algo.") }, ...(s.style === "duel" ? [problem(s.stands[0])] : [])]
    : [{ t: "title", text: L("The buyers are thinking.", "Os compradores estão pensando.", "Los compradores están pensando.") }]),

  view(s, seat) {
    if (isVoting(s)) {
      return {
        blocks: [
          { t: "title", text: L("Which one would you buy?", "Qual você compraria?", "¿Cuál comprarías?") },
          ...(s.phase === "hands" ? [{ t: "text", text: L("On three, everyone points at an inventor.", "No três, todo mundo aponta pra quem inventou.", "A la cuenta de tres, todos señalan a quien lo inventó.") }] : []),
          voteBlock(s, seat, s.stands.map((stand, value) => ({ value, label: stand.name, sub: s.players[stand.seat].name }))),
        ],
      };
    }
    switch (s.phase) {
      case "draw": {
        const stand = mine(s, seat);
        if (!stand.strokes) return { sub: "draw", blocks: [problem(stand), { t: "draw", do: "sketch", confirm: L("That'll do", "Tá pronto", "Con eso basta") }] };
        return {
          sub: "name",
          blocks: [
            { t: "title", text: L("What's it called?", "Como se chama?", "¿Cómo se llama?") },
            { t: "sketch", strokes: stand.strokes },
            { t: "input", do: "name", max: 32, placeholder: L("The Sock-O-Matic 3000", "Meiatron 3000", "Calcetinator 3000"), confirm: L("Patent it", "Patentear", "Patentarlo") },
          ],
        };
      }
      case "pitch": {
        const stand = s.stands[s.at];
        const last = s.at === s.stands.length - 1;
        return {
          blocks: [
            { t: "eyebrow", text: L("{who}, sell it", "{who}, venda", "{who}, véndelo", { who: s.players[stand.seat].name }) },
            problem(stand),
            { t: "title", text: stand.name },
            { t: "sketch", strokes: stand.strokes, small: true, replay: true },
            { t: "timer", endsAt: s.endsAt, total: SECONDS, quiet: true },
            { t: "buttons", items: [{ label: last ? L("Sold. Now vote", "Vendido. Vamos votar", "Vendido. A votar") : L("Next inventor", "Próxima invenção", "Siguiente invento"), do: { type: "turn" }, by: stand.seat, kind: "primary" }] },
          ],
        };
      }
      case "result": {
        const best = winners(s).map((i) => s.stands[i]);
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "confetti" },
            { t: "crown", seats: best.map((stand) => stand.seat) },
            { t: "title", big: true, text: best.length > 1 ? names(s, best.map((stand) => stand.seat)) : best[0].name },
            ...best.slice(0, 1).map((stand) => ({ t: "sketch", strokes: stand.strokes, small: true })),
            { t: "bars", items: s.stands.map((stand, i) => ({ label: stand.name, count: s.tally[i].points, voters: s.tally[i].voters })).sort((a, b) => b.count - a.count) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next round", "Próxima rodada", "Siguiente ronda"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng, now }) {
    switch (action.type) {
      case "sketch":
        mine(s, seat).strokes = action.value;
        return;
      case "name":
        mine(s, seat).name = action.value;
        if (s.stands.some(({ name }) => name == null)) return;
        s.endsAt = now + SECONDS * 1000;
        return go(s, "pitch");
      case "turn": {
        s.at += 1;
        if (s.at < s.stands.length) { s.endsAt = now + SECONDS * 1000; return go(s, "pitch"); }
        // Head to head, the inventors can't vote for each other.
        const makers = s.stands.map((stand) => stand.seat);
        return callVote(s, s.style === "duel" ? everyone(s).filter((one) => !makers.includes(one)) : everyone(s), makers);
      }
      case "next":
        return newRound(s, rng);
      default:
        voteAct(s, action, seat, () => {
          s.stands.forEach((stand, i) => { if (s.tally[i].points) addScore(s, stand.seat, s.tally[i].points); });
          go(s, "result");
        });
    }
  },
};
