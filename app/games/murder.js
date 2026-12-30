import { L, addScore, go, missing, range, scoreBlock, seatOptions, shuffle } from "../kit.js";
import { ballotBlocks } from "./suspects.js";

const ACTS = 3;
const everyone = (s) => range(s.players.length);
const role = (s, seat) => s.story.cast[s.cast[seat]];
const murderer = (s) => s.cast.indexOf(s.story.culprit);

const ACT_NAME = [L("Act one", "Primeiro ato"), L("Act two", "Segundo ato"), L("Act three", "Terceiro ato")];
const TASK = [
  L("Introduce your characters one by one. Say who you are, and where you were. Then start asking.", "Apresentem os personagens, um por um. Digam quem são e onde estavam. Depois, comecem a perguntar."),
  L("Read the new evidence out loud. Compare stories. Someone's doesn't fit.", "Leiam as novas provas em voz alta. Comparem as histórias. A de alguém não encaixa."),
  L("This is everything there is. Put it together, then accuse.", "Isto é tudo o que há. Juntem as peças e acusem."),
];

// Everything this player knows so far.
function dossier(s, seat, upTo) {
  const me = role(s, seat);
  return [
    { t: "eyebrow", text: s.players[seat].name },
    { t: "title", text: L("You are {who}", "Você é {who}", { who: me.name }) },
    { t: "text", text: me.who },
    { t: "note", text: me.secret },
    ...me.acts.slice(0, upTo + 1).map((text, i) => ({ t: "card", label: ACT_NAME[i], text })).reverse(),
  ];
}

