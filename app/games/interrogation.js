import { L, addScore, draw, go, missing, range, scoreBlock } from "../kit.js";

const QUESTIONS = 10;
const everyone = (s) => range(s.players.length);
const detectives = (s) => everyone(s).filter((seat) => seat !== s.suspect);

function newRound(s, rng) {
  s.round += 1;
  s.suspect = (s.round - 1) % s.players.length;
  s.item = draw(s);
  s.guilty = rng() < 0.5;
  Object.assign(s, { seen: {}, left: QUESTIONS, verdict: null, out: null, gains: {} });
  go(s, "brief");
}

const crime = (s) => ({ t: "card", label: L("The crime", "O crime", "El crimen"), text: s.item.crime });
function sheet(s, seat) {
  if (seat !== s.suspect) return [{ t: "title", text: L("Your file", "Seu dossiê", "Tu expediente") }, { t: "path", items: s.item.file }];
  return [
    s.guilty
      ? { t: "card", tone: "bad", label: L("You did it", "Você é culpado", "Lo hiciste tú"), text: s.item.guilty }
      : { t: "card", label: L("You're innocent", "Você é inocente", "Eres inocente"), text: s.item.innocent },
    ...(s.guilty ? [] : [{ t: "note", text: L("**Your secret:** {x}", "**Seu segredo:** {x}", "**Tu secreto:** {x}", { x: s.item.secret }) }]),
    { t: "text", text: L("If they ask about these, you have to admit it:", "Se perguntarem sobre isso, você tem que admitir:", "Si te preguntan por esto, tienes que admitirlo:") },
    { t: "path", items: s.item.truth },
    { t: "note", text: s.guilty
      ? L("Lie about everything else. Get away with it for 2 points.", "No resto, minta à vontade. Escapar vale 2 pontos.", "En lo demás, miente cuanto quieras. Salirte con la tuya vale 2 puntos.")
      : L("You can dodge, but you can't lie. Get cleared for 1 point, and 1 more if your secret stays safe.", "Pode desconversar, mas não mentir. Ser inocentado vale 1 ponto, e mais 1 se o segredo não vazar.", "Puedes evadir, pero no mentir. Que te crean vale 1 punto, y 1 más si nadie descubre tu secreto.") },
  ];
}

