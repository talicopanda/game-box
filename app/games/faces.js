import { L, addScore, go, names, range, scoreBlock, shuffle } from "../kit.js";

const everyone = (s) => range(s.players.length);
const COPIES = 3; // of each face
const MUST = 10; // coins: with this many you have to unmask somebody

export const FACES = {
  lion: { big: "🦁", color: "#ffc531", name: L("Lion", "Leão", "León"), does: L("Take 3 coins. Stops anyone from taking 2.", "Pega 3 moedas. Impede alguém de pegar 2.", "Toma 3 monedas. Impide que alguien tome 2.") },
  snake: { big: "🐍", color: "#8fd46a", name: L("Snake", "Cobra", "Serpiente"), does: L("Pay 3 coins: someone loses a face.", "Pague 3 moedas: alguém perde uma cara.", "Paga 3 monedas: alguien pierde una cara.") },
  fox: { big: "🦊", color: "#ff9a5c", name: L("Fox", "Raposa", "Zorro"), does: L("Steal 2 coins. Stops a theft.", "Rouba 2 moedas. Impede um roubo.", "Roba 2 monedas. Impide un robo.") },
  chameleon: { big: "🦎", color: "#5fd6c2", name: L("Chameleon", "Camaleão", "Camaleón"), does: L("Swap faces with the deck. Stops a theft.", "Troca de cara com o monte. Impede um roubo.", "Cambia de cara con el mazo. Impide un robo.") },
  turtle: { big: "🐢", color: "#9ec5ff", name: L("Turtle", "Tartaruga", "Tortuga"), does: L("Stops the snake.", "Impede a cobra.", "Impide a la serpiente.") },
};
const kindOf = (card) => card.split("-")[0];
const face = (kind) => L("{e} {n}", "{e} {n}", "{e} {n}", { e: FACES[kind].big, n: FACES[kind].name });

// `role` is the face you claim, `cost` in coins, `stops` who can block it, `target` when it is aimed at somebody.
export const MOVES = {
  one: { label: L("Take 1 coin", "Pegar 1 moeda", "Tomar 1 moneda"), sub: L("Nobody can stop it.", "Ninguém pode impedir.", "Nadie puede impedirlo.") },
  two: { label: L("Take 2 coins", "Pegar 2 moedas", "Tomar 2 monedas"), sub: L("A 🦁 can stop it.", "Um 🦁 pode impedir.", "Un 🦁 puede impedirlo."), stops: ["lion"], says: L("wants to take 2 coins", "quer pegar 2 moedas", "quiere tomar 2 monedas") },
  three: { role: "lion", label: L("🦁 Take 3 coins", "🦁 Pegar 3 moedas", "🦁 Tomar 3 monedas"), says: L("claims the 🦁 and takes 3 coins", "diz que tem o 🦁 e pega 3 moedas", "dice tener el 🦁 y toma 3 monedas") },
  steal: { role: "fox", label: L("🦊 Steal 2 coins", "🦊 Roubar 2 moedas", "🦊 Robar 2 monedas"), target: true, stops: ["fox", "chameleon"], says: L("claims the 🦊 and steals 2 coins from {b}", "diz que tem a 🦊 e rouba 2 moedas de {b}", "dice tener el 🦊 y le roba 2 monedas a {b}") },
  bite: { role: "snake", cost: 3, label: L("🐍 Bite someone", "🐍 Picar alguém", "🐍 Morder a alguien"), target: true, stops: ["turtle"], says: L("claims the 🐍 and bites {b}", "diz que tem a 🐍 e pica {b}", "dice tener la 🐍 y muerde a {b}") },
  swap: { role: "chameleon", label: L("🦎 Change faces", "🦎 Trocar de cara", "🦎 Cambiar de cara"), says: L("claims the 🦎 and changes faces", "diz que tem o 🦎 e troca de cara", "dice tener el 🦎 y cambia de cara") },
  unmask: { cost: 7, label: L("Unmask someone", "Desmascarar alguém", "Desenmascarar a alguien"), sub: L("Nobody can stop it.", "Ninguém pode impedir.", "Nadie puede impedirlo."), target: true },
};

