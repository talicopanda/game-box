import { L, addScore, draw, go, names, range, scoreBlock } from "../kit.js";

const everyone = (s) => range(s.players.length);
const detectives = (s) => everyone(s).filter((seat) => !s.pair.includes(seat));

function newRound(s) {
  const n = s.players.length;
  s.round += 1;
  s.pair = [(s.round - 1) % n, s.round % n];
  s.item = draw(s);
  Object.assign(s, { marks: [], gains: {} });
  go(s, "brief");
}

export default {
  id: "alibi",
  name: L("Two Alibis", "Álibi Perfeito", "Coartada perfecta"),
  tagline: L("Two suspects agree on a story, then get questioned separately. The rest hunt for answers that don't match.", "Dois suspeitos combinam uma história e são interrogados separados. Os outros procuram contradições.", "Dos sospechosos acuerdan una historia y los interrogan por separado. Los demás buscan contradicciones."),
  min: 3,
  max: 8,
  best: [3, 6],
  minutes: 10,
  vibes: ["bluff", "loud", "talk"],
  crowd: ["family", "new"],
  content: "alibi.json",
  how: [
    L("Two of you are suspects. You get a minute alone to agree on every detail of your alibi.", "Dois de vocês são suspeitos e têm um minuto a sós para combinar cada detalhe do álibi.", "Dos de ustedes son sospechosos. Tienen un minuto a solas para acordar cada detalle."),
    L("One leaves the room while the other answers five questions. Then they swap.", "Um sai da sala enquanto o outro responde cinco perguntas. Depois trocam.", "Una persona sale mientras la otra responde cinco preguntas. Luego cambian."),
    L("Every match is a point for the suspects. Every slip is a point for the detectives.", "Cada resposta igual é ponto dos suspeitos. Cada contradição é ponto dos detetives.", "Cada respuesta igual es punto de los sospechosos. Cada falla, de los detectives."),
  ],
  options: [{ id: "seconds", label: L("Time to plan", "Tempo para combinar", "Tiempo para planear"), default: 60, values: [45, 60, 90].map((n) => ({ value: n, label: L(`${n}s`, `${n}s`, `${n}s`) })) }],

  setup({ players, options, deck }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0), seconds: options.seconds };
    newRound(s);
    return s;
  },

  pending: () => [],

  view(s, seat) {
    const [a, b] = s.pair.map((one) => s.players[one].name);
    const both = names(s, s.pair);
    const { crime, alibi, questions } = s.item;
    switch (s.phase) {
      case "brief":
        return {
          blocks: [
            { t: "eyebrow", text: L("Suspects: {who}", "Suspeitos: {who}", "Sospechosos: {who}", { who: both }) },
            { t: "crown", seats: s.pair, plain: true },
            { t: "card", label: L("The crime", "O crime", "El crimen"), text: crime },
            { t: "card", label: L("Their alibi", "O álibi", "La coartada"), text: alibi },
            { t: "text", text: L("{who}, go somewhere nobody can hear you and agree on the details.", "{who}, vão para um lugar onde ninguém ouça e combinem os detalhes.", "{who}, vayan a donde nadie los oiga y acuerden los detalles.", { who: both }) },
            { t: "buttons", items: [
              { label: L("Start the clock", "Começar o tempo", "Iniciar el tiempo"), do: { type: "plan" }, kind: "primary" },
              { label: L("Different case", "Outro caso", "Otro caso"), do: { type: "swap" }, kind: "quiet" },
            ] },
          ],
        };
      case "plan":
        return {
          blocks: [
            { t: "timer", endsAt: s.endsAt, total: s.seconds },
            { t: "title", text: L("{who} are getting their story straight", "{who} estão combinando a história", "{who} están acordando su historia", { who: both }) },
            { t: "card", text: alibi },
            { t: "text", text: L("What did you eat? Who paid? What went wrong? Cover everything.", "O que comeram? Quem pagou? O que deu errado? Pensem em tudo.", "¿Qué comieron? ¿Quién pagó? ¿Qué salió mal? Piensen en todo.") },
            { t: "buttons", items: [{ label: L("Bring them in", "Chamar os suspeitos", "Llamar a los sospechosos"), do: { type: "first" }, kind: "primary" }] },
          ],
        };
      case "first":
        // The one outside must not read the questions on their own phone. That can be the host, so
        // anyone inside may call them back.
        if (seat === s.pair[1]) return { blocks: [{ t: "title", big: true, text: L("Please step outside", "Saia da sala", "Sal de la habitación") }, { t: "text", text: L("Don't listen at the door. They'll call you.", "Não ouça atrás da porta. Vão chamar você.", "No escuches detrás de la puerta. Te van a llamar.") }] };
        return {
          blocks: [
            { t: "eyebrow", text: L("{b} waits outside", "{b} espera lá fora", "{b} espera afuera", { b }) },
            { t: "title", text: L("Ask {a} all five", "Façam as cinco para {a}", "Háganle las cinco a {a}", { a }) },
            { t: "path", items: questions },
            { t: "note", text: L("Remember the answers. Split them up between you.", "Guardem as respostas de cabeça. Dividam entre vocês.", "Recuerden las respuestas. Repártanselas entre ustedes.") },
            { t: "buttons", items: [{ label: L("Bring {b} in", "Chamar {b}", "Llamar a {b}", { b }), do: { type: "second" }, open: true, kind: "primary" }] },
          ],
        };
      case "second":
        return {
          blocks: [
            { t: "eyebrow", text: L("Question {n} of {m} · {a} stays silent", "Pergunta {n} de {m} · {a}, em silêncio", "Pregunta {n} de {m} · {a}, en silencio", { n: s.marks.length + 1, m: questions.length, a }) },
            { t: "title", text: L("Now ask {b}", "Agora perguntem para {b}", "Ahora pregúntenle a {b}", { b }) },
            { t: "card", text: questions[s.marks.length], big: true },
            { t: "buttons", items: [
              { label: L("Same answer", "Mesma resposta", "Misma respuesta"), do: { type: "mark", value: true }, kind: "good" },
              { label: L("Doesn't match", "Resposta diferente", "Respuesta distinta"), do: { type: "mark", value: false }, kind: "bad" },
            ] },
          ],
        };
      case "result": {
        const hits = s.marks.filter(Boolean).length;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: hits >= 3 ? "confetti" : "boom" },
            { t: "eyebrow", text: L("{n} out of {m} matched", "{n} de {m} respostas iguais", "Coincidieron {n} de {m}", { n: hits, m: s.marks.length }) },
            { t: "title", big: true, text: hits === s.marks.length ? L("A perfect match", "Todas iguais", "Todas iguales") : hits >= 3 ? L("{who} walk free", "{who} saem livres", "{who} quedan libres", { who: both }) : L("Not convincing", "Não convenceram", "No convencieron") },
            { t: "path", items: questions.map((q, i) => L("{m} {q}", "{m} {q}", "{m} {q}", { m: s.marks[i] ? "✓" : "✕", q })) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next suspects", "Próximos suspeitos", "Siguientes sospechosos"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { now }) {
    switch (action.type) {
      case "swap":
        s.item = draw(s);
        return go(s, "brief");
      case "plan":
        s.endsAt = now + s.seconds * 1000;
        return go(s, "plan");
      case "first":
        return go(s, "first");
      case "second":
        return go(s, "second");
      case "mark":
        s.marks.push(action.value);
        (action.value ? s.pair : detectives(s)).forEach((seat) => addScore(s, seat, 1));
        return go(s, s.marks.length < s.item.questions.length ? "second" : "result");
      case "next":
        return newRound(s);
    }
  },
};
