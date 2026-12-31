import { L, addScore, go, missing, range, scoreBlock, seatOptions, shuffle } from "../kit.js";
import { ballotBlocks } from "./suspects.js";

const ACTS = 3;
const everyone = (s) => range(s.players.length);
const role = (s, seat) => s.story.cast[s.cast[seat]];
const murderer = (s) => s.cast.indexOf(s.story.culprit);

const ACT_NAME = [L("Act one", "Primeiro ato", "Primer acto"), L("Act two", "Segundo ato", "Segundo acto"), L("Act three", "Terceiro ato", "Tercer acto")];
const TASK = [
  L("Introduce your characters one by one. Say who you are and where you were. Then start asking questions.", "Cada personagem se apresenta: quem é e onde estava. Depois, podem começar as perguntas.", "Cada personaje se presenta: quién es y dónde estaba. Después, empiecen con las preguntas."),
  L("Read the new evidence out loud. Compare your stories. One of them doesn't add up.", "Leiam as novas provas em voz alta. Comparem as histórias. Tem uma que não bate.", "Lean las pruebas nuevas en voz alta. Comparen las historias. Hay una que no cuadra."),
  L("That's all the evidence there is. Put it together, then accuse.", "Não tem mais nenhuma prova. Juntem as peças e acusem.", "Ya no hay más pruebas. Junten las piezas y acusen."),
];

// Everything this player knows so far.
function dossier(s, seat, upTo) {
  const me = role(s, seat);
  return [
    { t: "eyebrow", text: s.players[seat].name },
    { t: "title", text: L("You are {who}", "Você é {who}", "Eres {who}", { who: me.name }) },
    { t: "text", text: me.who },
    { t: "note", text: me.secret },
    ...me.acts.slice(0, upTo + 1).map((text, i) => ({ t: "card", label: ACT_NAME[i], text })).reverse(),
  ];
}