const alive = (s) => everyone(s).filter((seat) => s.hands[seat].length);
const nameOf = (s, seat) => s.players[seat].name;
const others = (s, seat) => alive(s).filter((one) => one !== seat);
// Who still has a say about the claim on the table.
const judges = (s) => (s.phase === "block" ? others(s, s.block.seat)
  : s.claim.proven && s.claim.target != null ? [s.claim.target]
    : others(s, s.claim.seat));
const canStop = (s, seat) => MOVES[s.claim.move].stops && seat !== s.claim.seat && (s.claim.target == null || s.claim.target === seat);

function deal(s, rng) {
  s.round += 1;
  s.deck = shuffle(Object.keys(FACES).flatMap((kind) => range(COPIES).map((i) => `${kind}-${i}`)), rng);
  s.hands = everyone(s).map(() => s.deck.splice(0, 2));
  s.lost = everyone(s).map(() => []);
  s.coins = everyone(s).map(() => 2);
  Object.assign(s, { claim: null, block: null, passed: {}, news: null, gains: {}, turn: Math.floor(rng() * s.players.length) });
  if (s.players.length === 2) s.coins[s.turn] = 1; // going first is worth a coin
  go(s, "turn");
}

function nextTurn(s) {
  do s.turn = (s.turn + 1) % s.players.length; while (!s.hands[s.turn].length);
  Object.assign(s, { claim: null, block: null, passed: {} });
  go(s, "turn");
}

function ask(s, phase) {
  s.passed = {};
  go(s, phase);
}

// Somebody has to turn a face up. `then` is what happens afterwards.
function lose(s, seat, then) {
  s.loser = seat;
  s.then = then;
  go(s, "lose");
}

function resolve(s) {
  const { move, seat, target } = s.claim;
  if (move === "two") s.coins[seat] += 2;
  if (move === "three") s.coins[seat] += 3;
  if (move === "steal") {
    const loot = Math.min(2, s.coins[target]);
    s.coins[target] -= loot;
    s.coins[seat] += loot;
  }
  if (move === "bite" && s.hands[target].length) return lose(s, target, "end");
  if (move === "swap") {
    s.drawn = s.deck.splice(0, 2);
    return go(s, "swap");
  }
  nextTurn(s);
}

// Carries on once a face has been turned up.
function onward(s) {
  const left = alive(s);
  if (left.length === 1) {
    [s.winner] = left;
    addScore(s, s.winner, 1);
    return go(s, "result");
  }
  if (s.then === "resolve") return resolve(s);
  if (s.then === "stoppable") {
    const { target } = s.claim;
    return target == null || s.hands[target].length ? ask(s, "react") : resolve(s);
  }
  nextTurn(s);
}

// Someone said "that's a lie". Either the face is really there, or it isn't.
function challenge(s, by, rng) {
  const blocking = s.phase === "block";
  const { seat } = blocking ? s.block : s.claim;
  const role = blocking ? s.block.role : MOVES[s.claim.move].role;
  const real = s.hands[seat].find((card) => kindOf(card) === role);
  if (real) {
    // It has been seen, so it goes back and they get another.
    s.deck = shuffle([...s.deck, real], rng);
    s.hands[seat] = [...s.hands[seat].filter((card) => card !== real), s.deck.shift()];
    s.news = L("{a} really had the {f}. {b} got it wrong.", "{a} tinha mesmo: {f}. {b} errou.", "{a} sí tenía: {f}. {b} se equivocó.", { a: nameOf(s, seat), b: nameOf(s, by), f: face(role) });
    if (blocking) return lose(s, by, "end");
    s.claim.proven = true;
    return lose(s, by, MOVES[s.claim.move].stops ? "stoppable" : "resolve");
  }
  s.news = L("{b} caught {a}: no {f} there.", "{b} pegou {a} na mentira. Não tinha {f}.", "{b} descubrió a {a}. No tenía {f}.", { a: nameOf(s, seat), b: nameOf(s, by), f: face(role) });
  if (blocking) return lose(s, seat, "resolve");
  s.coins[seat] += MOVES[s.claim.move].cost ?? 0;
  lose(s, seat, "end");
}

