// The question after a game, the feedback sheet and the links at the bottom of the shelf.
import { closeFeedback, feedback, gameEnded, links, openFeedback, sendFeedback } from "../feedback.js";
import { gameById } from "../games/index.js";
import { play, tx, _ } from "../lib.js";
import { html, useState } from "./h.js";
import { Sheet } from "./sheet.js";

const FACES = [
  ["bad", "😬", () => _("Not for us", "Não curtimos", "No nos gustó")],
  ["good", "🙂", () => _("Fun", "Legal", "Bien")],
  ["great", "🤩", () => _("Loved it", "Amamos", "Nos encantó")],
];
const REASONS = [
  ["rules", () => _("Confusing rules", "Regras confusas", "Reglas confusas")],
  ["slow", () => _("Too slow", "Muito lento", "Muy lento")],
  ["group", () => _("Not for this group", "Não é pra essa turma", "No es para este grupo")],
];

const Faces = ({ value, pick }) => html`<div class="moods">${FACES.map(([id, face, label]) => html`<button type="button" key=${id} aria-pressed=${value === id} onClick=${() => { play("tap"); pick(id); }}><span aria-hidden="true">${face}</span><small>${label()}</small></button>`)}</div>`;
const Reasons = ({ value, pick }) => html`<div class="chips">${REASONS.map(([id, label]) => html`<button type="button" class="chip" key=${id} aria-pressed=${value === id} onClick=${() => { play("tap"); pick(id); }}>${label()}</button>`)}</div>`;

export function Ask({ now, quick }) {
  const [open, setOpen] = useState(() => gameEnded(quick));
  if (!open) return null;
  const pick = (rating) => { setOpen(false); openFeedback({ game: now.id, players: now.players.length, rating, quick }); };
  return html`<aside class="ask">
    <b>${quick ? _("That was quick. What happened?", "Foi rápido. O que rolou?", "Qué rápido. ¿Qué pasó?") : _("How was this one?", "O que acharam desse?", "¿Qué les pareció este?")}</b>
    <${quick ? Reasons : Faces} pick=${pick} />
    <button class="btn quiet small" onClick=${() => setOpen(false)}>${quick ? _("Just looking around", "Só dando uma olhada", "Solo estábamos mirando") : _("Not now", "Agora não", "Ahora no")}</button>
  </aside>`;
}

const Support = () => html`<a class="btn primary support" href=${links.support} target="_blank" rel="noopener">☕ ${_("Buy us a coffee", "Pagar um café", "Invitar un café")}</a>`;

export function FeedbackSheet() {
  const { about } = feedback;
  const [rating, setRating] = useState(about.rating);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle");
  const game = gameById(about.game);
  const submit = async (event) => {
    event.preventDefault();
    setState("sending");
    try {
      await sendFeedback({ ...about, game, rating, message, email });
      setState("sent");
    } catch {
      setState("error");
    }
  };

  if (state === "sent") {
    const happy = links.support && (rating === "good" || rating === "great");
    return html`<${Sheet} title=${_("Thank you!", "Valeu!", "¡Gracias!")} onClose=${closeFeedback}>
      <p>${_("This is how the box gets better.", "É assim que a caixa melhora.", "Así es como mejora la caja.")}</p>
      ${happy && html`<p>${_("Game Box is free, with no ads. If it made your night, you can buy us a coffee.", "O Game Box é grátis e sem anúncio. Se ele animou a sua noite, dá pra pagar um café pra gente.", "Game Box es gratis y sin anuncios. Si te alegró la noche, puedes invitarnos un café.")}</p><${Support} />`}
      <button class="btn quiet" onClick=${closeFeedback}>${_("Back to it", "Voltar", "Volver")}</button>
    <//>`;
  }
  return html`<${Sheet} title=${game ? tx(game.name) : _("What do you think?", "O que você achou?", "¿Qué te parece?")} onClose=${closeFeedback}>
    <form class="feedback" onSubmit=${submit}>
      <${about.quick ? Reasons : Faces} value=${rating} pick=${setRating} />
      <label><b>${_("Anything to add?", "Quer contar mais?", "¿Quieres contar más?")}</b>
        <textarea rows="4" maxlength="2000" value=${message} onInput=${(event) => setMessage(event.currentTarget.value)} placeholder=${_("What worked, what didn't, what's missing", "O que funcionou, o que não, o que falta", "Qué funcionó, qué no, qué falta")}></textarea></label>
      <label><b>${_("Want a reply?", "Quer resposta?", "¿Quieres respuesta?")}</b>
        <input type="email" autocomplete="email" maxlength="120" value=${email} onInput=${(event) => setEmail(event.currentTarget.value)} placeholder=${_("Your email (optional)", "Seu e-mail (opcional)", "Tu correo (opcional)")} /></label>
      ${state === "error" && html`<p class="hint error" role="alert">${_("It didn't send. Check your connection and try again.", "Não deu pra enviar. Veja sua conexão e tente de novo.", "No se pudo enviar. Revisa tu conexión e intenta otra vez.")}</p>`}
      <button class="btn primary" disabled=${state === "sending" || !(rating || message.trim())}>${state === "sending" ? _("Sending…", "Enviando…", "Enviando…") : _("Send", "Enviar", "Enviar")}</button>
      <p class="hint">${game
        ? _("We also get the game, how many played, whether it ended early and your language. Never your names or answers from the game. FormSubmit delivers the message and can see your IP address.", "Também recebemos o jogo, quantas pessoas jogaram, se ele acabou antes da hora e o idioma. Nunca os nomes nem as respostas do jogo. Quem entrega a mensagem é o FormSubmit, que pode ver o seu endereço IP.", "También recibimos el juego, cuántas personas jugaron, si terminó antes de tiempo y el idioma. Nunca los nombres ni las respuestas del juego. FormSubmit entrega el mensaje y puede ver tu dirección IP.")
        : _("We also get your language. FormSubmit delivers the message and can see your IP address.", "Também recebemos o seu idioma. Quem entrega a mensagem é o FormSubmit, que pode ver o seu endereço IP.", "También recibimos tu idioma. FormSubmit entrega el mensaje y puede ver tu dirección IP.")}</p>
    </form>
  <//>`;
}

export const FooterLinks = () => (links.feedback || links.support) && html`<p class="footer-links">
  ${links.feedback && html`<button onClick=${() => openFeedback()}>${_("Tell us what you think", "Conta o que achou", "Cuéntanos qué te parece")}</button>`}
  ${links.support && html`<a href=${links.support} target="_blank" rel="noopener">☕ ${_("Buy us a coffee", "Pagar um café", "Invitar un café")}</a>`}</p>`;
