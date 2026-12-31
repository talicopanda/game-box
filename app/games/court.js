import { L, draw, go, missing, names, range } from "../kit.js";

export const GUILTY = "guilty";
export const INNOCENT = "not_guilty";
const everyone = (s) => range(s.players.length);
const side = (s, verdict) => everyone(s).filter((seat) => s.votes[seat] === verdict);
const caseNumber = (s) => L("Case #{n}", "Caso nº {n}", "Caso n.º {n}", { n: s.item.id.split("_").pop() });

function newCase(s) {
  s.round += 1;
  s.item = draw(s);
  s.votes = {};
  s.earlier = null;
  s.prompt = 0;
  go(s, "case");
}

const brief = (s) => [{ t: "eyebrow", text: caseNumber(s) }, { t: "title", text: s.item.title }, { t: "text", text: s.item.scenario }];
const prompts = (s) => (s.item.debate_prompts?.length ? s.item.debate_prompts : s.prompts);
const teams = (s) => ({ t: "sides", a: { label: L("Guilty", "Culpado", "Culpable"), seats: side(s, GUILTY), kind: "bad" }, b: { label: L("Not guilty", "Inocente", "Inocente"), seats: side(s, INNOCENT), kind: "good" } });
const nextButton = (kind = "primary") => ({ label: L("Next case", "Próximo caso", "Siguiente caso"), do: { type: "next" }, kind });

export default {
  id: "court",
  name: L("Petty Court", "Tribunal das Tretas", "Tribunal de tonterías"),
  tagline: L("Hear a tiny everyday crime, vote guilty or not guilty in secret, then defend your verdict.", "Ouçam um crime minúsculo do dia a dia, votem culpado ou inocente em segredo e defendam o veredito.", "Escuchen un crimen diminuto de todos los días, voten en secreto y defiendan su veredicto."),
  min: 2,
  max: 12,
  best: [2, 6],
  minutes: 10,
  passes: true,
  vibes: ["couples", "talk"],
  crowd: ["new"],
  content: "court.json",
  how: [
    L("Hear the case: stolen fries, secret episodes, unforgivable texts.", "Ouçam o caso: batatas roubadas, episódios vistos às escondidas, mensagens imperdoáveis.", "Escuchen el caso: papas robadas, episodios vistos a escondidas, mensajes imperdonables."),
    L("Everyone votes guilty or not guilty in secret.", "Todo mundo vota em segredo: culpado ou inocente.", "Cada quien vota en secreto: culpable o inocente."),
    L("If you disagree, court is in session. Make your case, then vote again if anyone wavers.", "Deu divergência? O tribunal entra em sessão. Argumentem e votem de novo se alguém balançar.", "¿No hay acuerdo? Se abre la sesión. Argumenten y voten otra vez si alguien duda."),
  ],
  options: [{ id: "categories", type: "categories", label: L("Cases", "Casos", "Casos"), default: null }],

  setup({ players, content, deck }) {
    const s = { players, deck, pos: 0, round: 0, prompts: content.defaultDebatePrompts };
    newCase(s);
    return s;
  },

  pending: (s) => (s.phase === "vote" ? missing(s.votes, everyone(s)) : []),
  aside: brief,

  view(s) {
    switch (s.phase) {
      case "case":
        return {
          blocks: [...brief(s), { t: "card", text: s.item.question, big: true }, {
            t: "buttons",
            items: [{ label: L("Vote in secret", "Votar em segredo", "Votar en secreto"), do: { type: "vote" }, kind: "primary" }, { label: L("Dismiss this case", "Arquivar esse caso", "Archivar este caso"), do: { type: "next" }, kind: "quiet" }],
          }],
        };
      case "vote":
        return {
          blocks: [
            { t: "eyebrow", text: s.item.title }, { t: "card", text: s.item.question, big: true },
            { t: "pick", do: "verdict", layout: "sides", confirm: L("Bang the gavel", "Bater o martelo", "Dar el martillazo"), options: [{ value: GUILTY, label: L("Guilty", "Culpado", "Culpable"), kind: "bad" }, { value: INNOCENT, label: L("Not guilty", "Inocente", "Inocente"), kind: "good" }] },
          ],
        };
      case "reveal": {
        const guilty = side(s, GUILTY);
        const split = guilty.length && guilty.length < s.players.length;
        const swayed = s.earlier ? everyone(s).filter((seat) => s.earlier[seat] !== s.votes[seat]) : [];
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: split ? "boom" : "confetti" },
            { t: "eyebrow", text: s.item.title },
            { t: "title", big: true, text: split ? L("The court is divided", "O tribunal está dividido", "El tribunal está dividido") : guilty.length ? L("Guilty as charged", "Culpado. Sem recurso.", "Culpable. Sin apelación.") : L("Not guilty!", "Inocente!", "¡Inocente!") },
            ...(split ? [teams(s)] : [{ t: "text", text: L("Unanimous. Suspiciously so.", "Decisão unânime. Muito suspeito.", "Decisión unánime. Qué sospechoso.") }]),
            ...(s.earlier ? [{ t: "text", text: swayed.length ? L("{who} had a change of heart.", "Mudança de voto: {who}.", "Cambio de voto: {who}.", { who: names(s, swayed) }) : L("Nobody budged an inch.", "Ninguém cedeu um milímetro.", "Nadie cedió ni un milímetro.") }] : []),
            { t: "buttons", items: split && !s.earlier ? [{ label: L("Court is in session", "Abrir a sessão", "Abrir la sesión"), do: { type: "debate" }, kind: "primary" }, nextButton("quiet")] : [nextButton()] },
          ],
        };
      }
      case "debate": {
        const list = prompts(s);
        const last = s.prompt >= list.length - 1;
        return {
          blocks: [
            { t: "eyebrow", text: L("Court is in session · {a}/{b}", "Sessão aberta · {a}/{b}", "Sesión abierta · {a}/{b}", { a: s.prompt + 1, b: list.length }) },
            { t: "card", text: list[s.prompt], big: true },
            teams(s),
            { t: "buttons", items: [
              { label: last ? L("Wrap up", "Encerrar", "Concluir") : L("Next", "Próxima", "Siguiente"), do: { type: "more" }, kind: "primary" },
              ...(last ? [] : [{ label: L("Skip to the end", "Pular pro fim", "Saltar al final"), do: { type: "close" }, kind: "quiet" }]),
            ] },
          ],
        };
      }
      case "closing":
        return {
          blocks: [
            { t: "eyebrow", text: L("Final question", "Última pergunta", "Última pregunta") },
            { t: "title", big: true, text: L("Has anyone changed their mind?", "Alguém mudou de ideia?", "¿Alguien cambió de opinión?") },
            { t: "buttons", items: [{ label: L("Vote again", "Votar de novo", "Votar otra vez"), do: { type: "revote" }, kind: "primary" }, nextButton("quiet")] },
          ],
        };
    }
  },

  act(s, action, { seat }) {
    switch (action.type) {
      case "vote":
        return go(s, "vote");
      case "verdict":
        s.votes[seat] = action.value;
        if (!missing(s.votes, everyone(s)).length) go(s, "reveal");
        return;
      case "debate":
        return go(s, "debate");
      case "more":
        s.prompt += 1;
        return go(s, s.prompt < prompts(s).length ? "debate" : "closing");
      case "close":
        return go(s, "closing");
      case "revote":
        s.earlier = s.votes;
        s.votes = {};
        return go(s, "vote");
      case "next":
        return newCase(s);
    }
  },
};