const tile = (card, extra) => { const { big, color, name } = FACES[kindOf(card)]; return { value: card, big, color, name, ...extra }; };
const table = (s) => ({ t: "people", items: everyone(s).map((seat) => ({ seat, mark: seat === s.turn, out: !s.hands[seat].length, note: `🪙 ${s.coins[seat]} · ${"🎭".repeat(s.hands[seat].length)}${s.lost[seat].map((card) => FACES[kindOf(card)].big).join("")}` })) });
const guide = { t: "rules", title: L("What each face does", "O que cada cara faz", "Qué hace cada cara"), items: Object.values(FACES).map(({ big, name, does }) => L("{e} **{n}:** {d}", "{e} **{n}:** {d}", "{e} **{n}:** {d}", { e: big, n: name, d: does })) };

export default {
  id: "faces",
  name: L("Two Faces", "Duas Caras", "Dos caras"),
  tagline: L("You hold two secret animals but can claim any power. Get caught lying and you lose one. Last one in wins.", "Você tem dois bichos secretos, mas pode dizer que tem qualquer poder. Se te pegarem na mentira, perde um.", "Tienes dos animales secretos, pero puedes decir que tienes cualquier poder. Si te descubren, pierdes uno."),
  min: 2,
  max: 6,
  best: [3, 6],
  minutes: 15,
  phones: true,
  vibes: ["bluff", "brain"],
  crowd: [],
  how: [
    L("You have two hidden faces. On your turn, use the power of any animal, whether you have it or not.", "Você tem duas caras escondidas. Na sua vez, use o poder de qualquer bicho, tendo ele ou não.", "Tienes dos caras ocultas. En tu turno, usa el poder de cualquier animal, lo tengas o no."),
    L("Anyone can say “that's a lie!”. Whoever's wrong turns one of their faces up and loses it.", "Qualquer pessoa pode dizer “mentira!”. Quem errar abre uma das suas caras e perde ela.", "Cualquiera puede decir “¡mentira!”. Quien se equivoque voltea una de sus caras y la pierde."),
    L("Pay 7 coins to take a face from anybody. Lose both and you're out. The last one left wins.", "Pague 7 moedas pra tirar uma cara de alguém. Sem nenhuma, você sai. Vence quem sobrar.", "Paga 7 monedas para quitarle una cara a alguien. Sin ninguna, quedas fuera. Gana quien quede al final."),
  ],
  options: [],

  setup({ players, rng }) {
    const s = { players, round: 0, scores: players.map(() => 0) };
    deal(s, rng);
    return s;
  },

  pending: () => [],
  waits(s) {
    if (s.phase === "react" || s.phase === "block") return judges(s).filter((seat) => !s.passed[seat]);
    return s.phase === "lose" ? [s.loser] : s.phase === "result" ? [] : [s.turn];
  },

  view(s, seat) {
    const me = seat != null && s.hands[seat].length ? seat : null;
    const mine = seat == null ? [] : [...s.hands[seat].map((card) => tile(card)), ...s.lost[seat].map((card) => tile(card, { dim: true }))];
    const hand = mine.length ? [{ t: "tiles", size: "m", label: me == null ? L("You're out", "Você saiu", "Quedaste fuera") : L("Your faces", "Suas caras", "Tus caras"), items: mine }] : [];
    const foot = [table(s), ...hand, guide];
    const news = s.news ? [{ t: "note", text: s.news }] : [];
    const claimed = () => {
      const { move, target, seat: by } = s.claim;
      return L("{a} {x}", "{a} {x}", "{a} {x}", { a: nameOf(s, by), x: L(MOVES[move].says.en, MOVES[move].says.pt, MOVES[move].says.es, { b: target == null ? "" : nameOf(s, target) }) });
    };
    switch (s.phase) {
      case "turn": {
        if (seat !== s.turn) return { blocks: [{ t: "turn", seat: s.turn }, ...news, ...foot] };
        if (s.draft) {
          return {
            sub: "who",
            blocks: [
              { t: "turn", seat },
              { t: "title", text: s.draft === "steal" ? L("Steal from who?", "Roubar de quem?", "¿A quién le robas?") : s.draft === "bite" ? L("Bite who?", "Picar quem?", "¿A quién muerdes?") : L("Unmask who?", "Desmascarar quem?", "¿A quién desenmascaras?") },
              { t: "pick", do: "target", by: seat, instant: true, options: others(s, seat).filter((one) => s.draft !== "steal" || s.coins[one]).map((one) => ({ value: one, seat: one, sub: L("🪙 {n}", "🪙 {n}", "🪙 {n}", { n: s.coins[one] }) })) },
              { t: "buttons", items: [{ label: L("Do something else", "Fazer outra coisa", "Hacer otra cosa"), do: { type: "back" }, by: seat, kind: "quiet" }] },
              ...foot,
            ],
          };
        }
        const can = (id) => (s.coins[seat] >= MUST ? id === "unmask" : s.coins[seat] >= (MOVES[id].cost ?? 0) && (id !== "steal" || others(s, seat).some((one) => s.coins[one])));
        const price = (move) => (move.cost ? L("Costs {n} coins.", "Custa {n} moedas.", "Cuesta {n} monedas.", { n: move.cost }) : move.sub);
        return {
          sub: "move",
          blocks: [
            { t: "turn", seat },
            ...news,
            ...hand,
            ...(s.coins[seat] >= MUST ? [{ t: "note", text: L("With {n} coins or more, you have to unmask someone.", "Com {n} moedas ou mais, você precisa desmascarar alguém.", "Con {n} monedas o más, tienes que desenmascarar a alguien.", { n: MUST }) }] : []),
            { t: "pick", do: "move", by: seat, instant: true, options: Object.keys(MOVES).filter(can).map((id) => ({ value: id, label: MOVES[id].label, ...(price(MOVES[id]) ? { sub: price(MOVES[id]) } : {}) })) },
            table(s), guide,
          ],
        };
      }
      case "react":
      case "block": {
        const blocking = s.phase === "block";
        const role = blocking ? s.block.role : s.claim.proven ? null : MOVES[s.claim.move].role;
        const waiting = judges(s).filter((one) => !s.passed[one]);
        const title = blocking
          ? L("{a} claims the {f} and stops {b}", "{a} diz que tem {f} e impede {b}", "{a} dice tener {f} y detiene a {b}", { a: nameOf(s, s.block.seat), b: nameOf(s, s.claim.seat), f: face(s.block.role) })
          : claimed();
        const asked = me != null && waiting.includes(me);
        const stops = asked && !blocking && canStop(s, me) ? MOVES[s.claim.move].stops : [];
        return {
          steady: true,
          blocks: [
            { t: "crown", seats: [blocking ? s.block.seat : s.claim.seat], plain: true },
            { t: "title", big: true, text: title },
            ...(s.claim.proven && !blocking ? news : []),
            asked
              ? { t: "buttons", items: [
                ...(role ? [{ label: L("That's a lie!", "Mentira!", "¡Mentira!"), do: { type: "lie" }, by: me, kind: "bad" }] : []),
                ...stops.map((kind) => ({ label: L("Stop it with the {f}", "Impedir com {f}", "Impedirlo con {f}", { f: face(kind) }), do: { type: "stop", value: kind }, by: me, kind: "plain" })),
                { label: L("Let it go", "Deixar passar", "Dejarlo pasar"), do: { type: "pass" }, by: me, kind: "good" },
              ] }
              : { t: "note", text: L("Waiting for {who}.", "Esperando {who}.", "Esperando a {who}.", { who: names(s, waiting) }) },
            ...foot,
          ],
        };
      }
      case "lose":
        return {
          blocks: [
            ...news,
            { t: "title", big: true, text: L("{who} loses a face", "{who} perde uma cara", "{who} pierde una cara", { who: nameOf(s, s.loser) }) },
            ...(seat === s.loser
              ? [{ t: "text", text: L("Tap the one you're giving up. Everyone will see it.", "Toque na que você vai perder. Todo mundo vai ver.", "Toca la que vas a perder. Todos la van a ver.") }, { t: "tiles", do: "drop", by: seat, values: [...s.hands[seat]], items: s.hands[seat].map((card) => tile(card)) }, table(s)]
              : foot),
          ],
        };
      case "swap": {
        const keep = s.hands[s.turn].length;
        if (seat !== s.turn) return { blocks: [{ t: "title", text: L("{who} is choosing new faces", "{who} está escolhendo caras novas", "{who} está eligiendo caras nuevas", { who: nameOf(s, s.turn) }) }, ...foot] };
        return {
          blocks: [
            { t: "title", text: keep === 1 ? L("Keep one", "Fique com uma", "Quédate con una") : L("Keep two", "Fique com duas", "Quédate con dos") },
            { t: "pick", do: "keep", by: seat, many: keep, options: [...s.hands[seat], ...s.drawn].map((card) => ({ value: card, label: face(kindOf(card)) })), confirm: L("Keep", "Ficar", "Quedármelas") },
            table(s), guide,
          ],
        };
      }
      case "result":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "confetti" },
            { t: "crown", seats: [s.winner] },
            { t: "title", big: true, text: L("{who} is the last face standing", "Só sobrou a cara de {who}", "Solo quedó en pie {who}", { who: nameOf(s, s.winner) }) },
            { t: "text", text: L("Still hidden: {x}.", "Ainda escondido: {x}.", "Seguía oculto: {x}.", { x: s.hands[s.winner].map((card) => FACES[kindOf(card)].big).join(" ") }) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Deal again", "Dar as cartas de novo", "Repartir de nuevo"), do: { type: "next" }, open: true, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat, rng }) {
    const { type, value } = action;
    switch (type) {
      case "move":
        if (MOVES[value].target) { s.draft = value; return; }
        s.news = null;
        if (value === "one") {
          s.coins[seat] += 1;
          s.news = L("{who} took 1 coin.", "{who} pegou 1 moeda.", "{who} tomó 1 moneda.", { who: nameOf(s, seat) });
          return nextTurn(s);
        }
        s.claim = { move: value, seat, target: null, proven: false };
        return ask(s, "react");
      case "back":
        s.draft = null;
        return;
      case "target": {
        const move = s.draft;
        Object.assign(s, { draft: null, news: null, claim: { move, seat, target: value, proven: false } });
        s.coins[seat] -= MOVES[move].cost ?? 0;
        if (move !== "unmask") return ask(s, "react");
        s.news = L("{a} paid 7 coins to unmask {b}.", "{a} pagou 7 moedas pra desmascarar {b}.", "{a} pagó 7 monedas para desenmascarar a {b}.", { a: nameOf(s, seat), b: nameOf(s, value) });
        return lose(s, value, "end");
      }
      // No go() here: several people answer at once, and every answer should count.
      case "pass":
        s.passed[seat] = true;
        if (judges(s).some((one) => !s.passed[one])) return;
        if (s.phase === "react") {
          s.news = L("{x}. Nobody objected.", "{x}. Ninguém reclamou.", "{x}. Nadie protestó.", { x: L("{a} {y}", "{a} {y}", "{a} {y}", { a: nameOf(s, s.claim.seat), y: L(MOVES[s.claim.move].says.en, MOVES[s.claim.move].says.pt, MOVES[s.claim.move].says.es, { b: s.claim.target == null ? "" : nameOf(s, s.claim.target) }) }) });
          return resolve(s);
        }
        s.news = L("{a} stopped {b}.", "{a} impediu {b}.", "{a} detuvo a {b}.", { a: nameOf(s, s.block.seat), b: nameOf(s, s.claim.seat) });
        return nextTurn(s);
      case "stop":
        s.block = { seat, role: value };
        return ask(s, "block");
      case "lie":
        return challenge(s, seat, rng);
      case "drop":
        s.hands[seat] = s.hands[seat].filter((card) => card !== value);
        s.lost[seat].push(value);
        s.news = L("{who} lost the {f}.", "{who} perdeu: {f}.", "{who} perdió: {f}.", { who: nameOf(s, seat), f: face(kindOf(value)) });
        return onward(s);
      case "keep": {
        const pool = [...s.hands[seat], ...s.drawn];
        s.hands[seat] = value;
        s.deck = shuffle([...s.deck, ...pool.filter((card) => !value.includes(card))], rng);
        s.drawn = [];
        return nextTurn(s);
      }
      case "next":
        return deal(s, rng);
    }
  },
};
