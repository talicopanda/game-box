import { L, go, range, sample, shuffle } from "../kit.js";

const PER_STAGE = 4;

function newPlan(s, rng) {
  s.round += 1;
  s.menu = s.stages.map((stage) => {
    const pool = s.ideas.filter((item) => item.category === stage.id && (!item.at || item.at === s.at));
    const unused = pool.filter((item) => !s.used.includes(item.id));
    const picks = shuffle(unused.length >= PER_STAGE ? unused : pool, rng).slice(0, PER_STAGE);
    s.used.push(...picks.map((item) => item.id));
    return picks;
  });
  s.picks = [[], []];
  s.plan = [];
  go(s, "choose");
}

const shared = (s, stage) => s.picks[0][stage].filter((id) => s.picks[1][stage].includes(id));
const idea = (s, stage, id) => s.menu[stage].find((item) => item.id === id).idea;

// Agreements lock in by themselves; if you overlapped twice, the box chooses.
function openStage(s, rng) {
  const stage = s.plan.length;
  if (stage === s.stages.length) return go(s, "plan");
  const both = shared(s, stage);
  s.locked = both.length ? sample(both, rng) : null;
  go(s, "stage");
}

const planBlock = (s) => ({ t: "path", items: s.plan.map((id, i) => L("{s}: {i}", "{s}: {i}", "{s}: {i}", { s: s.stages[i].name, i: idea(s, i, id) })) });

export default {
  id: "date",
  name: L("Date Night Draft", "Rolê a Dois", "Plan de dos"),
  tagline: L("You each pick date ideas in secret, step by step. Where you overlap becomes your plan.", "Cada um escolhe ideias de encontro em segredo, etapa por etapa. O que coincidir vira o plano de vocês.", "Cada quien elige ideas para una cita en secreto, paso a paso. Donde coincidan, ese es el plan."),
  min: 2,
  max: 2,
  best: [2, 2],
  minutes: 5,
  passes: true,
  vibes: ["couples"],
  crowd: [],
  content: "date.json",
  how: [
    L("For each part of the evening you get four ideas. Secretly pick the two you like most.", "Cada parte da noite tem quatro ideias. Escolha em segredo as duas de que você mais gosta.", "Cada parte de la noche tiene cuatro ideas. Elige en secreto las dos que más te gusten."),
    L("Where you agree, it's decided. Where you don't, argue for your idea or flip a coin.", "O que coincidir está decidido. No resto, cada um defende a sua ideia ou a moeda decide.", "Donde coincidan, queda decidido. En lo demás, defiendan su idea o que decida la moneda."),
    L("You end up with an actual plan. Pick a day before you put the phone away.", "No fim, vocês têm um plano de verdade. Marquem o dia antes de guardar o celular.", "Al final tienen un plan de verdad. Pongan fecha antes de guardar el celular."),
  ],
  options: [{
    id: "at", label: L("Tonight we're", "A ideia é", "La idea es"), default: "out",
    values: [{ value: "out", label: L("Going out", "Sair", "Salir") }, { value: "in", label: L("Staying in", "Ficar em casa", "Quedarse en casa") }],
  }],

  setup({ players, options, content, rng }) {
    const s = { players, round: 0, at: options.at, stages: content.categories.map(({ id, name }) => ({ id, name })), ideas: content.items, used: [] };
    newPlan(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "choose" ? [0, 1].filter((seat) => s.picks[seat].length < s.stages.length) : []),

  finale: (s) => [
    { t: "eyebrow", text: L("Your plan", "O plano de vocês", "Su plan") },
    { t: "title", big: true, text: s.plan.length ? L("It's a date", "Encontro marcado", "Cita confirmada") : L("Another time, then", "Fica para a próxima", "Otra vez será") },
    ...(s.plan.length ? [planBlock(s)] : []),
  ],

  view(s, seat) {
    switch (s.phase) {
      case "choose": {
        const stage = s.picks[seat].length;
        return {
          sub: String(stage),
          blocks: [
            { t: "eyebrow", text: L("Part {a} of {b}", "Parte {a} de {b}", "Parte {a} de {b}", { a: stage + 1, b: s.stages.length }) },
            { t: "title", text: s.stages[stage].name },
            { t: "pick", do: "pick", many: 2, layout: "list", hint: L("Pick two.", "Escolha duas.", "Elige dos."), options: s.menu[stage].map((item) => ({ value: item.id, label: item.idea })), confirm: L("These two", "Essas duas", "Estas dos") },
          ],
        };
      }
      case "stage": {
        const stage = s.plan.length;
        const name = s.stages[stage].name;
        if (s.locked) {
          return {
            tone: "color",
            blocks: [
              { t: "fx", kind: "tap" },
              { t: "eyebrow", text: name },
              { t: "title", big: true, text: L("You both picked", "Nisso vocês concordam", "En esto coinciden") },
              { t: "card", text: idea(s, stage, s.locked), big: true },
              { t: "buttons", items: [{ label: L("Lock it in", "Confirmar", "Confirmar"), do: { type: "keep" }, kind: "primary" }] },
            ],
          };
        }
        return {
          blocks: [
            { t: "eyebrow", text: name },
            { t: "title", text: L("Nothing in common. Twenty seconds each to argue for your idea.", "Nada em comum. Vinte segundos para cada um defender a sua ideia.", "Nada en común. Veinte segundos para que cada quien defienda su idea.") },
            { t: "pick", do: "settle", layout: "list", confirm: L("We agree on this", "Escolhemos esta", "Nos quedamos con esta"), options: s.menu[stage].map((item) => ({ value: item.id, label: item.idea, sub: s.players[s.picks[0][stage].includes(item.id) ? 0 : 1].name })) },
            { t: "buttons", items: [{ label: L("Flip a coin", "Tirar cara ou coroa", "Lanzar una moneda"), do: { type: "flip" }, kind: "quiet" }] },
          ],
        };
      }
      case "plan":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "confetti" },
            { t: "title", big: true, text: L("It's a date", "Encontro marcado", "Cita confirmada") },
            planBlock(s),
            { t: "text", text: L("Now open your calendars. When?", "Agora abram a agenda. Quando vai ser?", "Ahora abran la agenda. ¿Cuándo?") },
            { t: "buttons", items: [{ label: L("Draft another", "Montar outro", "Armar otro"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat, rng }) {
    const settle = (id) => { s.plan.push(id); openStage(s, rng); };
    switch (action.type) {
      case "pick":
        s.picks[seat].push(action.value);
        if (s.picks.every((list) => list.length === s.stages.length)) openStage(s, rng);
        return;
      case "keep":
        return settle(s.locked);
      case "settle":
        return settle(action.value);
      case "flip":
        return settle(sample(s.menu[s.plan.length], rng).id);
      case "next":
        return newPlan(s, rng);
    }
  },
};
