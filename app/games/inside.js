import { L, addScore, draw, go, missing, range, scoreBlock, shuffle } from "../kit.js";
import { ballotBlocks, isVoting, voteAct, voteButtons, votePending, voteView } from "./suspects.js";

const everyone = (s) => range(s.players.length);

function newRound(s, rng) {
  s.round += 1;
  s.item = draw(s);
  s.seen = {};
  s.gains = {};
  s.votes = null;
  s.found = null;
  s.host = (s.host + 1) % s.players.length;
  s.cleared = [s.host]; // everyone knows who answers the questions, so they're no suspect
  s.insider = shuffle(everyone(s).filter((seat) => seat !== s.host), rng)[0];
  go(s, "deal");
}

function card(s, seat) {
  if (seat === s.host) return { t: "secret", label: L("You answer the questions. The word is", "Você responde as perguntas. A palavra é", "Tú respondes las preguntas. La palabra es"), text: s.item.word, sub: L("Say only “yes”, “no” or “I don't know”.", "Fale só “sim”, “não” ou “não sei”.", "Di solo “sí”, “no” o “no sé”.") };
  if (seat === s.insider) return { t: "secret", tone: "bad", label: L("You're the insider. The word is", "Você é o infiltrado. A palavra é", "Eres el infiltrado. La palabra es"), text: s.item.word, sub: L("Nudge them toward it without looking like you know.", "Ajude o grupo a chegar nela sem mostrar que você sabe.", "Llévalos hacia ella sin que se note que la sabes.") };
  return { t: "secret", label: s.cats[s.item.category], text: L("You know nothing", "Você não sabe de nada", "No sabes nada"), sub: L("Ask yes-or-no questions. Someone here already knows the word.", "Faça perguntas de sim ou não. Alguém aqui já sabe a palavra.", "Haz preguntas de sí o no. Alguien aquí ya sabe la palabra.") };
}

