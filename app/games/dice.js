import { L, go, range } from "../kit.js";

const everyone = (s) => range(s.players.length);
const alive = (s) => everyone(s).filter((seat) => s.left[seat] > 0);
const total = (s) => s.left.reduce((sum, n) => sum + n, 0);
function after(s, seat) {
  let next = seat;
  do next = (next + 1) % s.players.length; while (!s.left[next]);
  return next;
}

export const matching = (s, face) => s.dice.flat().filter((die) => die === face || (s.wild && die === 1)).length;

// Raise the count, or keep it and raise the face. With wild ones, nobody bids on ones.
export function bids(s) {
  const faces = range(6).map((i) => i + 1).filter((face) => !s.wild || face > 1);
  return range(total(s)).flatMap((i) => faces.map((face) => ({ n: i + 1, face }))).filter(({ n, face }) => !s.bid || n > s.bid.n || (n === s.bid.n && face > s.bid.face)).map(({ n, face }) => `${n}x${face}`);
}

function roll(s, first, rng) {
  s.dice = s.left.map((n) => range(n).map(() => 1 + Math.floor(rng() * 6)).sort((a, b) => a - b));
  Object.assign(s, { bid: null, turn: first });
  s.round += 1;
  go(s, "bid");
}

const cups = (s) => ({ t: "people", items: everyone(s).map((seat) => ({ seat, note: `🎲 ${s.left[seat]}`, out: !s.left[seat], mark: seat === s.turn && s.phase === "bid" })) });

