import { L, addScore, aloudOption, draw, go, missing, names as people, range, scoreBlock, seatOptions } from "../kit.js";
import { plain } from "./fibs.js";

const everyone = (s) => range(s.players.length);

function newRound(s) {
  s.round += 1;
  s.item = draw(s);
  s.gains = {};
  ask(s);
}

// `said` is about this round, so switching later can't change how it is shown.
function ask(s) {
  s.words = {};
  s.said = s.aloud;
  go(s, s.aloud ? "say" : "write");
}

// People write the same thing in different ways, so this is only the first guess.
// The table can still merge groups by hand.
function gather(s) {
  const groups = new Map();
  for (const seat of everyone(s)) {
    const key = plain(s.words[seat]) || s.words[seat];
    if (groups.has(key)) groups.get(key).seats.push(seat);
    else groups.set(key, { label: s.words[seat], seats: [seat] });
  }
  s.groups = [...groups.values()];
  sortGroups(s);
  go(s, "sort");
}

const sortGroups = (s) => s.groups.sort((a, b) => b.seats.length - a.seats.length);

export function settle(s) {
  const alone = s.groups.filter((group) => group.seats.length === 1);
  if (s.mode === "different") {
    s.winners = alone.flatMap((group) => group.seats);
  } else {
    const [first, second] = s.groups;
    const herd = first.seats.length > 1 && first.seats.length !== second?.seats.length;
    s.winners = herd ? first.seats : [];
    // One lonely answer while everybody else found company: that's the black sheep.
    if (alone.length === 1 && s.groups.length > 1) s.sheep = alone[0].seats[0];
  }
  s.winners.forEach((seat) => addScore(s, seat, 1));
  go(s, "result");
}

// Spoken answers: the app only hears who scored.
function herd(s, winners) {
  s.winners = winners;
  const out = everyone(s).filter((seat) => !winners.includes(seat));
  if (s.mode === "same" && winners.length && out.length === 1) [s.sheep] = out;
  winners.forEach((seat) => addScore(s, seat, 1));
  go(s, "result");
}

const champion = (s) => everyone(s).find((seat) => s.scores[seat] >= s.goal && seat !== s.sheep && s.scores[seat] === Math.max(...everyone(s).filter((other) => other !== s.sheep).map((other) => s.scores[other])));
const names = (s, group) => { const list = group.seats.map((seat) => s.players[seat].name).join(", "); return L(list, list, list); };
const groupBars = (s) => ({ t: "bars", items: s.groups.map((group) => ({ label: group.label, voters: group.seats, count: group.seats.length })) });

