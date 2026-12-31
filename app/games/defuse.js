import { L, go, range, sample, shuffle } from "../kit.js";

const STRIKES = 3;
const SIZE = 5; // maze side
export const COLOR = {
  red: { one: L("red", "vermelho", "rojo"), many: L("red", "vermelhos", "rojos") },
  blue: { one: L("blue", "azul", "azul"), many: L("blue", "azuis", "azules") },
  yellow: { one: L("yellow", "amarelo", "amarillo"), many: L("yellow", "amarelos", "amarillos") },
  green: { one: L("green", "verde", "verde"), many: L("green", "verdes", "verdes") },
  white: { one: L("white", "branco", "blanco"), many: L("white", "brancos", "blancos") },
};
const HUES = Object.keys(COLOR);
const SIGNS = ["orbit", "tent", "curl", "waves", "target", "moon", "bolt", "fish", "key", "glass", "eye", "hook", "dots", "ladder", "shroom", "star"];
const NTH = [L("first", "primeiro", "primer"), L("second", "segundo", "segundo"), L("third", "terceiro", "tercer"), L("fourth", "quarto", "cuarto")];

const PARTS = {
  wires: L("Wires", "Fios", "Cables"),
  signs: L("Signs", "Símbolos", "Símbolos"),
  switches: L("Switches", "Alavancas", "Palancas"),
  button: L("Button", "Botão", "Botón"),
  maze: L("Maze", "Labirinto", "Laberinto"),
};
const LEVEL = { 1: ["wires", "signs", "switches"], 2: ["wires", "signs", "switches", "button"], 3: ["wires", "signs", "switches", "button", "maze"] };

// ---- Each part makes its own manual page and a bomb part that matches it. A new manual
// is written for every bomb, so nobody can learn it by heart.

// Wires: rules are read from the top, and the first one that fits decides.
const TESTS = {
  none: { ok: (w, c) => !w.includes(c), text: (c) => L("If there are no {c} wires", "Se não tiver fios {c}", "Si no hay cables {c}", { c: COLOR[c].many }) },
  many: { ok: (w, c) => w.filter((x) => x === c).length > 1, sure: true, text: (c) => L("If there is more than one {c} wire", "Se tiver mais de um fio {c}", "Si hay más de un cable {c}", { c: COLOR[c].one }) },
  single: { ok: (w, c) => w.filter((x) => x === c).length === 1, sure: true, text: (c) => L("If there is exactly one {c} wire", "Se tiver exatamente um fio {c}", "Si hay exactamente un cable {c}", { c: COLOR[c].one }) },
  last: { ok: (w, c) => w.at(-1) === c, sure: true, text: (c) => L("If the last wire is {c}", "Se o último fio for {c}", "Si el último cable es {c}", { c: COLOR[c].one }) },
  first: { ok: (w, c) => w[0] === c, sure: true, text: (c) => L("If the first wire is {c}", "Se o primeiro fio for {c}", "Si el primer cable es {c}", { c: COLOR[c].one }) },
};
const CUTS = {
  nth: { find: (w, n) => n, text: (n) => L("cut the {n} wire", "corte o {n} fio", "corta el {n} cable", { n: NTH[n] }) },
  end: { find: (w) => w.length - 1, text: () => L("cut the last wire", "corte o último fio", "corta el último cable") },
  lastOf: { find: (w, c) => w.lastIndexOf(c), text: (c) => L("cut the last {c} wire", "corte o último fio {c}", "corta el último cable {c}", { c: COLOR[c].one }) },
};
export const wireAnswer = (rules, wires) => {
  const rule = rules.find(({ test, color }) => !test || TESTS[test].ok(wires, color));
  return CUTS[rule.cut].find(wires, rule.with);
};
const ruleText = ({ test, color, cut, with: what }) => (test
  ? L("{if}, {then}.", "{if}, {then}.", "{if}, {then}.", { if: TESTS[test].text(color), then: CUTS[cut].text(what) })
  : L("If none of these fit, {then}.", "Se nada disso servir, {then}.", "Si nada de esto se cumple, {then}.", { then: CUTS[cut].text(what) }));