export default {
  id: "murder",
  name: L("Murder Night", "Noite do Crime"),
  tagline: L("An hour, a body, and one of you did it.", "Uma hora, um corpo, e foi um de vocês."),
  min: 4,
  max: 7,
  best: [5, 7],
  minutes: 60,
  vibes: ["talk", "bluff"],
  content: "murder.json",
  how: [
    L("Everyone plays a character with a secret. One of you is the murderer, and knows it.", "Cada um faz um personagem com um segredo. Um de vocês é o assassino, e sabe disso."),
    L("In three acts you get private information and new evidence. Talk, trade and accuse.", "Em três atos, vocês recebem informações privadas e novas provas. Conversem, troquem e acusem."),
    L("Only the murderer may lie. Everyone else can dodge a question, but never lie.", "Só o assassino pode mentir. Os outros podem fugir da pergunta, mas nunca mentir."),
  ],
  options: [{
    id: "story", layout: "wrap", label: L("The case", "O caso"), default: "murder_001",
    values: [
      { value: "murder_001", label: L("The Last Toast", "O Último Brinde"), note: L("New Year's Eve at a vineyard. Good for a first time.", "Réveillon numa vinícola. Bom para a primeira vez.") },
      { value: "murder_002", label: L("Curtain Call", "Fecham-se as Cortinas"), note: L("Opening night at a theatre. Trickier.", "Noite de estreia num teatro. Mais difícil.") },
      { value: "murder_003", label: L("The Lighthouse", "O Farol"), note: L("A storm, an island and an old sailor.", "Uma tempestade, uma ilha e um velho marinheiro.") },
    ],
  }],

  setup({ players, options, content, rng }) {
    const story = content.items.find((item) => item.id === options.story);
    // The first four characters carry the case. The rest join in as the table grows.
    const s = { players, story, cast: shuffle(range(players.length), rng), scores: players.map(() => 0), gains: {}, act: 0, seen: {}, votes: {} };
    go(s, "scene");
    return s;
  },

  pending: (s) => (s.phase === "read" ? missing(s.seen, everyone(s)) : s.phase === "accuse" ? missing(s.votes, everyone(s)) : []),
  secret: (s, seat) => (["talk", "accuse"].includes(s.phase) ? dossier(s, seat, s.act) : null),
  aside: (s) => [
    { t: "eyebrow", text: s.story.title },
    { t: "title", text: s.phase === "read" ? L("Everyone is reading their part.", "Cada um está lendo a sua parte.") : L("The accusations are being written.", "As acusações estão sendo escritas.") },
  ],

  view(s, seat) {
    switch (s.phase) {
      case "scene":
        return {
          blocks: [
            { t: "eyebrow", text: L("Read this out loud", "Leia em voz alta") },
            { t: "title", big: true, text: s.story.title },
            ...s.story.scene.map((text) => ({ t: "text", text })),
            { t: "buttons", items: [{ label: L("Hand out the characters", "Distribuir os personagens"), do: { type: "read" }, kind: "primary" }] },
          ],
        };
      case "read": {
        const first = s.act === 0;
        return {
          blocks: [
            ...(first ? dossier(s, seat, 0) : [
              { t: "eyebrow", text: L("{act} · You are {who}", "{act} · Você é {who}", { act: ACT_NAME[s.act], who: role(s, seat).name }) },
              { t: "title", text: L("New information, just for you", "Informação nova, só para você") },
              { t: "card", text: role(s, seat).acts[s.act] },
            ]),
            { t: "buttons", items: [{ label: L("I've read it", "Já li"), do: { type: "seen" }, kind: "primary" }] },
          ],
        };
      }
      case "talk":
        return {
          blocks: [
            { t: "eyebrow", text: ACT_NAME[s.act] },
            { t: "title", text: s.act === 0 ? L("Who's who", "Quem é quem") : L("New evidence", "Novas provas") },
            ...(s.act === 0 ? [{ t: "answers", items: everyone(s).map((i) => ({ seat: i, text: L("{n}, {w}", "{n}, {w}", { n: role(s, i).name, w: role(s, i).job }) })) }] : []),
            ...s.story.evidence[s.act].map((text) => ({ t: "card", label: L("Evidence", "Prova"), text })),
            { t: "note", text: TASK[s.act] },
            { t: "rules", title: L("Earlier evidence", "Provas anteriores"), items: s.act ? s.story.evidence.slice(0, s.act).flat() : [s.story.reminder] },
            { t: "buttons", items: [{ label: s.act < ACTS - 1 ? L("Go to {act}", "Ir para o {act}", { act: ACT_NAME[s.act + 1] }) : L("Time to accuse", "Hora de acusar"), do: { type: "read" }, kind: "primary" }] },
          ],
        };
      case "accuse":
        return {
          blocks: [
            { t: "eyebrow", text: L("Your secret accusation", "Sua acusação secreta") },
            { t: "title", text: seat === murderer(s) ? L("Point at somebody convincing", "Aponte alguém de forma convincente") : L("Who did it?", "Quem foi?") },
            { t: "pick", do: "accuse", options: seatOptions(s, everyone(s).filter((other) => other !== seat)).map((option) => ({ ...option, sub: role(s, option.seat).name })), confirm: L("I accuse them", "Eu acuso") },
          ],
        };
      case "result": {
        const who = murderer(s);
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.caught ? "confetti" : "boom" },
            { t: "eyebrow", text: s.caught ? L("Justice is done", "A justiça foi feita") : L("The murderer walks free", "O assassino escapou") },
            { t: "title", big: true, text: L("It was {who}", "Foi {who}", { who: s.players[who].name }) },
            { t: "text", text: L("Playing {role}, {job}.", "No papel de {role}, {job}.", { role: role(s, who).name, job: role(s, who).job }) },
            ...s.story.solution.map((text, i) => ({ t: "card", label: [L("What happened", "O que aconteceu"), L("How you could have known", "Como dava para saber")][i], text })),
            ...ballotBlocks(s),
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Take a bow", "Agradecer ao público"), do: { type: "end" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat }) {
    switch (action.type) {
      case "read":
        if (s.phase === "talk") {
          if (s.act === ACTS - 1) return go(s, "accuse");
          s.act += 1;
        }
        s.seen = {};
        return go(s, "read");
      case "seen":
        s.seen[seat] = true;
        if (!missing(s.seen, everyone(s)).length) go(s, "talk");
        return;
      case "accuse": {
        s.votes[seat] = action.value;
        if (missing(s.votes, everyone(s)).length) return;
        const who = murderer(s);
        const right = everyone(s).filter((voter) => voter !== who && s.votes[voter] === who);
        s.caught = right.length * 2 >= s.players.length - 1;
        right.forEach((voter) => addScore(s, voter, 2));
        if (!s.caught) addScore(s, who, 3);
        return go(s, "result");
      }
      case "end":
        s.over = true;
        s.step += 1;
    }
  },
};