export default {
  id: "murder",
  name: L("Murder Night", "Noite do Crime", "La noche del crimen"),
  tagline: L("A murder mystery in three acts. Everyone plays a suspect with secrets, and one of you is guilty.", "Um mistério em três atos. Cada um faz um suspeito cheio de segredos, e alguém aqui é culpado.", "Un misterio en tres actos. Cada quien es un sospechoso con secretos, y alguien aquí es culpable."),
  min: 4,
  max: 7,
  best: [5, 7],
  minutes: 60,
  passes: true,
  vibes: ["talk", "bluff"],
  crowd: [],
  content: "murder.json",
  how: [
    L("Everyone plays a character with a secret. One of you is the murderer, and knows it.", "Cada um faz um personagem com um segredo. Uma pessoa aqui é culpada, e sabe disso.", "Cada quien hace un personaje con un secreto. Una persona aquí es culpable, y lo sabe."),
    L("In three acts, you get private information and new evidence. Talk, trade secrets and accuse.", "Em três atos, cada um recebe informações secretas e surgem novas provas. Conversem, negociem e acusem.", "En tres actos, cada quien recibe información secreta y salen pruebas nuevas. Hablen, negocien y acusen."),
    L("Only the murderer may lie. Everyone else can dodge a question, but never lie.", "Só quem matou pode mentir. Os outros podem fugir da pergunta, mas nunca mentir.", "Solo quien mató puede mentir. Los demás pueden esquivar una pregunta, pero nunca mentir."),
  ],
  options: [{
    id: "story", layout: "wrap", label: L("The case", "O caso", "El caso"), default: "murder_001",
    values: [
      { value: "murder_001", label: L("The Last Toast", "O Último Brinde", "El último brindis"), note: L("New Year's Eve at a vineyard. Good for a first time.", "Réveillon numa vinícola. Bom pra primeira vez.", "Fin de año en un viñedo. Ideal para la primera vez.") },
      { value: "murder_002", label: L("Curtain Call", "Cai o Pano", "Cae el telón"), note: L("Opening night at a theater. Trickier.", "Noite de estreia num teatro. Mais difícil.", "Noche de estreno en un teatro. Más difícil.") },
      { value: "murder_003", label: L("The Lighthouse", "O Farol", "El faro"), note: L("A storm, an island and an old sailor.", "Uma tempestade, uma ilha e um velho marinheiro.", "Una tormenta, una isla y un viejo marinero.") },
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
    { t: "title", text: s.phase === "read" ? L("Everyone is reading their part.", "Cada um está lendo a sua parte.", "Cada quien está leyendo su parte.") : L("The accusations are coming in.", "As acusações estão chegando.", "Están llegando las acusaciones.") },
  ],

  view(s, seat) {
    switch (s.phase) {
      case "scene":
        return {
          blocks: [
            { t: "eyebrow", text: L("Read this out loud", "Leia em voz alta", "Lee esto en voz alta") },
            { t: "title", big: true, text: s.story.title },
            ...s.story.scene.map((text) => ({ t: "text", text })),
            { t: "buttons", items: [{ label: L("Hand out the characters", "Distribuir os personagens", "Repartir los personajes"), do: { type: "read" }, kind: "primary" }] },
          ],
        };
      case "read": {
        const first = s.act === 0;
        return {
          blocks: [
            ...(first ? dossier(s, seat, 0) : [
              { t: "eyebrow", text: L("{act} · You are {who}", "{act} · Você é {who}", "{act} · Eres {who}", { act: ACT_NAME[s.act], who: role(s, seat).name }) },
              { t: "title", text: L("New information, just for you", "Informação nova, só pra você", "Información nueva, solo para ti") },
              { t: "card", text: role(s, seat).acts[s.act] },
            ]),
            { t: "buttons", items: [{ label: L("I've read it", "Já li", "Ya lo leí"), do: { type: "seen" }, kind: "primary" }] },
          ],
        };
      }
      case "talk":
        return {
          blocks: [
            { t: "eyebrow", text: ACT_NAME[s.act] },
            { t: "title", text: s.act === 0 ? L("Who's who", "Quem é quem", "Quién es quién") : L("New evidence", "Novas provas", "Pruebas nuevas") },
            ...(s.act === 0 ? [{ t: "answers", items: everyone(s).map((i) => ({ seat: i, text: L("{n}, {w}", "{n}, {w}", "{n}, {w}", { n: role(s, i).name, w: role(s, i).job }) })) }] : []),
            ...s.story.evidence[s.act].map((text) => ({ t: "card", label: L("Evidence", "Prova", "Prueba"), text })),
            { t: "note", text: TASK[s.act] },
            { t: "rules", title: s.act ? L("Earlier evidence", "Provas anteriores", "Pruebas anteriores") : L("The one rule", "A única regra", "La única regla"), items: s.act ? s.story.evidence.slice(0, s.act).flat() : [s.story.reminder] },
            { t: "buttons", items: [{ label: s.act < ACTS - 1 ? L("Next: {act}", "Próximo: {act}", "Siguiente: {act}", { act: ACT_NAME[s.act + 1] }) : L("Time to accuse", "Hora de acusar", "Hora de acusar"), do: { type: "read" }, kind: "primary" }] },
          ],
        };
      case "accuse":
        return {
          blocks: [
            { t: "eyebrow", text: L("Your secret accusation", "Sua acusação secreta", "Tu acusación secreta") },
            { t: "title", text: seat === murderer(s) ? L("Pick someone to take the blame", "Escolha em quem jogar a culpa", "Elige a quién echarle la culpa") : L("Who did it?", "Quem foi?", "¿Quién fue?") },
            { t: "pick", do: "accuse", options: seatOptions(s, everyone(s).filter((other) => other !== seat)).map((option) => ({ ...option, sub: role(s, option.seat).name })), confirm: L("Accuse", "Acusar", "Acusar") },
          ],
        };
      case "result": {
        const who = murderer(s);
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.caught ? "confetti" : "boom" },
            { t: "eyebrow", text: s.caught ? L("Justice is served", "Justiça feita", "Se hizo justicia") : L("The murderer walks free", "Crime sem castigo", "Crimen sin castigo") },
            { t: "title", big: true, text: L("It was {who}", "Foi {who}", "Fue {who}", { who: s.players[who].name }) },
            { t: "text", text: L("Playing {role}, {job}.", "No papel de {role}, {job}.", "En el papel de {role}, {job}.", { role: role(s, who).name, job: role(s, who).job }) },
            ...s.story.solution.map((text, i) => ({ t: "card", label: [L("What happened", "O que aconteceu", "Qué pasó"), L("How you could have known", "Como dava pra saber", "Cómo se podía saber")][i], text })),
            ...ballotBlocks(s),
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Take a bow", "Agradecer os aplausos", "Saludar al público"), do: { type: "end" }, kind: "primary" }] },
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