function makeWires(rng) {
  const colors = shuffle(HUES, rng);
  const tests = shuffle(Object.keys(TESTS), rng).slice(0, 4);
  const rules = tests.map((test, i) => {
    const color = colors[i];
    const cut = sample(TESTS[test].sure ? ["nth", "end", "lastOf"] : ["nth", "end"], rng);
    return { test, color, cut, with: cut === "nth" ? Math.floor(rng() * 4) : color };
  });
  rules.push({ cut: "nth", with: Math.floor(rng() * 4) });
  const wires = range(4 + Math.floor(rng() * 3)).map(() => sample(HUES, rng));
  return { page: { rules }, part: { wires, cut: [] } };
}

// Signs: four of them are on the bomb. Exactly one row of the manual has all four.
function makeSigns(rng) {
  for (;;) {
    const rows = range(4).map(() => shuffle(SIGNS, rng).slice(0, 6));
    const right = Math.floor(rng() * 4);
    const four = shuffle(rows[right], rng).slice(0, 4);
    if (rows.filter((row) => four.every((sign) => row.includes(sign))).length > 1) continue;
    return { page: { rows }, part: { signs: four, order: rows[right].filter((sign) => four.includes(sign)), lit: [] } };
  }
}

// Switches: a lamp colour picks the pattern; lots of batteries turn it upside down.
function makeSwitches(rng) {
  const lamps = shuffle(HUES, rng).slice(0, 4);
  const seen = new Set();
  const patterns = lamps.map((lamp) => {
    let on;
    do on = range(5).map(() => rng() < 0.5); while (seen.has(on.join()) || on.every((x) => x === on[0]));
    seen.add(on.join());
    return { lamp, on };
  });
  const lamp = sample(lamps, rng);
  const batteries = 1 + Math.floor(rng() * 4);
  const pattern = patterns.find((one) => one.lamp === lamp).on;
  return { page: { patterns }, part: { lamp, batteries, now: range(5).map(() => false), want: pattern.map((on) => (batteries > 2 ? !on : on)) } };
}

// Button: press it when the last digit of the clock is right.
function makeButton(rng) {
  const rows = shuffle(HUES, rng).slice(0, 4).map((color) => ({ color, odd: Math.floor(rng() * 10), even: Math.floor(rng() * 10) }));
  const { color, odd, even } = sample(rows, rng);
  const number = 1 + Math.floor(rng() * 9);
  return { page: { rows }, part: { color, number, digit: number % 2 ? odd : even } };
}

const DIRS = { up: { bit: 1, back: 4, move: -SIZE }, right: { bit: 2, back: 8, move: 1 }, down: { bit: 4, back: 1, move: SIZE }, left: { bit: 8, back: 2, move: -1 } };
const beside = (cell, dir) => {
  const next = cell + DIRS[dir].move;
  const sameRow = Math.floor(next / SIZE) === Math.floor(cell / SIZE);
  return next < 0 || next >= SIZE * SIZE || ((dir === "left" || dir === "right") && !sameRow) ? null : next;
};
export function carve(rng) {
  const open = Array(SIZE * SIZE).fill(0);
  const seen = new Set([0]);
  const trail = [0];
  while (trail.length) {
    const cell = trail.at(-1);
    const ways = Object.keys(DIRS).filter((dir) => beside(cell, dir) != null && !seen.has(beside(cell, dir)));
    if (!ways.length) { trail.pop(); continue; }
    const dir = sample(ways, rng);
    const next = beside(cell, dir);
    open[cell] |= DIRS[dir].bit;
    open[next] |= DIRS[dir].back;
    seen.add(next);
    trail.push(next);
  }
  return open;
}
export function route(open, from, to) {
  const queue = [[from]];
  const seen = new Set([from]);
  for (const path of queue) {
    const cell = path.at(-1);
    if (cell === to) return path;
    for (const [dir, { bit }] of Object.entries(DIRS)) {
      const next = beside(cell, dir);
      if (open[cell] & bit && !seen.has(next)) { seen.add(next); queue.push([...path, next]); }
    }
  }
  return null;
}
// Maze: the bomb hides its walls. The star says which map to use.
function makeMaze(rng) {
  const stars = shuffle(range(SIZE * SIZE), rng).slice(0, 3);
  const maps = stars.map((star) => ({ star, open: carve(rng) }));
  const right = sample(maps, rng);
  for (;;) {
    const [at, goal] = shuffle(range(SIZE * SIZE).filter((cell) => cell !== right.star), rng);
    if (route(right.open, at, goal).length >= 6) return { page: { maps }, part: { star: right.star, at, goal, open: right.open } };
  }
}
const MAKE = { wires: makeWires, signs: makeSigns, switches: makeSwitches, button: makeButton, maze: makeMaze };

