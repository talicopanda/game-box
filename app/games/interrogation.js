import { L, addScore, draw, go, missing, range, scoreBlock } from "../kit.js";

const QUESTIONS = 10;
const ARRIVALS = [3, 7]; // after this many questions, the detectives get another piece of evidence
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

// What really happened leaves traces, so these depend on the version being played.
const evidence = (s) => (s.item.traces?.[s.guilty ? "guilty" : "innocent"] ?? []).filter((_trace, i) => QUESTIONS - s.left >= ARRIVALS[i]);
const waitFor = (s) => ARRIVALS.map((n) => n - (QUESTIONS - s.left)).find((n) => n > 0) ?? null;
const heading = (text) => ({ t: "eyebrow", text });

const crime = (s) => ({ t: "card", label: L("The crime", "O crime", "El crimen"), text: s.item.crime });
function sheet(s, seat) {
  if (seat !== s.suspect) {
    const found = evidence(s);
    return [
      { t: "title", text: L("Your file", "Seu dossiê", "Tu expediente") },
      ...(found.length ? [heading(L("New evidence", "Provas novas", "Pruebas nuevas")), { t: "path", items: [...found].reverse() }] : []),
      heading(L("Why you suspect them", "Por que a suspeita", "Por qué hay sospechas")), { t: "path", items: s.item.file },
      heading(L("Only the culprit would know this", "Só quem fez saberia disso", "Solo quien lo hizo sabría esto")), { t: "path", items: s.item.scene ?? [] },
      { t: "note", text: L("An innocent person has an explanation for everything above. Ask for details: where, with whom, what was in it. Then see if the evidence fits.", "Quem é inocente tem uma explicação para tudo isso. Peça detalhes: onde, com quem, o que havia dentro. Depois veja se as provas combinam.", "Una persona inocente tiene explicación para todo lo de arriba. Pide detalles: dónde, con quién, qué había adentro. Luego mira si las pruebas encajan.") },
    ];
  }
  return [
    s.guilty
      ? { t: "card", tone: "bad", label: L("You did it", "Você é culpado", "Lo hiciste tú"), text: s.item.guilty }
      : { t: "card", label: L("You're innocent", "Você é inocente", "Eres inocente"), text: s.item.innocent },
    ...(s.guilty ? [] : [{ t: "note", text: L("**Your secret:** {x}", "**Seu segredo:** {x}", "**Tu secreto:** {x}", { x: s.item.secret }) }]),
    { t: "text", text: L("If they ask about these, you have to admit it:", "Se perguntarem sobre isso, você tem que admitir:", "Si te preguntan por esto, tienes que admitirlo:") },
    { t: "path", items: s.item.truth },
    ...(s.guilty ? [heading(L("Only the culprit knows this, so don't let it slip:", "Só quem fez sabe disso, então não deixe escapar:", "Solo quien lo hizo sabe esto, así que no se te escape:")), { t: "path", items: s.item.scene ?? [] }] : []),
    { t: "note", text: s.guilty
      ? L("You can lie about everything else, but have a story ready: the detectives will get more evidence. Not being caught is worth 2 points.", "No resto, você pode mentir, mas tenha uma história pronta: os detetives vão receber mais provas. Escapar vale 2 pontos.", "En lo demás puedes mentir, pero ten lista una historia: los detectives recibirán más pruebas. Escapar vale 2 puntos.")
      : L("You can avoid a question, but you can't lie. Being cleared is worth 1 point, and there's 1 more for you if the secret stays safe, or for the detectives if they work it out.", "Você pode evitar uma pergunta, mas não pode mentir. Ser considerado inocente vale 1 ponto. Há mais 1: seu, se o segredo não for descoberto, ou dos detetives, se for.", "Puedes evadir, pero no mentir. Que te crean vale 1 punto, y hay 1 más: para ti, si el secreto queda a salvo, o para los detectives, si lo descubren.") },
  ];
}

