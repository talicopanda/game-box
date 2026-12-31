import { L, addScore, draw, go, levelName, scoreBlock } from "../kit.js";

const RAISES = [1, 2, 3, 4, 5, 8];
const OPENERS = [2, 3, 4, 5, 6, 8];

function newRound(s, starter) {
  s.round += 1;
  s.item = draw(s);
  s.turn = starter;
  s.bid = 0;
  s.bidder = null;
  s.got = 0;
  s.gains = {};
  go(s, "bid");
}

function settle(s, made) {
  s.made = made;
  s.winner = made ? s.bidder : s.turn;
  addScore(s, s.winner, 1);
  go(s, "result");
}

export default {
  id: "auction",
  name: L("Going Once", "Quem Dá Mais", "¿Quién da más?"),
  tagline: L("How many can you name on a topic? Bid higher than the last person, or call their bluff and make them prove it.", "Quantos você consegue citar de um tema? Aumente o lance ou duvide e mande a pessoa provar.", "¿Cuántos puedes nombrar de un tema? Sube la apuesta, o duda y haz que lo demuestren."),
  min: 2,
  max: 10,
  best: [2, 8],
  minutes: 10,
  vibes: ["couples", "brain", "loud"],
  crowd: ["family", "new"],
  content: "auction.json",
  how: [
    L("A topic comes up. The first player says how many they can name before time runs out.", "Aparece um tema. Quem começa fala quantos consegue citar antes do tempo acabar.", "Sale un tema. Quien empieza dice cuántos puede nombrar antes de que se acabe el tiempo."),
    L("The next player goes higher or says “prove it”.", "A próxima pessoa aumenta ou fala “então prova”.", "La siguiente persona sube el número o dice “demuéstralo”."),
    L("If you're challenged, start listing. Hit your number and you score; fall short and your challenger does.", "Se duvidarem de você, comece a citar. Chegou no número, o ponto é seu. Se não, é de quem duvidou.", "Si dudan de ti, empieza a nombrar. Si llegas a tu número, el punto es tuyo; si no, de quien dudó."),
  ],
  options: [
    { id: "seconds", label: L("Time to name them", "Tempo pra citar", "Tiempo para nombrarlos"), default: 30, values: [20, 30, 45].map((n) => ({ value: n, label: L(`${n}s`, `${n}s`, `${n}s`) })) },
    { id: "levels", type: "levels", label: L("Difficulty", "Dificuldade", "Dificultad"), default: null },
    { id: "categories", type: "categories", label: L("Topics", "Temas", "Temas"), default: null },
  ],

  setup({ players, options, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0), seconds: options.seconds };
    newRound(s, Math.floor(rng() * players.length));
    return s;
  },

  pending: () => [],

  view(s, seat) {
    const topic = { t: "card", label: L("How many can you name?", "Quantos você consegue citar?", "¿Cuántos puedes nombrar?"), text: s.item.prompt, big: true };
    const turn = s.players[s.turn].name;
    const bidder = s.bidder == null ? null : s.players[s.bidder].name;
    switch (s.phase) {
      case "bid": {
        const mine = seat == null || seat === s.turn;
        const amounts = s.bid ? RAISES.map((more) => s.bid + more) : OPENERS;
        return {
          blocks: [
            { t: "eyebrow", text: s.bid ? L("{who} says {n}", "{who} falou {n}", "{who} dice {n}", { who: bidder, n: s.bid }) : L("Round {n} · {d}", "Rodada {n} · {d}", "Ronda {n} · {d}", { n: s.round, d: levelName(s.item) }) },
            topic,
            { t: "title", text: s.bid ? L("{who}, higher or prove it?", "{who}, aumenta ou manda provar?", "{who}, ¿subes o pides pruebas?", { who: turn }) : L("{who}, how many in {n} seconds?", "{who}, quantos em {n} segundos?", "{who}, ¿cuántos en {n} segundos?", { who: turn, n: s.seconds }) },
            ...(mine
              ? [
                  { t: "pick", do: "bid", by: s.turn, instant: true, layout: "trio", options: amounts.map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
                  { t: "buttons", items: [s.bid
                    ? { label: L("{who}, prove it!", "{who}, então prova!", "¡Demuéstralo, {who}!", { who: bidder }), do: { type: "challenge" }, by: s.turn, kind: "bad" }
                    : { label: L("Different topic", "Outro tema", "Otro tema"), do: { type: "swap" }, by: s.turn, kind: "quiet" }] },
                ]
              : []),
          ],
        };
      }
      case "ready":
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: L("{who} isn't buying it", "{who} duvidou", "{who} no se lo cree", { who: turn }) },
            { t: "title", big: true, text: L("{who}, name {n}", "{who}, cite {n}", "{who}, nombra {n}", { who: bidder, n: s.bid }) },
            topic,
            { t: "text", text: L("{who} keeps count. The table settles arguments.", "{who} faz a contagem. Na dúvida, a mesa decide.", "{who} lleva la cuenta. Si hay dudas, decide la mesa.", { who: turn }) },
            { t: "buttons", items: [{ label: L("Start the clock", "Começar", "Empezar"), do: { type: "start" }, by: s.bidder, kind: "primary" }] },
          ],
        };
      case "list":
        return {
          blocks: [
            { t: "timer", endsAt: s.endsAt, total: s.seconds },
            { t: "title", big: true, text: L("{a} of {b}", "{a} de {b}", "{a} de {b}", { a: s.got, b: s.bid }) },
            { t: "card", text: s.item.prompt },
            { t: "buttons", items: [
              { label: L("That counts", "Essa valeu", "Esa vale"), do: { type: "count" }, by: s.turn, kind: "good" },
              { label: L("Time's up", "Acabou o tempo", "Se acabó el tiempo"), do: { type: "short" }, by: s.turn, kind: "plain" },
              ...(s.got ? [{ label: L("Take one back", "Tirar um", "Quitar uno"), do: { type: "uncount" }, by: s.turn, kind: "quiet" }] : []),
            ] },
          ],
        };
      case "result":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.made ? "confetti" : "boom" },
            { t: "eyebrow", text: L("{a} of {b}", "{a} de {b}", "{a} de {b}", { a: s.got, b: s.bid }) },
            { t: "title", big: true, text: s.made ? L("{who} did it!", "{who} conseguiu!", "¡{who} lo logró!", { who: bidder }) : L("All talk, {who}", "Só papo, {who}", "Puro cuento, {who}", { who: bidder }) },
            { t: "text", text: s.made ? L("{who} should have kept quiet.", "{who} devia ter ficado na sua.", "{who} debió guardar silencio.", { who: turn }) : L("{who} called it. Point taken.", "{who} sacou o blefe e leva o ponto.", "{who} notó el bluf y se lleva el punto.", { who: turn }) },
            { t: "card", text: s.item.prompt },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next topic", "Próximo tema", "Siguiente tema"), do: { type: "next" }, kind: "primary", open: true }] },
          ],
        };
    }
  },

  act(s, action, { now }) {
    switch (action.type) {
      case "swap":
        s.item = draw(s);
        return go(s, "bid");
      case "bid":
        s.bid = action.value;
        s.bidder = s.turn;
        s.turn = (s.turn + 1) % s.players.length;
        return go(s, "bid");
      case "challenge":
        return go(s, "ready");
      case "start":
        s.endsAt = now + s.seconds * 1000;
        return go(s, "list");
      // Counting stays on the same screen, so quick taps all land.
      case "count":
        s.got += 1;
        if (s.got >= s.bid) settle(s, true);
        return;
      case "uncount":
        s.got -= 1;
        return;
      case "short":
        return settle(s, false);
      case "next":
        return newRound(s, s.made ? s.turn : s.bidder);
    }
  },
};