export default {
  id: "dice",
  name: L("Liar's Dice", "Dado Mentiroso", "Dados mentirosos"),
  tagline: L("Roll in secret and bid on everyone's dice combined. Bid higher or call the last person a liar.", "Role os dados em segredo e aposte no total da mesa. Aumente a aposta ou grite “mentira!”.", "Tira en secreto y apuesta por los dados de toda la mesa. Sube la apuesta o grita “¡mentira!”."),
  min: 2,
  max: 8,
  best: [3, 6],
  minutes: 15,
  phones: true,
  vibes: ["bluff", "brain"],
  crowd: ["new"],
  how: [
    L("Everyone rolls in secret. Bid how many of one number there are at the whole table: “four fives”.", "Cada um rola em segredo. Aposte quantos dados iguais tem na mesa inteira: “quatro cincos”.", "Cada quien tira en secreto. Apuesta cuántos dados iguales hay en toda la mesa: “cuatro cincos”."),
    L("The next person bids higher, or says “liar!” and everyone shows their dice.", "A próxima pessoa aumenta ou diz “mentira!”, e todo mundo mostra os dados.", "La siguiente persona sube la apuesta o dice “¡mentira!”, y todos muestran sus dados."),
    L("If the bid holds, the doubter loses a die. If not, the bidder does. Last one with dice wins.", "Se a aposta valer, quem duvidou perde um dado. Se não, perde quem apostou. Vence quem sobrar.", "Si la apuesta se cumple, quien dudó pierde un dado. Si no, quien apostó. Gana quien quede al final."),
  ],
  options: [
    { id: "each", label: L("Dice each", "Dados por pessoa", "Dados por persona"), default: (n) => (n > 5 ? 3 : 5), values: [3, 5].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
    { id: "wild", type: "toggle", label: L("Ones are wild", "O 1 é curinga", "El 1 es comodín"), note: L("A one counts as any number.", "O 1 vale por qualquer número.", "El 1 vale por cualquier número."), default: true },
  ],

  setup({ players, options, rng }) {
    const s = { players, round: 0, wild: options.wild, left: players.map(() => options.each) };
    roll(s, Math.floor(rng() * players.length), rng);
    return s;
  },

  pending: () => [],
  waits: (s) => (s.phase === "bid" ? [s.turn] : []),

  finale: (s) => [
    { t: "fx", kind: "confetti" },
    { t: "crown", seats: alive(s).length === 1 ? alive(s) : [], plain: alive(s).length !== 1 },
    { t: "title", big: true, text: alive(s).length === 1 ? L("{who} is the best liar here", "{who} mente melhor que todo mundo", "{who} miente mejor que nadie", { who: s.players[alive(s)[0]].name }) : L("Nobody ran out of lies", "Ninguém ficou sem mentiras", "A nadie se le acabaron las mentiras") },
  ],

  view(s, seat) {
    const mine = seat == null ? [] : s.dice[seat];
    const bidder = s.bid && s.players[s.bid.seat].name;
    const current = s.bid
      ? [{ t: "dice", big: true, items: [{ label: L("{who}: at least {n}", "{who}: pelo menos {n}", "{who}: al menos {n}", { who: bidder, n: s.bid.n }), faces: [s.bid.face], times: s.bid.n }] }]
      : [{ t: "text", text: L("No bids yet. {n} dice on the table.", "Nenhuma aposta ainda. {n} dados na mesa.", "Todavía no hay apuestas. {n} dados en la mesa.", { n: total(s) }) }];
    if (s.phase === "bid") {
      const myTurn = seat === s.turn;
      return {
        steady: true,
        blocks: [
          { t: "turn", seat: s.turn },
          ...current,
          ...(mine.length ? [{ t: "dice", items: [{ label: s.wild ? L("Your dice · ones are wild", "Seus dados · o 1 é curinga", "Tus dados · el 1 es comodín") : L("Your dice", "Seus dados", "Tus dados"), faces: mine }] }] : seat == null ? [] : [{ t: "note", text: L("You're out of dice. Enjoy the lies.", "Seus dados acabaram. Aproveite as mentiras.", "Se te acabaron los dados. Disfruta las mentiras.") }]),
          ...(myTurn ? [
            ...(bids(s).length ? [{ t: "bid", do: "bid", by: seat, values: bids(s), confirm: L("Bid", "Apostar", "Apostar") }] : []),
            ...(s.bid ? [{ t: "buttons", items: [{ label: L("Liar!", "Mentira!", "¡Mentira!"), do: { type: "liar" }, by: seat, kind: "bad" }] }] : []),
          ] : []),
          cups(s),
        ],
      };
    }
    const n = matching(s, s.bid.face);
    return {
      tone: "color",
      blocks: [
        { t: "fx", kind: n >= s.bid.n ? "win" : "boom" },
        { t: "eyebrow", text: L("{who} said at least {n}", "{who} disse pelo menos {n}", "{who} dijo al menos {n}", { who: bidder, n: s.bid.n }) },
        { t: "title", big: true, text: n >= s.bid.n ? n === 1 ? L("There is 1", "Tem 1", "Hay 1") : L("There are {n}", "Tem {n}", "Hay {n}", { n }) : n === 1 ? L("There's only 1", "Só tem 1", "Solo hay 1") : n ? L("There are only {n}", "Só tem {n}", "Solo hay {n}", { n }) : L("There are none at all", "Não tem nenhum", "No hay ninguno") },
        { t: "dice", mark: s.bid.face, wild: s.wild, items: everyone(s).filter((one) => s.dice[one].length).map((one) => ({ seat: one, faces: s.dice[one] })) },
        { t: "note", text: s.left[s.loser] ? L("**{who}** loses a die.", "**{who}** perde um dado.", "**{who}** pierde un dado.", { who: s.players[s.loser].name }) : L("**{who}** loses the last die and is out.", "**{who}** perde o último dado e sai do jogo.", "**{who}** pierde el último dado y queda fuera.", { who: s.players[s.loser].name }) },
        { t: "buttons", items: [{ label: alive(s).length > 1 ? L("Roll again", "Rolar de novo", "Tirar otra vez") : L("We have a winner", "Temos um vencedor", "Tenemos ganador"), do: { type: "next" }, open: true, kind: "primary" }] },
      ],
    };
  },

  // No go() between bids: the screen stays put, and only what is on offer can be sent.
  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "bid": {
        const [n, face] = action.value.split("x").map(Number);
        s.bid = { n, face, seat };
        s.turn = after(s, seat);
        return;
      }
      case "liar":
        s.loser = matching(s, s.bid.face) >= s.bid.n ? seat : s.bid.seat;
        s.left[s.loser] -= 1;
        return go(s, "show");
      case "next":
        if (alive(s).length > 1) return roll(s, s.left[s.loser] ? s.loser : after(s, s.loser), rng);
        s.over = true;
        s.step += 1;
    }
  },
};
