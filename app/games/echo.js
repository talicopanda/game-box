import { L, aloudOption, draw, go, missing, range } from "../kit.js";
import { plain } from "./fibs.js";

const everyone = (s) => range(s.players.length);
const writers = (s) => everyone(s).filter((seat) => seat !== s.guesser);
// With three people there are only two writers, so they write two clues each.
const each = (s) => (s.players.length === 3 ? 2 : 1);
const root = (text) => plain(text).replace(/s$/, "");

function newWord(s) {
  s.round += 1;
  s.guesser = (s.guesser + 1) % s.players.length;
  s.item = draw(s);
  ask(s);
}

// `said` is about this word, so switching later can't change how it is shown.
function ask(s) {
  Object.assign(s, { said: s.aloud, seen: {}, sheets: {}, clues: [], out: [], how: null });
  go(s, s.aloud ? "see" : "write");
}

// Clues that match another one, or give away the word itself, start crossed out.
export function echoes(clues, word) {
  const roots = clues.map(({ text }) => root(text));
  const banned = Object.values(word).map(root);
  return range(clues.length).filter((i) => banned.includes(roots[i]) || roots.some((other, j) => j !== i && other === roots[i]));
}

function compare(s) {
  s.clues = writers(s).flatMap((seat) => [s.sheets[seat]].flat().map((text) => ({ seat, text })));
  s.out = echoes(s.clues, s.item.word);
  go(s, "check");
}

// The last writer checks the clues: on a shared phone, they are already holding it.
const checker = (s) => writers(s).at(-1);
const word = (s) => ({ t: "card", label: L("The word", "A palavra", "La palabra"), text: s.item.word, big: true });
const kept = (s) => s.clues.filter((_clue, i) => !s.out.includes(i));
const guesserName = (s) => s.players[s.guesser].name;
const progress = (s) => ({ t: "eyebrow", text: L("{a} right · words left: {b}", "Acertos: {a} · palavras restantes: {b}", "Aciertos: {a} · palabras restantes: {b}", { a: s.won, b: s.total - s.used }) });
const written = (s) => ({ t: "rules", open: true, title: L("The clues", "As dicas", "Las pistas"), items: s.clues.map(({ seat: one, text }, i) => (s.out.includes(i) ? L("✕ {t} ({who})", "✕ {t} ({who})", "✕ {t} ({who})", { t: text, who: s.players[one].name }) : L("✓ {t} ({who})", "✓ {t} ({who})", "✓ {t} ({who})", { t: text, who: s.players[one].name }))) });
const crossable = (s) => ({
  t: "pick", instant: true, do: "strike", hint: L("If two clues are the same idea, tap both to cross them out.", "Se duas dicas tiverem a mesma ideia, toque nas duas para riscar.", "Si dos pistas son la misma idea, toca las dos para tacharlas."),
  options: s.clues.map(({ seat, text }, i) => { const out = s.out.includes(i); return { value: `${i}:${out ? 0 : 1}`, seat, note: text, sub: out ? L("Crossed out", "Riscada", "Tachada") : L("Counts", "Vale", "Cuenta"), ...(out ? { kind: "struck" } : {}) }; }),
});

