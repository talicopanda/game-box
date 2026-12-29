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

const planBlock = (s) => ({ t: "path", items: s.plan.map((id, i) => L("{s}: {i}", "{s}: {i}", { s: s.stages[i].name, i: idea(s, i, id) })) });

export default {
  id: "date",
  name: L("Date Night Draft", "Rolê a Dois"),
  tagline: L("Choose in secret. Whatever overlaps is your next date.", "Escolham em segredo. O que coincidir vira o próximo encontro."),
  min: 2,
  max: 2,
  best: [2, 2],
  minutes: 5,
  vibes: ["couples"],
  content: "date.json",
  how: [
    L("For each part of the evening you get four ideas. Secretly pick the two you like most.", "Para cada parte da noite há quatro ideias. Escolha em segredo as duas de que mais gosta."),
    L("Where you agree, it's locked in. Where you don't, plead your case or let the coin decide.", "Onde vocês concordarem, está fechado. Onde não, defendam sua ideia ou joguem a moeda."),
    L("You end up with an actual plan. Pick a day before you put the phone away.", "No fim, há um plano de verdade. Marquem o dia antes de guardar o celular."),
  ],
  options: [{
    id: "at", label: L("Tonight we're", "A ideia é"), default: "out",
    values: [{ value: "out", label: L("Going out", "Sair") }, { value: "in", label: L("Staying in", "Ficar em casa") }],
  }],

  setup({ players, options, content, rng }) {
    const s = { players, round: 0, at: options.at, stages: content.categories.map(({ id, name }) => ({ id, name })), ideas: content.items, used: [] };
    newPlan(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "choose" ? [0, 1].filter((seat) => s.picks[seat].length < s.stages.length) : []),

  finale: (s) => [
    { t: "eyebrow", text: L("Your plan", "O plano de vocês") },
    { t: "title", big: true, text: s.plan.length ? L("It's a date", "Está marcado") : L("Another time, then", "Fica para a próxima") },
    ...(s.plan.length ? [planBlock(s)] : []),
  ],

  view(s, seat) {
    switch (s.phase) {
      case "choose": {
        const stage = s.picks[seat].length;
        return {
          sub: String(stage),
          blocks: [
            { t: "eyebrow", text: L("Part {a} of {b}", "Parte {a} de {b}", { a: stage + 1, b: s.stages.length }) },
            { t: "title", text: s.stages[stage].name },
            { t: "pick", do: "pick", many: 2, layout: "list", hint: L("Pick two.", "Escolha duas."), options: s.menu[stage].map((item) => ({ value: item.id, label: item.idea })), confirm: L("These two", "Estas duas") },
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
              { t: "title", big: true, text: L("You both said", "Vocês dois disseram") },
              { t: "card", text: idea(s, stage, s.locked), big: true },
              { t: "buttons", items: [{ label: L("Lock it in", "Fechado"), do: { type: "keep" }, kind: "primary" }] },
            ],
          };
        }
        return {
          blocks: [
            { t: "eyebrow", text: name },
            { t: "title", text: L("Not one thing in common. Twenty seconds each to sell yours.", "Nada em comum. Vinte segundos para cada um vender a sua ideia.") },
            { t: "pick", do: "settle", layout: "list", confirm: L("We agree on this", "Fechamos nesta"), options: s.menu[stage].map((item) => ({ value: item.id, label: item.idea, sub: s.players[s.picks[0][stage].includes(item.id) ? 0 : 1].name })) },
            { t: "buttons", items: [{ label: L("Flip a coin", "Jogar a moeda"), do: { type: "flip" }, kind: "quiet" }] },
          ],
        };
      }
      case "plan":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "confetti" },
            { t: "title", big: true, text: L("It's a date", "Está marcado") },
            planBlock(s),
            { t: "text", text: L("Now open your calendars. When?", "Agora abram a agenda. Quando?") },
            { t: "buttons", items: [{ label: L("Draft another", "Montar outro"), do: { type: "next" }, kind: "primary" }] },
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