export default {
  id: "inside",
  name: L("Inside Job", "Infiltrado", "Infiltrado"),
  tagline: L("Find a secret word with yes-or-no questions. One of you knew it all along: find the word, then find them.", "Achem uma palavra secreta com perguntas de sim ou não. Alguém já sabia qual era: descubram quem.", "Encuentren una palabra secreta con preguntas de sí o no. Alguien ya la sabía: descubran quién."),
  min: 4,
  max: 10,
  best: [5, 8],
  minutes: 10,
  passes: true,
  vibes: ["brain", "bluff", "talk"],
  crowd: ["family", "new"],
  content: "impostor.json",
  how: [
    L("One person knows a secret word and answers yes-or-no questions about it.", "Uma pessoa sabe a palavra secreta e responde perguntas de sim ou não.", "Una persona sabe la palabra secreta y responde preguntas de sí o no."),
    L("Find the word before time runs out. A secret insider knows it too, and is quietly steering you.", "Descubram a palavra antes que o tempo acabe. Um infiltrado também sabe qual é e ajuda em segredo.", "Descubran la palabra antes de que se acabe el tiempo. Un infiltrado la sabe y los guía en secreto."),
    L("Got the word? Now figure out who was helping a bit too well.", "Acharam a palavra? Agora descubram quem ajudou bem demais.", "¿La encontraron? Ahora descubran quién ayudó demasiado bien."),
  ],
  options: [
    { id: "minutes", label: L("Time limit", "Tempo para descobrir", "Tiempo para descubrirla"), default: 4, values: [3, 4, 5].map((n) => ({ value: n, label: L(`${n} min`, `${n} min`, `${n} min`) })) },
    { id: "categories", type: "categories", label: L("Words about", "Palavras sobre", "Palabras sobre"), default: null },
  ],

  setup({ players, options, content, deck, rng }) {
    const s = {
      players, deck, pos: 0, round: 0, scores: players.map(() => 0), minutes: options.minutes, host: Math.floor(rng() * players.length),
      cats: Object.fromEntries(content.categories.map((c) => [c.id, c.name])),
    };
    newRound(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "deal" ? missing(s.seen, everyone(s)) : votePending(s)),
  // Everyone keeps a card to look at, so opening it never singles anyone out.
  secret: (s, seat) => (["ready", "ask"].includes(s.phase) ? [card(s, seat)] : null),

  view(s, seat) {
    if (isVoting(s)) return voteView(s, seat, L("Who already knew the word?", "Quem já sabia a palavra?", "¿Quién ya sabía la palabra?"));
    const host = s.players[s.host].name;
    switch (s.phase) {
      case "deal":
        return { blocks: [card(s, seat), { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary", peek: true }] }] };
      case "ready":
        return {
          blocks: [
            { t: "eyebrow", text: L("Round {n}", "Rodada {n}", "Ronda {n}", { n: s.round }) },
            { t: "crown", seats: [s.host], plain: true },
            { t: "title", text: L("{who} answers yes or no", "{who} responde sim ou não", "{who} responde sí o no", { who: host }) },
            { t: "text", text: L("Everyone else asks, in any order. Watch for anyone whose questions are a little too good.", "Os outros perguntam, em qualquer ordem. Observem quem faz perguntas boas demais.", "Los demás preguntan, en cualquier orden. Observen quién hace preguntas demasiado buenas.") },
            { t: "buttons", items: [{ label: L("Start the clock", "Começar", "Iniciar el tiempo"), do: { type: "start" }, by: s.host, kind: "primary" }] },
          ],
        };
      case "ask":
        return {
          blocks: [
            { t: "timer", endsAt: s.endsAt, total: s.minutes * 60 },
            { t: "card", label: L("It has to do with", "Tem a ver com", "Tiene que ver con"), text: s.cats[s.item.category], big: true },
            { t: "text", text: L("Ask **{who}** yes-or-no questions. Shout the word as soon as you know it.", "Façam perguntas de sim ou não para **{who}**. Gritem a palavra assim que descobrirem.", "Háganle a **{who}** preguntas de sí o no. Griten la palabra apenas la descubran.", { who: host }) },
            { t: "buttons", items: [
              { label: L("They found the word", "Acharam a palavra", "Encontraron la palabra"), do: { type: "found", value: true }, by: s.host, kind: "good" },
              { label: L("Out of time", "Acabou o tempo", "Se acabó el tiempo"), do: { type: "found", value: false }, by: s.host, kind: "quiet" },
            ] },
          ],
        };
      case "accuseIntro":
        return {
          blocks: [
            { t: "card", label: L("You found it", "Vocês acharam", "La encontraron"), text: s.item.word, big: true },
            { t: "title", text: L("One of you knew all along.", "Alguém sabia desde o começo.", "Alguien la sabía desde el principio.") },
            { t: "text", text: L("Whose questions were too good? {who} is in the clear.", "Quem fez perguntas boas demais? {who} está fora de suspeita.", "¿Quién hizo preguntas demasiado buenas? {who} está fuera de sospecha.", { who: host }) },
            voteButtons(),
          ],
        };
      case "result": {
        const caught = s.found && s.accused[0] === s.insider;
        const who = s.players[s.insider].name;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: caught ? "confetti" : "boom" },
            { t: "eyebrow", text: s.found ? L("The insider was {who}", "O infiltrado era {who}", "El infiltrado era {who}", { who }) : L("Nobody scores", "Ninguém marca ponto", "Nadie suma puntos") },
            { t: "title", big: true, text: !s.found ? L("Out of time", "Acabou o tempo", "Se acabó el tiempo") : caught ? L("Caught!", "Descobriram!", "¡Lo descubrieron!") : L("{who} fooled you all", "{who} enganou todo mundo", "{who} engañó a toda la mesa", { who }) },
            { t: "card", label: L("The word", "A palavra", "La palabra"), text: s.item.word, sub: s.found ? undefined : L("{who} knew it and couldn't get you there.", "{who} sabia, mas a ajuda não bastou.", "{who} la sabía, pero la ayuda no alcanzó.", { who }) },
            ...ballotBlocks(s),
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Next round", "Próxima rodada", "Siguiente ronda"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng, now }) {
    switch (action.type) {
      case "seen":
        s.seen[seat] = true;
        if (!missing(s.seen, everyone(s)).length) go(s, "ready");
        return;
      case "start":
        s.endsAt = now + s.minutes * 60000;
        return go(s, "ask");
      case "found":
        s.found = action.value;
        return go(s, s.found ? "accuseIntro" : "result");
      case "next":
        return newRound(s, rng);
      default:
        voteAct(s, action, seat, {
          count: 1,
          done() {
            if (s.accused[0] === s.insider) everyone(s).filter((i) => i !== s.insider).forEach((i) => addScore(s, i, 1));
            else addScore(s, s.insider, 2);
            go(s, "result");
          },
        });
    }
  },
};