// ---- What each side sees.

const wireItems = (wires, cut) => wires.map((color, i) => ({ color, name: COLOR[color].one, cut: cut.includes(i) }));

function partBlocks(part, by) {
  if (part.done) return [{ t: "note", text: L("✓ This part is safe.", "✓ Essa parte já está segura.", "✓ Esta parte ya es segura.") }];
  switch (part.kind) {
    case "wires":
      return [{ t: "text", text: L("Cut one wire.", "Corte um fio.", "Corta un cable.") }, { t: "wires", do: "cut", by, items: wireItems(part.wires, part.cut), values: range(part.wires.length).filter((i) => !part.cut.includes(i)) }];
    case "signs":
      return [{ t: "text", text: L("Press the four signs in the right order.", "Aperte os quatro símbolos na ordem certa.", "Presiona los cuatro símbolos en el orden correcto.") }, { t: "glyphs", do: "sign", by, rows: [part.signs.slice(0, 2), part.signs.slice(2)], lit: part.lit, values: part.signs.filter((sign) => !part.lit.includes(sign)) }];
    case "switches":
      return [
        { t: "text", text: L("The lamp is **{c}**. Batteries: **{n}**.", "A luz está **{c}**. Pilhas: **{n}**.", "La luz es **{c}**. Pilas: **{n}**.", { c: LAMP(part.lamp), n: part.batteries }) },
        { t: "switches", do: "flip", by, items: part.now, values: range(5) },
        { t: "buttons", items: [{ label: L("Set the switches", "Confirmar as alavancas", "Confirmar las palancas"), do: { type: "set" }, by, kind: "primary" }] },
      ];
    case "button":
      return [{ t: "text", text: L("Press it at exactly the right second.", "Aperte exatamente no segundo certo.", "Presiónalo en el segundo exacto.") }, { t: "big-button", do: "push", by, color: part.color, number: part.number, values: ["push"] }];
    case "maze":
      return [{ t: "text", text: L("Get the dot to the square. You can't see the walls.", "Leve a bolinha até o quadrado. Você não vê as paredes.", "Lleva la bolita hasta el cuadrado. No puedes ver las paredes.") }, { t: "maze", do: "move", by, size: SIZE, star: part.star, at: part.at, goal: part.goal, values: Object.keys(DIRS) }];
  }
}
// "Luz" is feminine in Portuguese, so the lamp needs its own forms.
const LAMP = (color) => ({ red: L("red", "vermelha", "roja"), blue: L("blue", "azul", "azul"), yellow: L("yellow", "amarela", "amarilla"), green: L("green", "verde", "verde"), white: L("white", "branca", "blanca") })[color];

