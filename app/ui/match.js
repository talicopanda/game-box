// The questions behind "Help us choose". What the answers mean is in app/match.js.
import { choices } from "../match.js";
import { buzz, play, _ } from "../lib.js";
import { cx, html, useState } from "./h.js";
import { Sheet } from "./sheet.js";

const ASK = {
  count: () => _("How many of you?", "Quantas pessoas?", "¿Cuántas personas?"),
  who: () => _("Who's playing?", "Quem tá jogando?", "¿Quiénes juegan?"),
  mood: () => _("What are you in the mood for?", "Vocês tão a fim de quê?", "¿De qué tienen ganas?"),
  phones: () => _("What about phones?", "E os celulares?", "¿Y los celulares?"),
  time: () => _("How long have you got?", "Quanto tempo vocês têm?", "¿Cuánto tiempo tienen?"),
};

// [picture, short name for afterwards, what the button says]
const SAY = {
  couple: () => ["💞", _("Couple", "Casal", "Pareja"), _("A couple", "Um casal", "Una pareja")],
  friends: () => ["🍻", _("Friends", "Amigos", "Amigos"), _("Friends", "Amigos", "Amigos")],
  family: () => ["🏡", _("Family", "Família", "Familia"), _("Family, kids too", "Família, com crianças", "Familia, con niños")],
  new: () => ["👋", _("Just met", "Gente nova", "Recién conocidos"), _("People who just met", "Gente que acabou de se conhecer", "Gente que se acaba de conocer")],
  loud: () => ["🤣", _("Laughing", "Dar risada", "Reírse"), _("Laughing and yelling", "Rir e fazer bagunça", "Reír y hacer ruido")],
  bluff: () => ["🤥", _("Bluffing", "Blefar", "Engañar"), _("Lying to each other", "Mentir na cara dura", "Mentir con descaro")],
  brain: () => ["🧠", _("Thinking", "Pensar", "Pensar"), _("Using our heads", "Quebrar a cabeça", "Usar la cabeza")],
  talk: () => ["💬", _("Good talks", "Conversar", "Charlar"), _("A good conversation", "Uma boa conversa", "Una buena charla")],
  team: () => ["🤝", _("Teaming up", "Jogar junto", "En equipo"), _("Playing as a team", "Jogar em time", "Jugar en equipo")],
  any: () => ["🎁", _("Any mood", "Qualquer clima", "Lo que sea"), _("Surprise us", "Surpreenda a gente", "Sorpréndenos")],
  one: () => ["📱", _("One phone", "Um celular só", "Un solo celular"), _("Just this one", "Só este aqui", "Solo este")],
  each: () => ["📲", _("A phone each", "Um celular cada", "Un celular cada quien"), _("Everyone has theirs", "Cada um com o seu", "Cada quien con el suyo")],
  quick: () => ["⚡", _("Quick", "Rapidinho", "Rápido"), _("Something quick", "Uma coisa rápida", "Algo rápido")],
  some: () => ["⏳", _("Some time", "Com calma", "Con calma"), _("15 or 20 minutes", "Uns 15 ou 20 minutos", "Unos 15 o 20 minutos")],
  long: () => ["🌙", _("All evening", "A noite toda", "Toda la noche"), _("All evening", "A noite toda", "Toda la noche")],
};
const most = (n) => (n === 8 ? "7+" : String(n));
export const nameOf = (id, value) => (id === "count" ? _(`${most(value)} people`, `${most(value)} pessoas`, `${most(value)} personas`) : `${SAY[value]()[0]} ${SAY[value]()[1]}`);

// `known` is what doesn't need asking. One tap answers and moves on.
// Every question can be skipped, and the games can be shown at any point.
export const TOPICS = {
  count: () => _("How many", "Quantos", "Cuántos"),
  who: () => _("Who", "Quem", "Quiénes"),
  mood: () => _("Mood", "Clima", "Ganas"),
  phones: () => _("Phones", "Celulares", "Celulares"),
  time: () => _("Time", "Tempo", "Tiempo"),
};
export function Quiz({ steps, known, onDone, onClose }) {
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState(known);
  const id = steps[at];
  const pick = (value) => {
    play("tap");
    buzz();
    const { [id]: _old, ...next } = answers;
    if (value != null) next[id] = value;
    setAnswers(next);
    if (at + 1 < steps.length) setAt(at + 1); else onDone(next);
  };
  return html`<${Sheet} title=${_("Help us choose", "Ajuda a escolher", "Ayuda a elegir")} onClose=${onClose}>
    <section class="quiz" key=${id} aria-live="polite">
      ${steps.length > 1 && html`<p class="quiz-steps" role="img" aria-label=${`${at + 1} / ${steps.length}`}>${steps.map((step, i) => html`<i key=${step} class=${cx(i <= at && "on")}></i>`)}</p>`}
      <h3>${ASK[id]()}</h3>
      <div class=${cx("quiz-options", id === "count" && "count")}>${choices(id, answers).map((value) => html`<button key=${value} aria-pressed=${answers[id] === value} onClick=${() => pick(value)}>
        ${id === "count" ? html`<b>${most(value)}</b>` : html`<i aria-hidden="true">${SAY[value]()[0]}</i><span>${SAY[value]()[2]}</span>`}</button>`)}</div>
      <div class="pairs">${at > 0 && html`<button class="btn quiet" onClick=${() => setAt(at - 1)}>${_("Back", "Voltar", "Volver")}</button>`}
        <button class="btn quiet skip" onClick=${() => pick(null)}>${_("Doesn't matter", "Tanto faz", "Da igual")}</button></div>
      ${at + 1 < steps.length && Object.keys(answers).length > 0 && html`<button class="btn plain enough" onClick=${() => { play("tap"); onDone(answers); }}>${_("That's enough, show games", "Já deu, mostrar os jogos", "Ya está, mostrar los juegos")}</button>`}
    </section>
  <//>`;
}
