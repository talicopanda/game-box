import { L, addScore, draw, go, missing, range, scoreBlock, shuffle } from "../kit.js";

const YES = "yes";
const NO = "no";
const audience = (s) => range(s.players.length).filter((seat) => !s.duel.includes(seat));

function newRound(s, rng) {
  s.round += 1;
  s.item = draw(s);
  s.gains = {};
  // Whoever has debated least goes next, so nobody hides for long.
  s.duel = shuffle(range(s.players.length), rng).sort((a, b) => s.turns[a] - s.turns[b]).slice(0, 2);
  s.duel = shuffle(s.duel, rng);
  s.duel.forEach((seat) => (s.turns[seat] += 1));
  s.before = {};
  s.after = {};
  go(s, "topic");
}

const statement = (s, big = true) => ({ t: "card", text: s.item.prompt, big });
const duel = (s) => ({
  t: "pair", versus: true, a: s.duel[0], b: s.duel[1], link: L("vs", "vs"),
  noteA: L("argues FOR", "defende A FAVOR"), noteB: L("argues AGAINST", "defende CONTRA"),
});
const votePick = (confirm) => ({
  t: "pick", do: "vote", layout: "sides", confirm,
  options: [{ value: YES, label: L("Agree", "Concordo"), kind: "good" }, { value: NO, label: L("Disagree", "Discordo"), kind: "bad" }],
});

export default {
  id: "mind",
  name: L("Change My Mind", "Me Convença"),
  tagline: L("Defend an opinion you may not even hold.", "Defenda uma opinião que talvez nem seja sua."),
  min: 3,
  max: 12,
  best: [4, 10],
  minutes: 10,
  vibes: ["talk", "loud"],
  content: "mind.json",
  how: [
    L("A ridiculous but debatable statement appears. Two people are given a side at random.", "Surge uma afirmação ridícula, mas discutível. Duas pessoas recebem um lado por sorteio."),
    L("The audience votes in secret, hears both speeches, then votes again.", "A plateia vota em segredo, ouve os dois discursos e vota de novo."),
    L("You score for every mind you change, plus one for winning the room.", "Você pontua por cada opinião que mudar, mais um por ganhar a maioria."),
  ],
  options: [
    { id: "seconds", label: L("Speech length", "Duração do discurso"), default: 45, values: [30, 45, 60].map((n) => ({ value: n, label: L(`${n}s`, `${n}s`) })) },
    { id: "categories", type: "categories", label: L("Topics", "Assuntos"), default: null },
  ],

  setup({ players, options, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0), turns: players.map(() => 0), seconds: options.seconds };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "before" ? missing(s.before, audience(s)) : s.phase === "after" ? missing(s.after, audience(s)) : []),
  aside: (s) => [statement(s), duel(s), { t: "text", text: s.phase === "before" ? L("The audience is voting. Get your speech ready.", "A plateia está votando. Preparem o discurso.") : L("The audience is deciding…", "A plateia está decidindo…") }],

  view(s) {
    switch (s.phase) {
      case "topic":
        return {
          blocks: [
            { t: "eyebrow", text: L("Round {n}", "Rodada {n}", { n: s.round }) }, statement(s), duel(s),
            { t: "text", text: L("Like it or not, that's your side now.", "Gostando ou não, esse agora é o seu lado.") },
            { t: "buttons", items: [
              { label: L("Audience votes", "Plateia, vote"), do: { type: "open" }, kind: "primary" },
              { label: L("Different topic", "Outro assunto"), do: { type: "swap" }, kind: "quiet" },
            ] },
          ],
        };
      case "before":
        return { blocks: [{ t: "eyebrow", text: L("Before the speeches", "Antes dos discursos") }, statement(s), { t: "text", text: L("What do you honestly think?", "O que você acha, sinceramente?") }, votePick(L("That's my view", "É o que eu acho"))] };
      case "speech": {
        const who = s.duel[s.turn];
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: s.turn === 0 ? L("For", "A favor") : L("Against", "Contra") },
            { t: "title", big: true, text: L("{who} has the floor", "{who} com a palavra", { who: s.players[who].name }) },
            statement(s, false),
            { t: "timer", endsAt: s.endsAt, total: s.seconds },
            { t: "buttons", items: [{ label: s.turn === 0 ? L("Next speaker", "Próximo discurso") : L("Final vote", "Votação final"), do: { type: "spoken" }, kind: "primary" }] },
          ],
        };
      }
      case "break":
        return {
          blocks: [
            { t: "eyebrow", text: L("Rebuttal time", "Hora da réplica") },
            { t: "title", text: L("{who}, are you ready?", "{who}, pode começar?", { who: s.players[s.duel[1]].name }) },
            duel(s),
            { t: "buttons", items: [{ label: L("Start the clock", "Começar"), do: { type: "speak" }, kind: "primary" }] },
          ],
        };
      case "ready":
        return {
          blocks: [
            { t: "eyebrow", text: L("The votes are in", "Votos computados") }, statement(s), duel(s),
            { t: "buttons", items: [{ label: L("{who}, start the clock", "{who}, pode começar", { who: s.players[s.duel[0]].name }), do: { type: "speak" }, kind: "primary" }] },
          ],
        };
      case "after":
        return { blocks: [{ t: "eyebrow", text: L("After the speeches", "Depois dos discursos") }, statement(s), { t: "text", text: L("And now? Changing your mind is allowed.", "E agora? Pode mudar de ideia.") }, votePick(L("Final answer", "Resposta final"))] };
      case "result": {
        const [a, b] = s.duel;
        const count = (votes, side) => Object.values(votes).filter((v) => v === side).length;
        const title = s.gains[a] === s.gains[b] || (!s.gains[a] && !s.gains[b])
          ? L("Dead heat", "Empate técnico")
          : L("{who} won the room", "{who} ganhou a plateia", { who: s.players[(s.gains[a] ?? 0) > (s.gains[b] ?? 0) ? a : b].name });
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: "confetti" },
            { t: "title", big: true, text: title },
            statement(s, false),
            { t: "split", label: L("Before", "Antes"), a: count(s.before, YES), b: count(s.before, NO), la: L("Agree", "Concordam"), lb: L("Disagree", "Discordam") },
            { t: "split", label: L("After", "Depois"), a: count(s.after, YES), b: count(s.after, NO), la: L("Agree", "Concordam"), lb: L("Disagree", "Discordam") },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next debate", "Próximo debate"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng, now }) {
    switch (action.type) {
      case "swap":
        s.item = draw(s);
        return go(s, "topic");
      case "open":
        return go(s, "before");
      case "vote": {
        const book = s.phase === "before" ? s.before : s.after;
        book[seat] = action.value;
        if (missing(book, audience(s)).length) return;
        if (s.phase === "before") {
          s.turn = 0;
          return go(s, "ready");
        }
        [YES, NO].forEach((side, i) => {
          const converts = audience(s).filter((v) => s.before[v] !== side && s.after[v] === side).length;
          const majority = audience(s).filter((v) => s.after[v] === side).length * 2 > audience(s).length ? 1 : 0;
          addScore(s, s.duel[i], converts + majority);
        });
        return go(s, "result");
      }
      case "speak":
        s.endsAt = now + s.seconds * 1000;
        return go(s, "speech");
      case "spoken":
        if (s.turn === 0) {
          s.turn = 1;
          return go(s, "break");
        }
        return go(s, "after");
      case "next":
        return newRound(s, rng);
    }
  },
};
