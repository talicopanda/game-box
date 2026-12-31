import { L, draw, go, levelName, missing, range } from "../kit.js";

const CHANCES = 2;
const everyone = (s) => range(s.players.length);
// Clue 0 goes to the first player, 1 to the second, and so on. The order matters: cases are
// written so that clues that belong together end up in different hands.
export const cluesOf = (s, seat) => s.item.clues.filter((_clue, i) => i % s.players.length === (seat + s.round) % s.players.length);
const file = (s, seat) => cluesOf(s, seat).map((clue) => ({ t: "card", label: clue.kind, text: clue.text }));

function newCase(s) {
  s.item = draw(s);
  Object.assign(s, { seen: {}, out: [], hinted: false });
  go(s, "scene");
}

export default {
  id: "cold",
  name: L("Cold Case", "Arquivo Morto", "Caso sin resolver"),
  tagline: L("You're all detectives, each with different evidence. Describe it, compare it and name the culprit together.", "Todo mundo é detetive, cada um com provas diferentes. Contem, comparem e descubram juntos quem foi.", "Todos son detectives, cada quien con pruebas distintas. Cuenten, comparen y descubran juntos quién fue."),
  min: 2,
  max: 6,
  best: [2, 4],
  minutes: 10,
  passes: true,
  vibes: ["couples", "brain", "team"],
  crowd: ["family", "new"],
  content: "cold.json",
  how: [
    L("Read the case together. Then everyone privately gets some of the evidence.", "Leiam o caso juntos. Depois, cada um recebe uma parte das provas em segredo.", "Lean el caso juntos. Después, cada quien recibe en secreto una parte de las pruebas."),
    L("Describe what you've got out loud, but don't show it. Nobody here is lying.", "Contem o que vocês têm em voz alta, mas sem mostrar. Aqui ninguém mente.", "Cuenten en voz alta lo que tienen, pero sin mostrarlo. Aquí nadie miente."),
    L("Rule people out until one is left. You get two accusations.", "Eliminem suspeitos até sobrar um. Vocês têm duas acusações.", "Descarten sospechosos hasta que quede uno. Tienen dos acusaciones."),
  ],
  options: [{ id: "levels", type: "levels", label: L("Difficulty", "Dificuldade", "Dificultad"), default: null }],

  setup({ players, deck }) {
    const s = { players, deck, pos: 0, round: 0, solved: 0 };
    newCase(s);
    return s;
  },

  pending: (s) => (s.phase === "deal" ? missing(s.seen, everyone(s)) : []),
  secret: (s, seat) => (s.phase === "solve" ? file(s, seat) : null),
  aside: (s) => [{ t: "eyebrow", text: s.item.title }, { t: "text", text: s.item.scene }],

  finale: (s) => [
    { t: "fx", kind: s.solved ? "confetti" : "none" },
    { t: "eyebrow", text: L("Back to the archive", "De volta ao arquivo", "De vuelta al archivo") },
    { t: "title", big: true, text: s.solved === 1 ? L("1 case solved", "1 caso resolvido", "1 caso resuelto") : L("{n} cases solved", "{n} casos resolvidos", "{n} casos resueltos", { n: s.solved }) },
  ],

  view(s, seat) {
    const { item } = s;
    switch (s.phase) {
      case "scene":
        return {
          blocks: [
            { t: "eyebrow", text: L("Read this out loud · {d}", "Leia em voz alta · {d}", "Lee esto en voz alta · {d}", { d: levelName(item) }) },
            { t: "title", big: true, text: item.title },
            { t: "text", text: item.scene },
            { t: "card", text: item.question, big: true },
            { t: "buttons", items: [
              { label: L("Hand out the evidence", "Distribuir as provas", "Repartir las pruebas"), do: { type: "deal" }, kind: "primary" },
              { label: L("Different case", "Outro caso", "Otro caso"), do: { type: "swap" }, kind: "quiet" },
            ] },
          ],
        };
      case "deal":
        return {
          blocks: [
            { t: "eyebrow", text: L("Your evidence, {who}", "Suas provas, {who}", "Tus pruebas, {who}", { who: s.players[seat].name }) },
            ...file(s, seat),
            { t: "note", text: L("Describe it all, but don't show it. You can look again later.", "Conte tudo, mas sem mostrar. Dá pra ver de novo depois.", "Cuéntalo todo, pero sin mostrarlo. Puedes volver a verlo después.") },
            { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary" }] },
          ],
        };
      case "solve":
        return {
          blocks: [
            { t: "hearts", n: CHANCES - s.out.length, of: CHANCES, text: L("Accusations", "Acusações", "Acusaciones") },
            { t: "title", text: item.question },
            ...(s.out.length ? [{ t: "note", text: L("It wasn't **{who}**. Think again.", "Não foi **{who}**. Pensem de novo.", "No fue **{who}**. Piénsenlo otra vez.", { who: item.suspects[s.out.at(-1)].name }) }] : []),
            ...(s.hinted ? [{ t: "note", text: item.hint }] : []),
            { t: "pick", do: "accuse", layout: "list", options: item.suspects.map((one, value) => ({ value, label: one.name, sub: one.about })).filter(({ value }) => !s.out.includes(value)), confirm: L("We accuse", "Acusar", "Acusar") },
            ...(s.hinted ? [] : [{ t: "buttons", items: [{ label: L("We're stuck, give us a hint", "Travamos, queremos uma dica", "Nos trabamos, danos una pista"), do: { type: "hint" }, kind: "quiet" }] }]),
            { t: "rules", title: L("The case again", "Rever o caso", "Ver el caso otra vez"), items: [item.scene] },
          ],
        };
      case "result":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.won ? "confetti" : "boom" },
            { t: "eyebrow", text: !s.won ? L("They got away with it", "Dessa vez, escapou", "Esta vez se escapó") : s.out.length ? L("Got there in the end", "Demorou, mas foi", "Costó, pero salió") : s.hinted ? L("Solved with a little help", "Resolvido com uma ajudinha", "Resuelto con un poco de ayuda") : L("Flawless detective work", "Trabalho impecável", "Trabajo impecable") },
            { t: "title", big: true, text: item.suspects[item.culprit].name },
            { t: "card", label: L("What happened", "O que aconteceu", "Qué pasó"), text: item.solution },
            { t: "buttons", items: [{ label: L("Next case", "Próximo caso", "Siguiente caso"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat }) {
    switch (action.type) {
      case "swap":
        return newCase(s);
      case "deal":
        return go(s, "deal");
      case "seen":
        s.seen[seat] = true;
        if (!missing(s.seen, everyone(s)).length) go(s, "solve");
        return;
      case "hint":
        s.hinted = true;
        return go(s, "solve");
      case "accuse":
        s.won = action.value === s.item.culprit;
        if (s.won) s.solved += 1;
        else s.out.push(action.value);
        return go(s, s.won || s.out.length >= CHANCES ? "result" : "solve");
      case "next":
        s.round += 1;
        return newCase(s);
    }
  },
};
