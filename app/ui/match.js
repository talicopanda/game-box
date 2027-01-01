// The questions behind "Help us choose". What the answers mean is in app/match.js.
import { choices } from "../match.js";
import { buzz, play, _ } from "../lib.js";
import { cx, html, useState } from "./h.js";
import { Sheet } from "./sheet.js";

const ASK = {
  count: () => _("How many of you?", "Quantas pessoas?", "¿Cuántas personas?"),
  who: () => _("Who's playing?", "Quem vai jogar?", "¿Quiénes juegan?"),
  mood: () => _("What kind of game?", "Que tipo de jogo?", "¿Qué tipo de juego?"),
  phones: () => _("How many phones?", "Quantos celulares?", "¿Cuántos celulares?"),
  time: () => _("How much time do you have?", "Quanto tempo vocês têm?", "¿Cuánto tiempo tienen?"),
};

// [picture, short name for afterwards, what the button says]
const SAY = {
  couple: () => ["💞", _("Couple", "Casal", "Pareja"), _("A couple", "Um casal", "Una pareja")],
  friends: () => ["🍻", _("Friends", "Amigos", "Amigos"), _("Friends", "Amigos", "Amigos")],
  family: () => ["🏡", _("Family", "Família", "Familia"), _("Family, kids too", "Família, com crianças", "Familia, con niños")],
  new: () => ["👋", _("Just met", "Grupo novo", "Grupo nuevo"), _("People who just met", "Pessoas que acabaram de se conhecer", "Personas que se acaban de conocer")],
  loud: () => ["🤣", _("Lively", "Animado", "Animado"), _("Something lively", "Algo animado", "Algo animado")],
  bluff: () => ["🤥", _("Bluffing", "Blefe", "Engaño"), _("Bluffing and deduction", "Blefe e dedução", "Engaño y deducción")],
  brain: () => ["🧠", _("Thinking", "Pensar", "Pensar"), _("Something to think about", "Algo para pensar", "Algo para pensar")],
  talk: () => ["💬", _("Conversation", "Conversa", "Conversación"), _("A good conversation", "Uma boa conversa", "Una buena charla")],
  team: () => ["🤝", _("Teams", "Em equipe", "En equipo"), _("Playing as a team", "Jogar em equipe", "Jugar en equipo")],
  any: () => ["🎁", _("Any kind", "Qualquer tipo", "Cualquier tipo"), _("Any kind", "Qualquer tipo", "Cualquier tipo")],
  one: () => ["📱", _("One phone", "Um só celular", "Un solo celular"), _("Just this one", "Só este", "Solo este")],
  each: () => ["📲", _("A phone each", "Um celular por pessoa", "Un celular por persona"), _("Everyone has theirs", "Cada um com o seu", "Cada quien con el suyo")],
  quick: () => ["⚡", _("Quick", "Rápido", "Rápido"), _("Something quick", "Algo rápido", "Algo rápido")],
  some: () => ["⏳", _("15–20 min", "15–20 min", "15–20 min"), _("15 or 20 minutes", "15 ou 20 minutos", "15 o 20 minutos")],
  long: () => ["🌙", _("All evening", "A noite toda", "Toda la noche"), _("All evening", "A noite toda", "Toda la noche")],
};
const most = (n) => (n === 8 ? "7+" : String(n));
export const nameOf = (id, value) => (id === "count" ? _(`${most(value)} people`, `${most(value)} pessoas`, `${most(value)} personas`) : `${SAY[value]()[0]} ${SAY[value]()[1]}`);

// `known` is what doesn't need asking. One tap answers and moves on.
// Every question can be skipped, and the games can be shown at any point.
export const TOPICS = {
  count: () => _("How many", "Quantos", "Cuántos"),
  who: () => _("Who", "Quem", "Quiénes"),
  mood: () => _("Kind", "Tipo", "Tipo"),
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
  return html`<${Sheet} title=${_("Help us choose", "Ajuda para escolher", "Ayuda para elegir")} onClose=${onClose}>
    <section class="quiz" key=${id} aria-live="polite">
      ${steps.length > 1 && html`<p class="quiz-steps" role="img" aria-label=${`${at + 1} / ${steps.length}`}>${steps.map((step, i) => html`<i key=${step} class=${cx(i <= at && "on")}></i>`)}</p>`}
      <h3>${ASK[id]()}</h3>
      <div class=${cx("quiz-options", id === "count" && "count")}>${choices(id, answers).map((value) => html`<button key=${value} aria-pressed=${answers[id] === value} onClick=${() => pick(value)}>
        ${id === "count" ? html`<b>${most(value)}</b>` : html`<i aria-hidden="true">${SAY[value]()[0]}</i><span>${SAY[value]()[2]}</span>`}</button>`)}</div>
      <div class="pairs">${at > 0 && html`<button class="btn quiet" onClick=${() => setAt(at - 1)}>${_("Back", "Voltar", "Volver")}</button>`}
        <button class="btn quiet skip" onClick=${() => pick(null)}>${_("No preference", "Sem preferência", "Sin preferencia")}</button></div>
      ${at + 1 < steps.length && Object.keys(answers).length > 0 && html`<button class="btn plain enough" onClick=${() => { play("tap"); onDone(answers); }}>${_("Show games", "Mostrar os jogos", "Mostrar los juegos")}</button>`}
    </section>
  <//>`;
}