export default {
  id: "same",
  name: L("Same Brain", "Maria Vai com as Outras", "¿A dónde va Vicente?"),
  tagline: L("Give the most common answer to score. If nobody else matches yours, you're stuck with the black sheep.", "Pontua quem der a resposta mais comum. Se só você pensou na sua, a ovelha negra fica com você.", "Suma quien dé la respuesta más común. Si nadie más dio la tuya, te quedas con la oveja negra."),
  min: 3,
  max: 16,
  best: [4, 12],
  minutes: 15,
  passes: true,
  vibes: ["talk", "brain"],
  crowd: ["family", "new"],
  content: "same.json",
  how: [
    L("Everyone secretly answers the same question. There's no right answer.", "Todo mundo responde em segredo à mesma pergunta. Não tem resposta certa.", "Todos responden en secreto la misma pregunta. No hay respuesta correcta."),
    L("If yours is the most common answer, you score. If two answers tie, nobody does.", "Se a sua for a resposta mais comum, você pontua. Se duas empatarem, ninguém pontua.", "Si la tuya es la respuesta más común, sumas un punto. Si dos empatan, nadie suma."),
    L("If yours is the only answer without a match, you're the black sheep. The black sheep can't win.", "Se só a sua resposta ficar sem par, você vira a ovelha negra. E a ovelha negra não pode vencer.", "Si solo tu respuesta queda sin pareja, eres la oveja negra. Y la oveja negra no puede ganar."),
  ],
  aloud: (s) => { if (["write", "sort", "say"].includes(s.phase)) ask(s); },
  options: [
    aloudOption(L("No typing. On three, everyone says their answer, and you tap who matched.", "Sem escrever. No três, todo mundo fala, e vocês tocam em quem combinou.", "Sin escribir. A la cuenta de tres, todos hablan, y ustedes tocan a quienes coincidieron.")),
    {
      id: "mode", label: L("You score by", "Pontua quem", "Suma quien"), default: "same",
      values: [
        { value: "same", label: L("Matching", "Combina", "Coincide"), note: L("Think like the group.", "Pense como o grupo.", "Piensa como el grupo.") },
        { value: "different", label: L("Standing out", "Se destaca", "Se distingue"), note: L("Score when nobody else writes your answer.", "Pontue quando ninguém mais der a sua resposta.", "Suma cuando nadie más escriba tu respuesta.") },
      ],
    },
    { id: "goal", label: L("Play to", "Pontos pra vencer", "Puntos para ganar"), default: 6, values: [4, 6, 10].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
    { id: "categories", type: "categories", label: L("Questions", "Perguntas", "Preguntas"), default: null },
  ],

  setup({ players, options, deck }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0), mode: options.mode, goal: options.goal, aloud: options.aloud, sheep: null };
    newRound(s);
    return s;
  },

  pending: (s) => (s.phase === "write" ? missing(s.words, everyone(s)) : []),
  aside: (s) => [{ t: "card", text: s.item.prompt, big: true }],

  finale(s) {
    const items = everyone(s).map((seat) => ({ seat, score: s.scores[seat] })).sort((a, b) => (a.seat === s.sheep) - (b.seat === s.sheep) || b.score - a.score);
    return [
      { t: "fx", kind: "confetti" },
      { t: "eyebrow", text: L("Great minds", "Grandes mentes", "Grandes mentes") },
      { t: "title", big: true, text: L("{who} wins!", "{who} venceu!", "¡Ganó {who}!", { who: s.players[items[0].seat].name }) },
      ...(s.sheep != null ? [{ t: "note", text: L("**{who}** is the black sheep and couldn't win.", "**{who}** é a ovelha negra e não podia vencer.", "**{who}** es la oveja negra y no podía ganar.", { who: s.players[s.sheep].name }) }] : []),
      { t: "podium", items },
    ];
  },

  view(s) {
    const card = (big) => ({ t: "card", text: s.item.prompt, big });
    switch (s.phase) {
      case "write":
        return {
          blocks: [
            { t: "eyebrow", text: s.mode === "same" ? L("What will most people say?", "O que a maioria vai dizer?", "¿Qué va a decir la mayoría?") : L("What will nobody else say?", "O que ninguém mais vai dizer?", "¿Qué no va a decir nadie más?") },
            card(true),
            { t: "input", do: "word", max: 30, placeholder: L("Your answer", "Sua resposta", "Tu respuesta"), confirm: L("Lock it in", "Confirmar", "Confirmar") },
          ],
        };
      case "say":
        return {
          blocks: [
            { t: "eyebrow", text: s.mode === "same" ? L("What will most people say?", "O que a maioria vai dizer?", "¿Qué va a decir la mayoría?") : L("What will nobody else say?", "O que ninguém mais vai dizer?", "¿Qué no va a decir nadie más?") },
            card(true),
            { t: "text", text: L("Think of your answer. 3, 2, 1… everyone says it at once.", "Pensem na resposta. 3, 2, 1… todo mundo fala junto.", "Piensen su respuesta. 3, 2, 1… todos la dicen a la vez.") },
            {
              t: "pick", do: "herd", atLeast: s.mode === "same" ? 2 : 1, options: seatOptions(s, everyone(s)), confirm: L("1 point each", "1 ponto pra cada", "1 punto para cada quien"),
              hint: s.mode === "same" ? L("Tap everyone in the biggest group.", "Toque em todo mundo do maior grupo.", "Toca a todos los del grupo más grande.") : L("Tap everyone whose answer was one of a kind.", "Toque em quem deu uma resposta única.", "Toca a quienes dieron una respuesta única."),
            },
            { t: "buttons", items: [{ label: s.mode === "same" ? L("It's a tie, nobody scores", "Empate, ninguém pontua", "Empate, nadie suma") : L("Nobody was unique", "Ninguém foi único", "Nadie fue único"), do: { type: "none" }, kind: "quiet" }] },
          ],
        };
      case "sort":
        return {
          blocks: [
            card(false),
            ...(s.groups.length > 1
              ? [{ t: "pick", do: "merge", many: 2, layout: "words", hint: L("Same thing in different words? Pick two to join them.", "Mesma coisa com outras palavras? Escolha duas pra juntar.", "¿Es lo mismo con otras palabras? Elige dos para unirlas."), options: s.groups.map((group, value) => ({ value, label: group.label, sub: names(s, group) })), confirm: L("Join these two", "Juntar as duas", "Unir las dos") }]
              : [groupBars(s)]),
            { t: "buttons", items: [{ label: L("Looks right, count it", "Tudo certo, pode contar", "Todo bien, a contar"), do: { type: "count" }, kind: "good" }] },
          ],
        };
      case "result": {
        const top = s.said ? null : s.groups[0];
        const title = s.mode === "different"
          ? s.winners.length ? L("{n} stood out", "Respostas únicas: {n}", "Respuestas únicas: {n}", { n: s.winners.length }) : L("You all think alike", "Vocês pensam igual", "Ustedes piensan igual")
          : s.winners.length ? s.said ? L("The herd has spoken", "A maioria falou", "Habló la mayoría") : L("“{w}” it is", "Deu “{w}”", "Ganó “{w}”", { w: top.label }) : L("The herd is split", "O rebanho se dividiu", "El rebaño se dividió");
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.winners.length ? "confetti" : "boom" },
            { t: "eyebrow", text: s.item.prompt },
            { t: "title", big: true, text: title },
            ...(!s.said ? [groupBars(s)] : s.winners.length ? [{ t: "text", text: L("Points for {who}.", "Pontos pra {who}.", "Puntos para {who}.", { who: people(s, s.winners) }) }] : []),
            ...(s.sheep != null ? [{ t: "note", text: L("🐑 **{who}** is the black sheep, until someone else is.", "🐑 **{who}** é a ovelha negra, até aparecer outra.", "🐑 **{who}** es la oveja negra, hasta que aparezca otra.", { who: s.players[s.sheep].name }) }] : []),
            scoreBlock(s),
            { t: "buttons", items: [{ label: champion(s) == null ? L("Next question", "Próxima pergunta", "Siguiente pregunta") : L("Final score", "Placar final", "Marcador final"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat }) {
    switch (action.type) {
      case "word":
        s.words[seat] = action.value;
        if (!missing(s.words, everyone(s)).length) gather(s);
        return;
      case "herd":
        return herd(s, action.value);
      case "none":
        return herd(s, []);
      case "merge": {
        const [a, b] = [...action.value].sort((x, y) => x - y);
        s.groups[a].seats.push(...s.groups[b].seats);
        s.groups.splice(b, 1);
        sortGroups(s);
        return go(s, "sort");
      }
      case "count":
        return settle(s);
      case "next":
        if (champion(s) == null) return newRound(s);
        s.over = true;
        s.step += 1;
    }
  },
};