export default {
  id: "interrogation",
  name: L("The Interrogation", "Interrogatório", "El interrogatorio"),
  tagline: L("One of you is a suspect, guilty or not. The other has ten questions to work out which.", "Um de vocês é suspeito, culpado ou não. O outro tem dez perguntas pra descobrir.", "Una persona es sospechosa, culpable o no. La otra tiene diez preguntas para averiguarlo."),
  min: 2,
  max: 4,
  best: [2, 3],
  minutes: 10,
  passes: true,
  vibes: ["couples", "bluff", "talk"],
  crowd: ["family"],
  content: "interrogation.json",
  how: [
    L("The suspect secretly learns what they really did. The detectives get three suspicious facts.", "O suspeito descobre em segredo o que fez. Os detetives recebem três fatos suspeitos.", "El sospechoso descubre en secreto qué hizo. Los detectives reciben tres datos sospechosos."),
    L("Ask up to ten questions. The guilty can lie. The innocent can't, but they're hiding something too.", "São até dez perguntas. Culpado pode mentir. Inocente não, mas também esconde alguma coisa.", "Hagan hasta diez preguntas. Un culpable puede mentir. Un inocente no, pero también oculta algo."),
    L("Guilty or innocent? Give your verdict, then swap roles.", "Culpado ou inocente? Deem o veredito e troquem de papel.", "¿Culpable o inocente? Den su veredicto y cambien de papel."),
  ],
  options: [],

  setup({ players, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0) };
    newRound(s, rng);
    return s;
  },

  // The suspect has the most to read, so on a shared phone they start.
  pending: (s) => (s.phase === "prep" ? missing(s.seen, [s.suspect, ...detectives(s)]) : []),
  secret: (s, seat) => (["ask", "verdict"].includes(s.phase) ? sheet(s, seat) : null),
  aside: (s) => [crime(s), { t: "text", text: L("Everyone is studying their part.", "Cada um está estudando a sua parte.", "Cada quien está estudiando su parte.") }],

  view(s, seat) {
    const who = s.players[s.suspect].name;
    switch (s.phase) {
      case "brief":
        return {
          blocks: [
            { t: "eyebrow", text: L("Round {n}", "Rodada {n}", "Ronda {n}", { n: s.round }) },
            { t: "crown", seats: [s.suspect], plain: true },
            { t: "title", text: L("{who} is the suspect", "A suspeita recai sobre {who}", "La sospecha cae sobre {who}", { who }) },
            crime(s),
            { t: "buttons", items: [
              { label: L("Hand out the files", "Distribuir os dossiês", "Repartir los expedientes"), do: { type: "prep" }, kind: "primary" },
              { label: L("Different case", "Outro caso", "Otro caso"), do: { type: "swap" }, kind: "quiet" },
            ] },
          ],
        };
      case "prep":
        return { blocks: [{ t: "eyebrow", text: L("Only for {who}", "Só pra {who}", "Solo para {who}", { who: s.players[seat].name }) }, ...sheet(s, seat), { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary" }] }] };
      case "ask":
        return {
          steady: true,
          blocks: [
            crime(s),
            { t: "title", big: true, text: s.left === 1 ? L("1 question left", "Falta 1 pergunta", "Queda 1 pregunta") : s.left ? L("{n} questions left", "Faltam {n} perguntas", "Quedan {n} preguntas", { n: s.left }) : L("No more questions", "Acabaram as perguntas", "No hay más preguntas") },
            { t: "text", text: L("Everyone can look at their file again with the button at the top.", "Dá pra rever o dossiê no botão lá em cima.", "Pueden volver a ver su expediente con el botón de arriba.") },
            { t: "buttons", items: [
              ...(s.left ? [{ label: L("That's one question", "Foi uma pergunta", "Va una pregunta"), do: { type: "asked" }, open: true, kind: "primary" }] : []),
              { label: L("Give a verdict", "Dar o veredito", "Dar el veredicto"), do: { type: "judge" }, open: true, kind: s.left ? "quiet" : "primary" },
            ] },
          ],
        };
      case "verdict":
        return {
          blocks: [
            { t: "eyebrow", text: s.players.length > 2 ? L("Detectives, decide together", "Detetives, decidam juntos", "Detectives, decidan juntos") : L("Detective, it's your call", "Detetive, a decisão é sua", "Detective, tú decides") },
            { t: "title", big: true, text: L("Did {who} do it?", "Foi {who}?", "¿Fue {who}?", { who }) },
            { t: "pick", do: "verdict", layout: "sides", by: detectives(s)[0], options: [{ value: true, label: L("Guilty", "Culpado", "Culpable"), kind: "bad" }, { value: false, label: L("Innocent", "Inocente", "Inocente"), kind: "good" }], confirm: L("That's our verdict", "Esse é o veredito", "Ese es el veredicto") },
          ],
        };
      case "leak":
        return {
          tone: "color",
          blocks: [
            { t: "title", text: L("Innocent! But had you figured out the secret?", "Inocente! Mas vocês tinham descoberto o segredo?", "¡Inocente! ¿Pero habían descubierto el secreto?") },
            { t: "card", label: L("The secret in {who}'s file", "O segredo no dossiê de {who}", "El secreto en el expediente de {who}", { who }), text: s.item.secret, big: true },
            { t: "buttons", items: [
              { label: L("Yes, it came out", "Sim, vazou", "Sí, se supo"), do: { type: "leak", value: true }, kind: "bad" },
              { label: L("No, we missed it", "Não, passou batido", "No, se nos escapó"), do: { type: "leak", value: false }, kind: "good" },
            ] },
          ],
        };
      case "result": {
        const right = s.verdict === s.guilty;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: right ? "confetti" : "boom" },
            { t: "eyebrow", text: right ? L("The detectives got it right", "Os detetives acertaram", "Los detectives acertaron") : s.guilty ? L("Got away with it", "Escapou", "Se salió con la suya") : L("A terrible mistake", "Um erro terrível", "Un error terrible") },
            { t: "title", big: true, text: s.guilty ? L("{who} did it", "Foi {who}", "Fue {who}", { who }) : L("It wasn't {who}", "Não foi {who}", "No fue {who}", { who }) },
            { t: "card", label: L("From {who}'s file", "Do dossiê de {who}", "Del expediente de {who}", { who }), text: s.guilty ? s.item.guilty : s.item.innocent },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Swap roles", "Trocar os papéis", "Cambiar de papel"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "swap":
        s.item = draw(s);
        return go(s, "brief");
      case "prep":
        return go(s, "prep");
      case "seen":
        s.seen[seat] = true;
        if (!missing(s.seen, everyone(s)).length) go(s, "ask");
        return;
      case "asked":
        s.left -= 1;
        return;
      case "judge":
        return go(s, "verdict");
      case "verdict":
        s.verdict = action.value;
        if (s.guilty) {
          if (s.verdict) detectives(s).forEach((one) => addScore(s, one, 2));
          else addScore(s, s.suspect, 2);
          return go(s, "result");
        }
        if (s.verdict) return go(s, "result"); // the wrong person: nobody earns anything
        everyone(s).forEach((one) => addScore(s, one, 1));
        return go(s, "leak");
      case "leak":
        if (!action.value) addScore(s, s.suspect, 1);
        return go(s, "result");
      case "next":
        return newRound(s, rng);
    }
  },
};