export default {
  id: "interrogation",
  name: L("The Interrogation", "Interrogatório", "El interrogatorio"),
  tagline: L("One of you is a suspect, guilty or not. The other has ten questions to work out which.", "Um de vocês é suspeito, culpado ou não. O outro tem dez perguntas para descobrir.", "Una persona es sospechosa, culpable o no. La otra tiene diez preguntas para averiguarlo."),
  min: 2,
  max: 4,
  best: [2, 3],
  minutes: 10,
  passes: true,
  vibes: ["couples", "bluff", "talk"],
  crowd: ["family"],
  content: "interrogation.json",
  how: [
    L("The suspect secretly learns what they really did. The detectives get a file on the crime.", "O suspeito descobre em segredo o que fez. Os detetives recebem um dossiê do crime.", "El sospechoso descubre en secreto qué hizo. Los detectives reciben un expediente del crimen."),
    L("Ask up to ten questions. New evidence comes in after the third and the seventh. The guilty can lie. The innocent can't, but they're hiding something.", "São até dez perguntas, com novas provas depois da terceira e da sétima. Quem é culpado pode mentir. Quem é inocente não pode, mas esconde algo.", "Hagan hasta diez preguntas. Llegan pruebas nuevas después de la tercera y la séptima. Un culpable puede mentir. Un inocente no, pero oculta algo."),
    L("Guilty or innocent? Give your verdict, find out what really happened, then swap roles.", "Culpado ou inocente? Deem o veredito, descubram o que aconteceu de verdade e troquem de papel.", "¿Culpable o inocente? Den su veredicto, descubran qué pasó de verdad y cambien de papel."),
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
        return { blocks: [{ t: "eyebrow", text: L("Only for {who}", "Só para {who}", "Solo para {who}", { who: s.players[seat].name }) }, ...sheet(s, seat), { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary" }] }] };
      case "ask": {
        const found = evidence(s);
        const soon = waitFor(s);
        const mine = seat != null && seat !== s.suspect;
        return {
          steady: true,
          blocks: [
            crime(s),
            { t: "title", text: s.left === 1 ? L("1 question left", "Falta 1 pergunta", "Queda 1 pregunta") : s.left ? L("{n} questions left", "Faltam {n} perguntas", "Quedan {n} preguntas", { n: s.left }) : L("No more questions", "Acabaram as perguntas", "No hay más preguntas") },
            ...(found.length ? [{ t: "note", text: L("**New evidence for the detectives: {n} of {m}.** It's in the file, at the top.", "**Novas provas para os detetives: {n} de {m}.** Estão no dossiê, no botão do alto.", "**Pruebas nuevas para los detectives: {n} de {m}.** Están en el expediente, arriba.", { n: found.length, m: ARRIVALS.length }) }] : []),
            ...(mine && found.length ? [{ t: "path", items: [...found].reverse() }] : []),
            { t: "text", text: soon == null ? L("Everyone can look at their file again with the button at the top.", "Vocês podem rever o dossiê no botão do alto.", "Pueden volver a ver su expediente con el botón de arriba.")
              : soon === 1 ? L("One more question and new evidence comes in. Files are behind the button at the top.", "Falta uma pergunta para a próxima prova. O dossiê fica no botão do alto.", "Una pregunta más y llega una prueba nueva. El expediente está en el botón de arriba.")
                : L("New evidence comes in after {n} more questions. Files are behind the button at the top.", "Faltam {n} perguntas para a próxima prova. O dossiê fica no botão do alto.", "Faltan {n} preguntas para la próxima prueba. El expediente está en el botón de arriba.", { n: soon }) },
            { t: "buttons", items: [
              ...(s.left ? [{ label: L("That's one question", "Foi uma pergunta", "Va una pregunta"), do: { type: "asked" }, open: true, kind: "primary" }] : []),
              { label: L("Give a verdict", "Dar o veredito", "Dar el veredicto"), do: { type: "judge" }, open: true, kind: s.left ? "quiet" : "primary" },
            ] },
          ],
        };
      }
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
              { label: L("Yes, we worked it out", "Sim, descobrimos", "Sí, lo descubrimos"), do: { type: "leak", value: true }, kind: "bad" },
              { label: L("No, we didn't", "Não descobrimos", "No lo descubrimos"), do: { type: "leak", value: false }, kind: "good" },
            ] },
          ],
        };
      case "result": {
        const right = s.verdict === s.guilty;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: right ? "confetti" : "boom" },
            { t: "eyebrow", text: right ? L("The detectives got it right", "Os detetives acertaram", "Los detectives acertaron") : s.guilty ? L("Not caught", "Não descobriram", "No lo descubrieron") : L("A terrible mistake", "Um erro terrível", "Un error terrible") },
            { t: "title", big: true, text: s.guilty ? L("{who} did it", "Foi {who}", "Fue {who}", { who }) : L("It wasn't {who}", "Não foi {who}", "No fue {who}", { who }) },
            { t: "card", label: L("What {who} really did", "O que {who} fez de verdade", "Lo que {who} hizo de verdad", { who }), text: s.guilty ? s.item.guilty : s.item.innocent, ...(s.guilty ? {} : { sub: s.item.secret }) },
            ...(s.item.traces ? [{ t: "rules", open: true, title: L("The evidence", "As provas", "Las pruebas"), items: s.item.traces[s.guilty ? "guilty" : "innocent"] }] : []),
            ...(!s.guilty && s.item.real ? [{ t: "card", label: L("So who was it?", "Então, quem foi?", "Entonces, ¿quién fue?"), text: s.item.real }] : []),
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
        if (action.value) detectives(s).forEach((one) => addScore(s, one, 1));
        else addScore(s, s.suspect, 1);
        return go(s, "result");
      case "next":
        return newRound(s, rng);
    }
  },
};
