import { L, addScore, draw, go, missing, range, scoreBlock, shuffle } from "../kit.js";

const everyone = (s) => range(s.players.length);
// After the planning, agendas come out one by one, starting with whoever wrote the plan down.
const order = (s) => everyone(s).map((i) => (s.planner + i) % s.players.length);

function newRound(s) {
  s.round += 1;
  s.planner = (s.round - 1) % s.players.length;
  s.plan = s.plans[(s.round - 1) % s.plans.length];
  s.agendas = everyone(s).map(() => draw(s));
  Object.assign(s, { seen: {}, swapped: {}, marks: [], gains: {} });
  go(s, "brief");
}

const card = (s, seat) => ({ t: "secret", label: L("Get this into the plan", "Ponha isso no plano", "Mete esto en el plan"), text: s.agendas[seat].prompt, sub: L("Nobody can know it matters to you.", "Ninguém pode notar que você faz questão.", "Nadie debe notar que te importa.") });

export default {
  id: "agenda",
  name: L("Hidden Agenda", "Segundas Intenções", "Segundas intenciones"),
  tagline: L("Plan a trip or a party together while everyone secretly tries to sneak something absurd into the plan.", "Planejem uma viagem ou festa enquanto cada um tenta enfiar uma coisa absurda no plano sem dar na cara.", "Planeen un viaje o una fiesta mientras cada quien intenta colar algo absurdo sin que se note."),
  min: 3,
  max: 7,
  best: [3, 6],
  minutes: 10,
  passes: true,
  vibes: ["bluff", "talk", "loud"],
  crowd: ["family"],
  content: "agenda.json",
  how: [
    L("You have one thing to plan together. Everyone also gets a secret, ridiculous goal.", "Vocês têm uma coisa pra planejar juntos. E cada um tem um objetivo secreto e ridículo.", "Tienen algo que planear entre todos. Y cada quien tiene un objetivo secreto y ridículo."),
    L("Talk it through and agree on everything. Get your thing in without looking desperate.", "Conversem e decidam tudo. Coloque o seu no plano sem parecer que faz questão.", "Conversen y decidan todo. Mete lo tuyo en el plan sin que se vea tu interés."),
    L("In the plan and nobody noticed: 3 points. In the plan, but they knew: 1.", "Entrou no plano e ninguém notou: 3 pontos. Entrou, mas todo mundo sacou: 1.", "Entró en el plan y nadie lo notó: 3 puntos. Entró, pero se dieron cuenta: 1."),
  ],
  options: [{ id: "minutes", label: L("Time to plan", "Tempo pra planejar", "Tiempo para planear"), default: 4, values: [3, 4, 6].map((n) => ({ value: n, label: L(`${n} min`, `${n} min`, `${n} min`) })) }],

  setup({ players, options, content, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0), minutes: options.minutes, plans: shuffle(content.plans, rng) };
    newRound(s);
    return s;
  },

  pending: (s) => (s.phase === "deal" ? missing(s.seen, everyone(s)) : []),
  secret: (s, seat) => (["plan", "recap"].includes(s.phase) ? [card(s, seat)] : null),
  aside: (s) => [{ t: "eyebrow", text: L("You're planning", "Vocês vão planejar", "Van a planear") }, { t: "title", text: s.plan.title }],

  view(s, seat) {
    const who = s.players[s.planner].name;
    switch (s.phase) {
      case "brief":
        return {
          blocks: [
            { t: "eyebrow", text: L("Round {n} · You're planning", "Rodada {n} · Vocês vão planejar", "Ronda {n} · Van a planear", { n: s.round }) },
            { t: "title", big: true, text: s.plan.title },
            { t: "text", text: L("You'll have to decide:", "Vocês vão ter que decidir:", "Tendrán que decidir:") },
            { t: "path", items: s.plan.questions },
            { t: "buttons", items: [{ label: L("Get your secret goals", "Ver os objetivos secretos", "Ver los objetivos secretos"), do: { type: "deal" }, kind: "primary" }] },
          ],
        };
      case "deal":
        return {
          sub: s.swapped[seat] ? "swapped" : "",
          blocks: [
            card(s, seat),
            { t: "buttons", items: [
              { label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary", peek: true },
              ...(s.swapped[seat] ? [] : [{ label: L("Swap it (once)", "Trocar (só uma vez)", "Cambiarlo (una sola vez)"), do: { type: "swap" }, kind: "quiet", peek: true }]),
            ] },
          ],
        };
      case "plan":
        return {
          blocks: [
            { t: "timer", endsAt: s.endsAt, total: s.minutes * 60 },
            { t: "title", text: s.plan.title },
            { t: "path", items: s.plan.questions },
            { t: "text", text: L("**{who}** keeps track and has the last word when you can't agree.", "**{who}** guarda as decisões e desempata quando não tiver acordo.", "**{who}** lleva la cuenta de lo decidido y desempata si no hay acuerdo.", { who }) },
            { t: "buttons", items: [{ label: L("We have a plan", "Temos um plano", "Tenemos un plan"), do: { type: "recap" }, kind: "primary" }] },
          ],
        };
      case "recap":
        return {
          blocks: [
            { t: "eyebrow", text: s.plan.title },
            { t: "title", big: true, text: L("{who}, tell us the plan", "{who}, conta o plano", "{who}, cuéntanos el plan", { who }) },
            { t: "text", text: L("From start to finish, every detail. Whatever doesn't get said isn't in the plan.", "Do começo ao fim, com todos os detalhes. O que não for dito não está no plano.", "De principio a fin, con todos los detalles. Lo que no se diga no está en el plan.") },
            { t: "path", items: s.plan.questions },
            { t: "buttons", items: [{ label: L("Now the secrets", "Agora, os segredos", "Ahora, los secretos"), do: { type: "guess" }, kind: "primary" }] },
          ],
        };
      case "guess": {
        const one = order(s)[s.marks.length];
        return {
          blocks: [
            { t: "crown", seats: [one], plain: true },
            { t: "title", big: true, text: L("What was {who} up to?", "O que {who} queria?", "¿Qué tramaba {who}?", { who: s.players[one].name }) },
            { t: "text", text: L("Everyone else gets one guess, out loud. Then look.", "O resto dá um palpite em voz alta. Depois, revelem.", "Los demás dan una respuesta en voz alta. Luego, revelen.") },
            { t: "buttons", items: [{ label: L("Reveal it", "Revelar", "Revelar"), do: { type: "show" }, kind: "primary" }] },
          ],
        };
      }
      case "judge": {
        const one = order(s)[s.marks.length];
        return {
          blocks: [
            { t: "starter", seat: one, text: L("{who} wanted:", "{who} queria:", "{who} quería:", { who: s.players[one].name }) },
            { t: "card", text: s.agendas[one].prompt, big: true },
            { t: "buttons", items: [
              { label: L("It got in, nobody knew · 3", "Entrou, ninguém notou · 3", "Entró, nadie lo notó · 3"), do: { type: "mark", value: 3 }, kind: "good" },
              { label: L("It got in, but we knew · 1", "Entrou, deu na cara · 1", "Entró, pero se notó · 1"), do: { type: "mark", value: 1 }, kind: "primary" },
              { label: L("It didn't get in", "Não entrou", "No entró"), do: { type: "mark", value: 0 }, kind: "bad" },
            ] },
          ],
        };
      }
      case "result":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.marks.some(Boolean) ? "confetti" : "boom" },
            { t: "eyebrow", text: s.plan.title },
            { t: "title", big: true, text: s.marks.some((mark) => mark === 3) ? L("What a perfectly normal plan", "Que plano mais normal", "Qué plan tan normal") : L("You're terrible at this", "Ninguém aqui sabe disfarçar", "Aquí nadie sabe disimular") },
            { t: "answers", items: everyone(s).map((one) => ({ seat: one, text: s.agendas[one].prompt })) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Plan something else", "Planejar outra coisa", "Planear otra cosa"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat, now }) {
    switch (action.type) {
      case "deal":
        return go(s, "deal");
      case "swap":
        s.swapped[seat] = true;
        s.agendas[seat] = draw(s);
        return;
      case "seen":
        s.seen[seat] = true;
        if (missing(s.seen, everyone(s)).length) return;
        s.endsAt = now + s.minutes * 60000;
        return go(s, "plan");
      case "recap":
        return go(s, "recap");
      case "guess":
        return go(s, "guess");
      case "show":
        return go(s, "judge");
      case "mark":
        if (action.value) addScore(s, order(s)[s.marks.length], action.value);
        s.marks.push(action.value);
        return go(s, s.marks.length < s.players.length ? "guess" : "result");
      case "next":
        return newRound(s);
    }
  },
};