export default {
  id: "echo",
  name: L("No Echo", "Sem Eco", "Sin eco"),
  tagline: L("Everyone writes one secret clue for the guesser. Matching clues cancel out, so be helpful but not obvious.", "Todos escrevem uma dica secreta para quem vai adivinhar. Dicas iguais se anulam, então evite o óbvio.", "Todos escriben una pista secreta para quien adivina. Las pistas iguales se anulan, así que evita lo obvio."),
  min: 3,
  max: 10,
  best: [4, 7],
  minutes: 15,
  passes: true,
  vibes: ["team", "brain"],
  crowd: ["family", "new"],
  content: "field.json",
  how: [
    L("One person guesses. Everyone else sees the word and secretly writes a one-word clue.", "Uma pessoa adivinha. Os outros veem a palavra e escrevem em segredo uma dica de uma palavra só.", "Una persona adivina. Los demás ven la palabra y escriben en secreto una pista de una sola palabra."),
    L("Identical clues are removed before the guesser sees them, so avoid the obvious ones.", "Dicas iguais são eliminadas antes que quem adivinha as veja. Por isso, evite as óbvias.", "Las pistas iguales se eliminan antes de que las vea quien adivina. Por eso, evita las obvias."),
    L("Right is a point for everybody. Wrong costs you an extra word, so passing is fine.", "Se acertar, é um ponto para todos. Se errar, vocês perdem mais uma palavra. Por isso, é permitido passar.", "Si acierta, es un punto para todos. Si falla, pierden una palabra más. Por eso, se permite pasar."),
  ],
  aloud: (s) => { if (["write", "check", "see", "paper"].includes(s.phase)) ask(s); },
  options: [
    aloudOption(L("No typing: everyone sees the word, then writes their clue on paper or a napkin.", "Sem digitar: todo mundo vê a palavra e escreve a dica num papel ou guardanapo.", "Sin teclear: todos ven la palabra y escriben su pista en un papel o una servilleta.")),
    { id: "total", label: L("Words", "Palavras", "Palabras"), default: 8, values: [5, 8, 13].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
  ],

  setup({ players, options, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, total: options.total, used: 0, won: 0, aloud: options.aloud, guesser: Math.floor(rng() * players.length) };
    newWord(s);
    return s;
  },

  pending: (s) => (s.phase === "write" ? missing(s.sheets, writers(s)) : s.phase === "see" ? missing(s.seen, writers(s)) : s.phase === "check" ? [checker(s)] : []),
  secret: (s, seat) => (["guess", "paper"].includes(s.phase) && seat !== s.guesser ? [word(s)] : null),

  // The guesser and the shared screen never get the word or an unchecked clue.
  aside(s, seat) {
    if (seat == null || seat === s.guesser) {
      return [
        progress(s),
        { t: "crown", seats: [s.guesser], plain: true },
        { t: "title", big: true, text: L("{who} is guessing", "{who} vai adivinhar", "Adivina {who}", { who: guesserName(s) }) },
        { t: "text", text: s.phase === "check" ? L("The clues are being compared. Don't look.", "As dicas estão sendo comparadas. Não olhe.", "Están comparando las pistas. No mires.") : L("Everyone else is thinking of a clue. Don't look.", "Os outros estão pensando em uma dica. Não olhe.", "Los demás están pensando en una pista. No mires.") },
      ];
    }
    return [progress(s), word(s), ...(s.phase === "check" ? [written(s)] : [])];
  },

  finale(s) {
    if (!s.used) return [{ t: "title", big: true, text: L("Not a word was guessed", "Nenhuma palavra dessa vez", "Ninguna palabra esta vez") }];
    const share = s.won / s.used;
    return [
      { t: "fx", kind: share >= 0.5 ? "confetti" : "win" },
      { t: "eyebrow", text: share === 1 ? L("Not a single miss", "Nenhum erro", "Ni un solo error") : share >= 0.7 ? L("Very good", "Muito bom", "Muy bien") : share >= 0.4 ? L("Good", "Bom", "Bien") : L("Keep trying", "Continuem tentando", "Sigan intentando") },
      { t: "title", big: true, text: L("{a} out of {b}", "{a} de {b}", "{a} de {b}", { a: s.won, b: s.used }) },
    ];
  },

  view(s, seat) {
    const who = guesserName(s);
    switch (s.phase) {
      case "write":
        return {
          blocks: [
            { t: "eyebrow", text: L("Help {who} guess it", "Ajude {who} a adivinhar", "Ayuda a {who} a adivinar", { who }) },
            word(s),
            { t: "input", do: "clue", max: 24, ...(each(s) === 2 ? { lines: 2, placeholder: [L("One word", "Uma palavra", "Una palabra"), L("Another one", "Mais uma", "Otra más")] } : { placeholder: L("One word", "Uma palavra", "Una palabra") }), confirm: L("Lock it in", "Confirmar", "Confirmar") },
          ],
        };
      case "see":
        return {
          blocks: [
            { t: "eyebrow", text: L("Help {who} guess it", "Ajude {who} a adivinhar", "Ayuda a {who} a adivinar", { who }) },
            { t: "secret", label: L("The word", "A palavra", "La palabra"), text: s.item.word, sub: each(s) === 2 ? L("Write two one-word clues on paper.", "Escreva num papel duas dicas de uma palavra só.", "Escribe en un papel dos pistas de una sola palabra.") : L("Write a one-word clue on paper.", "Escreva num papel uma dica de uma palavra só.", "Escribe en un papel una pista de una sola palabra.") },
            { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary", peek: true }] },
          ],
        };
      case "check":
        return {
          steady: true,
          blocks: [
            word(s),
            crossable(s),
            { t: "buttons", items: [{ label: L("Show {who} the rest", "Mostrar o resto para {who}", "Mostrarle el resto a {who}", { who }), do: { type: "show" }, kind: "primary" }] },
          ],
        };
      case "paper":
      case "guess": {
        const clues = kept(s);
        // Everyone but the guesser knows the word, so any of them can say how it went.
        const by = seat == null ? {} : { by: seat };
        const judge = seat == null || seat !== s.guesser;
        const last = s.total - s.used === 1;
        return {
          blocks: [
            progress(s),
            { t: "title", big: true, text: L("{who}, what's the word?", "{who}, qual é a palavra?", "{who}, ¿cuál es la palabra?", { who }) },
            ...(s.phase === "paper"
              ? [{ t: "text", text: L("First, {who} looks away. Compare your clues, put the matching ones aside, and show the rest.", "Primeiro, {who} olha para o outro lado. Comparem as dicas, tirem as iguais e mostrem as que sobrarem.", "Primero, {who} mira a otro lado. Comparen las pistas, quiten las iguales y muestren el resto.", { who }) }]
              : clues.length ? [{ t: "chips", big: true, items: clues.map(({ text }) => text) }] : [{ t: "text", text: L("Every clue canceled out. Take a guess, or pass.", "Todas as dicas se anularam. Arrisque um palpite ou passe.", "Todas las pistas se anularon. Arriesga una respuesta o pasa.") }]),
            ...(s.out.length && clues.length ? [{ t: "note", text: L("Crossed out: {n}", "Riscadas: {n}", "Tachadas: {n}", { n: s.out.length }) }] : []),
            { t: "text", text: L("Say it out loud. One guess only.", "Fale em voz alta. É um palpite só.", "Dilo en voz alta. Solo hay un intento.") },
            { t: "buttons", items: judge ? [
              { label: L("Got it!", "Acertou!", "¡Acertó!"), do: { type: "end", value: "got" }, ...by, kind: "good" },
              { label: last ? L("Wrong", "Errou", "Falló") : L("Wrong, lose an extra word", "Errou, perde mais uma palavra", "Falló, pierden otra palabra"), do: { type: "end", value: "wrong" }, ...by, kind: "bad" },
              { label: L("Pass", "Passou", "Pasó"), do: { type: "end", value: "pass" }, ...by, kind: "quiet" },
            ] : [{ label: L("I'll pass", "Passo", "Paso"), do: { type: "end", value: "pass" }, ...by, kind: "quiet" }] },
          ],
        };
      }
      case "result": {
        const got = s.how === "got";
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: got ? "confetti" : "boom" },
            { t: "eyebrow", text: got ? L("{who} got it", "{who} acertou", "{who} acertó", { who }) : s.how === "pass" ? L("{who} passed", "{who} passou", "{who} pasó", { who }) : L("Not quite", "Não foi dessa vez", "Esta vez no") },
            word(s),
            ...(s.clues.length ? [written(s)] : []),
            progress(s),
            { t: "buttons", items: [{ label: s.used < s.total ? L("Next word", "Próxima palavra", "Siguiente palabra") : L("See the result", "Ver o resultado", "Ver el resultado"), do: { type: "next" }, open: true, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat }) {
    const { type, value } = action;
    switch (type) {
      case "clue":
        s.sheets[seat] = value;
        if (!missing(s.sheets, writers(s)).length) compare(s);
        return;
      case "seen":
        s.seen[seat] = true;
        if (!missing(s.seen, writers(s)).length) go(s, "paper");
        return;
      // No go() here: the checker may cross out several in a row.
      case "strike": {
        const [i, out] = value.split(":").map(Number);
        s.out = out ? [...s.out, i] : s.out.filter((other) => other !== i);
        return;
      }
      case "show":
        return go(s, "guess");
      case "end":
        s.how = value;
        s.won += value === "got" ? 1 : 0;
        s.used = Math.min(s.total, s.used + (value === "wrong" ? 2 : 1));
        return go(s, "result");
      case "next":
        if (s.used < s.total) return newWord(s);
        s.over = true;
        s.step += 1;
    }
  },
};