function pageBlocks(kind, page) {
  switch (kind) {
    case "wires":
      return [{ t: "text", text: L("Read from the top. Follow the first line that fits, and only that one.", "Leia de cima pra baixo. Siga a primeira linha que servir, e só ela.", "Lee de arriba abajo. Sigue la primera línea que se cumpla, y solo esa.") }, { t: "path", items: page.rules.map(ruleText) }];
    case "signs":
      return [{ t: "text", text: L("Only one row has all four signs. Press them in the order they appear in that row, left to right.", "Só uma fileira tem os quatro símbolos. Aperte na ordem em que aparecem nela, da esquerda pra direita.", "Solo una fila tiene los cuatro símbolos. Presiónalos en el orden en que aparecen en ella, de izquierda a derecha.") }, { t: "glyphs", rows: page.rows }];
    case "switches":
      return [
        { t: "text", text: L("Find the lamp's color and copy the pattern. **More than two batteries? Flip every switch: up becomes down, down becomes up.**", "Ache a cor da luz e copie as alavancas. **Mais de duas pilhas? Inverta todas: as que estão pra cima vão pra baixo, as que estão pra baixo vão pra cima.**", "Busca el color de la luz y copia las palancas. **¿Más de dos pilas? Invierte todas: las que están arriba van abajo, las que están abajo van arriba.**") },
        ...page.patterns.map(({ lamp, on }) => ({ t: "switches", label: L("Lamp: {c}", "Luz: {c}", "Luz: {c}", { c: LAMP(lamp) }), items: on })),
      ];
    case "button":
      return [
        { t: "text", text: L("Press it when the **last digit of the clock** is:", "Aperte quando o **último dígito do relógio** for:", "Presiónalo cuando el **último dígito del reloj** sea:") },
        { t: "path", items: page.rows.map(({ color, odd, even }) => L("Is the button {c}? {o} if its number is odd, {e} if it's even.", "O botão é {c}? {o} se o número dele for ímpar, {e} se for par.", "¿El botón es {c}? {o} si su número es impar, {e} si es par.", { c: COLOR[color].one, o: odd, e: even })) },
      ];
    case "maze":
      return [{ t: "text", text: L("Find the map with the star in the same place. Moving into a wall is a mistake.", "Ache o mapa com a estrela no mesmo lugar. Bater numa parede conta como erro.", "Busca el mapa con la estrella en el mismo lugar. Chocar con una pared cuenta como error.") }, ...page.maps.map(({ star, open }, i) => ({ t: "maze", label: L("Map {n}", "Mapa {n}", "Mapa {n}", { n: i + 1 }), size: SIZE, star, open }))];
  }
}

function newBomb(s, rng) {
  s.round += 1;
  s.defuser = (s.round - 1) % s.players.length;
  s.parts = [];
  s.manual = {};
  for (const kind of shuffle(LEVEL[s.level], rng)) {
    const { page, part } = MAKE[kind](rng);
    s.parts.push({ kind, done: false, ...part });
    s.manual[kind] = page;
  }
  Object.assign(s, { strikes: 0, open: 0, page: {}, flash: null, moves: 0, left: null });
  go(s, "ready");
}

const experts = (s) => range(s.players.length).filter((seat) => seat !== s.defuser);
// With several experts, each gets some of the pages.
const pagesFor = (s, seat) => LEVEL[s.level].filter((_kind, i) => experts(s)[i % experts(s).length] === seat);

function strike(s) {
  s.strikes += 1;
  s.moves += 1;
  s.flash = "boom";
  if (s.strikes >= STRIKES) finish(s, false);
}
function solved(s, now) {
  const part = s.parts[s.open];
  part.done = true;
  s.moves += 1;
  s.flash = "confetti";
  if (s.parts.every((one) => one.done)) {
    s.left = Math.max(0, Math.round((s.endsAt - now) / 1000));
    return finish(s, true);
  }
  s.open = s.parts.findIndex((one) => !one.done);
}
function finish(s, safe) {
  s.safe = safe;
  if (safe) s.saved += 1;
  go(s, "end");
}

// The clock on the bomb rounds up. Allow for the moment a tap takes to arrive.
export const digitFits = (endsAt, now, digit) => [0, 1].some((lag) => Math.ceil((endsAt - now) / 1000 + lag) % 10 === digit);

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default {
  id: "defuse",
  name: L("Defuse It", "Desarme a Bomba", "Desactiva la bomba"),
  tagline: L("One person sees the bomb, the others see the manual. Talk it through before time runs out.", "Uma pessoa vê a bomba, as outras veem o manual. Conversem e desarmem antes que o tempo acabe.", "Una persona ve la bomba, las demás ven el manual. Hablen y desactívenla antes de que acabe el tiempo."),
  min: 2,
  max: 4,
  best: [2, 4],
  minutes: 10,
  phones: true,
  vibes: ["couples", "team", "brain", "loud"],
  crowd: ["family"],
  how: [
    L("One person sees a bomb. The others see the manual. Nobody can look at anyone else's phone.", "Uma pessoa vê a bomba. As outras veem o manual. Ninguém pode olhar o celular dos outros.", "Una persona ve la bomba. Las demás ven el manual. Nadie puede mirar el celular de los demás."),
    L("Describe what you see, find the right instructions, and defuse every part.", "Descrevam o que estão vendo, achem a instrução certa e desarmem cada parte.", "Describan lo que ven, encuentren la instrucción correcta y desactiven cada parte."),
    L("Three mistakes or no time left, and it goes off. Every bomb comes with a new manual.", "Com três erros ou sem tempo, ela explode. Cada bomba vem com um manual novo.", "Con tres errores o sin tiempo, explota. Cada bomba viene con un manual nuevo."),
  ],
  options: [
    {
      id: "level", label: L("The bomb", "A bomba", "La bomba"), default: 1,
      values: [
        { value: 1, label: L("Easy", "Fácil", "Fácil"), note: L("Three parts.", "Três partes.", "Tres partes.") },
        { value: 2, label: L("Medium", "Médio", "Medio"), note: L("Four parts, one of them about timing.", "Quatro partes, e uma depende do momento certo.", "Cuatro partes, y una depende del momento justo.") },
        { value: 3, label: L("Hard", "Difícil", "Difícil"), note: L("Five parts, including an invisible maze.", "Cinco partes, com um labirinto invisível.", "Cinco partes, con un laberinto invisible.") },
      ],
    },
    { id: "minutes", label: L("Time", "Tempo", "Tiempo"), default: 5, values: [3, 5, 8].map((n) => ({ value: n, label: L(`${n} min`, `${n} min`, `${n} min`) })) },
  ],

  setup({ players, options, rng }) {
    const s = { players, round: 0, saved: 0, level: options.level, minutes: options.minutes };
    newBomb(s, rng);
    return s;
  },

  pending: () => [],
  waits: (s) => (s.phase === "live" ? range(s.players.length).filter((seat) => seat === s.defuser || pagesFor(s, seat).length) : []),

  finale: (s) => [
    { t: "fx", kind: s.saved ? "confetti" : "none" },
    { t: "eyebrow", text: L("Still in one piece", "Todo mundo inteiro", "Siguen en una pieza") },
    { t: "title", big: true, text: s.saved === 1 ? L("1 bomb defused", "1 bomba desarmada", "1 bomba desactivada") : L("{n} bombs defused", "{n} bombas desarmadas", "{n} bombas desactivadas", { n: s.saved }) },
  ],

  view(s, seat) {
    const who = s.players[s.defuser].name;
    if (s.phase === "ready") {
      return {
        blocks: [
          { t: "eyebrow", text: L("Bomb {n}", "Bomba {n}", "Bomba {n}", { n: s.round }) },
          { t: "crown", seats: [s.defuser], plain: true },
          { t: "title", text: seat === s.defuser ? L("You get the bomb", "A bomba fica com você", "La bomba es para ti") : L("{who} gets the bomb", "A bomba fica com {who}", "La bomba es para {who}", { who }) },
          { t: "text", text: seat === s.defuser ? L("You'll see the bomb, but not how to stop it. Describe everything.", "Você vai ver a bomba, mas não como desarmar. Descreva tudo.", "Vas a ver la bomba, pero no cómo desactivarla. Describe todo.") : L("You'll see the manual, but not the bomb. Ask a lot of questions.", "Você vai ver o manual, mas não a bomba. Pergunte bastante.", "Vas a ver el manual, pero no la bomba. Pregunta mucho.") },
          { t: "note", text: L("Sit so you can't see each other's phones.", "Sentem de um jeito que ninguém veja o celular dos outros.", "Siéntense de modo que nadie vea el celular de los demás.") },
          { t: "buttons", items: [{ label: L("Start the clock", "Ligar o cronômetro", "Iniciar el cronómetro"), do: { type: "start" }, open: true, kind: "primary" }] },
        ],
      };
    }
    if (s.phase === "end") {
      return {
        tone: "color",
        blocks: [
          { t: "fx", kind: s.safe ? "confetti" : "boom" },
          { t: "title", big: true, text: s.safe ? L("Defused!", "Desarmada!", "¡Desactivada!") : L("Boom.", "Bum.", "Bum.") },
          { t: "text", text: s.safe ? L("With {t} to spare.", "Com {t} de sobra.", "Con {t} de sobra.", { t: clock(s.left) }) : s.strikes >= STRIKES ? L("Three mistakes. It was such a nice living room.", "Três erros. Era uma sala tão bonita.", "Tres errores. Era una sala tan bonita.") : L("Out of time. So close, probably.", "Acabou o tempo. Faltou pouco. Provavelmente.", "Se acabó el tiempo. Faltó poco. Probablemente.") },
          { t: "path", items: s.parts.map((part) => L("{done} {name}", "{done} {name}", "{done} {name}", { done: part.done ? "✓" : "✕", name: PARTS[part.kind] })) },
          { t: "buttons", items: [{ label: L("Swap roles, new bomb", "Trocar papéis, nova bomba", "Cambiar roles, nueva bomba"), do: { type: "next" }, open: true, kind: "primary" }] },
        ],
      };
    }
    // Seat null is a shared screen, and here nothing may be shared.
    if (seat == null) return { blocks: [{ t: "title", text: L("Everyone needs their own phone for this part.", "Nessa parte, cada um precisa do próprio celular.", "En esta parte, cada quien necesita su propio celular.") }, { t: "text", text: L("If someone lost their connection, wait for them or end the game from the menu.", "Se alguém perdeu a conexão, esperem ou encerrem o jogo pelo menu.", "Si alguien perdió la conexión, esperen o terminen el juego desde el menú.") }] };
    const top = [
      { t: "timer", endsAt: s.endsAt, total: s.minutes * 60, do: "timeup", open: true },
      { t: "hearts", n: STRIKES - s.strikes, of: STRIKES, text: seat === s.defuser ? L("The bomb", "A bomba", "La bomba") : L("The manual", "O manual", "El manual") },
    ];
    const tabs = (kinds, now, done) => ({ t: "pick", do: "open", by: seat, instant: true, layout: "tabs", options: kinds.map((kind) => ({ value: kind, label: PARTS[kind], kind: kind === now ? "now" : done?.(kind) ? "done" : undefined })) });
    if (seat === s.defuser) {
      const part = s.parts[s.open];
      return {
        steady: true, sub: `${s.open}-${s.moves}`,
        blocks: [...top, ...(s.flash ? [{ t: "fx", kind: s.flash === "confetti" ? "win" : s.flash }] : []), tabs(s.parts.map((one) => one.kind), part.kind, (kind) => s.parts.find((one) => one.kind === kind).done), ...partBlocks(part, seat)],
      };
    }
    const kinds = pagesFor(s, seat);
    if (!kinds.length) return { steady: true, blocks: [...top, { t: "title", text: L("The others have the pages. Keep them calm.", "As páginas estão com os outros. Não deixe ninguém entrar em pânico.", "Las páginas las tienen los demás. No dejes que nadie entre en pánico.") }] };
    const now = s.page[seat] ?? kinds[0];
    return { steady: true, sub: `page-${now}`, blocks: [...top, ...(kinds.length > 1 ? [tabs(kinds, now)] : []), ...pageBlocks(now, s.manual[now])] };
  },

  act(s, action, { seat, rng, now }) {
    const part = s.parts[s.open];
    const { type, value } = action;
    switch (type) {
      case "start":
        s.endsAt = now + s.minutes * 60000;
        return go(s, "live");
      case "next":
        return newBomb(s, rng);
      case "timeup":
        if (now >= s.endsAt - 1500) finish(s, false);
        return;
      case "open":
        if (seat !== s.defuser) s.page[seat] = value;
        else {
          s.open = s.parts.findIndex((one) => one.kind === value);
          s.flash = null;
        }
        return;
      case "cut":
        part.cut.push(value);
        return value === wireAnswer(s.manual.wires.rules, part.wires) ? solved(s, now) : strike(s);
      case "sign":
        if (value !== part.order[part.lit.length]) return strike(s);
        part.lit.push(value);
        s.flash = null;
        if (part.lit.length === part.order.length) solved(s, now);
        return;
      case "flip":
        part.now[value] = !part.now[value];
        return;
      case "set":
        return part.now.every((on, i) => on === part.want[i]) ? solved(s, now) : strike(s);
      case "push":
        return digitFits(s.endsAt, now, part.digit) ? solved(s, now) : strike(s);
      case "move":
        if (!(part.open[part.at] & DIRS[value].bit)) return strike(s);
        part.at = beside(part.at, value);
        s.flash = null;
        if (part.at === part.goal) solved(s, now);
    }
  },
};
