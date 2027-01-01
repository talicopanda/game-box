// The question after a game, the feedback sheet and the links at the bottom of the shelf.
import { closeFeedback, feedback, gameEnded, letter, links, mailTo, openFeedback, profile } from "../feedback.js";
import { gameById } from "../games/index.js";
import { play, tx, _ } from "../lib.js";
import { html, useState } from "./h.js";
import { Sheet } from "./sheet.js";

const FACES = [
  ["bad", "😬", () => _("Didn't like it", "Não gostamos", "No nos gustó")],
  ["good", "🙂", () => _("Good", "Bom", "Bien")],
  ["great", "🤩", () => _("Loved it", "Adoramos", "Nos encantó")],
];
const REASONS = [
  ["rules", () => _("Confusing rules", "Regras confusas", "Reglas confusas")],
  ["slow", () => _("Too slow", "Muito lento", "Muy lento")],
  ["group", () => _("Not for this group", "Não combina com este grupo", "No es para este grupo")],
];

const Faces = ({ value, pick }) => html`<div class="moods">${FACES.map(([id, face, label]) => html`<button type="button" key=${id} aria-pressed=${value === id} onClick=${() => { play("tap"); pick(id); }}><span aria-hidden="true">${face}</span><small>${label()}</small></button>`)}</div>`;
const Reasons = ({ value, pick }) => html`<div class="chips">${REASONS.map(([id, label]) => html`<button type="button" class="chip" key=${id} aria-pressed=${value === id} onClick=${() => { play("tap"); pick(id); }}>${label()}</button>`)}</div>`;

export function Ask({ now, quick }) {
  const [open, setOpen] = useState(() => gameEnded(quick));
  if (!open) return null;
  const pick = (rating) => { setOpen(false); openFeedback({ game: now.id, players: now.players.length, rating, quick }); };
  return html`<aside class="ask">
    <b>${quick ? _("The game ended early. What happened?", "O jogo acabou cedo. O que aconteceu?", "El juego terminó pronto. ¿Qué pasó?") : _("How was this game?", "O que acharam deste jogo?", "¿Qué les pareció este juego?")}</b>
    <${quick ? Reasons : Faces} pick=${pick} />
    <button class="btn quiet small" onClick=${() => setOpen(false)}>${quick ? _("We were just looking", "Só estávamos olhando", "Solo estábamos mirando") : _("Not now", "Agora não", "Ahora no")}</button>
  </aside>`;
}

const Support = () => html`<a class="btn primary support" href=${links.support} target="_blank" rel="noopener">☕ ${_("Buy us a coffee", "Pagar um café", "Invitar un café")}</a>`;

export function FeedbackSheet() {
  const { about } = feedback;
  const [rating, setRating] = useState(about.rating);
  const [message, setMessage] = useState("");
  const [went, setWent] = useState(null); // "email", "instagram" or "copied"
  const { email, instagram } = links.feedback;
  const game = gameById(about.game);
  const label = [...FACES.map(([id, face, name]) => [id, () => `${face} ${name()}`]), ...REASONS].find(([id]) => id === rating)?.[1]();
  const { players: n } = about;
  const mail = letter({
    title: game && tx(game.name), message,
    about: [label, game && _(`${n} players`, `${n} pessoas`, `${n} personas`), about.quick && _("ended early", "acabou antes da hora", "terminó antes de tiempo")],
  });
  // Instagram can't be opened with a message already written, so it waits in the clipboard.
  const copy = async () => {
    setWent("instagram");
    if (!mail.body) return;
    try { await navigator.clipboard.writeText(mail.body); setWent("copied"); } catch { /* they can still type it */ }
  };

  if (went) {
    const happy = links.support && (rating === "good" || rating === "great");
    return html`<${Sheet} title=${_("Thank you!", "Obrigado!", "¡Gracias!")} onClose=${closeFeedback}>
      <p>${went === "email" ? _("Your email app should be open. Send the message from there.", "Seu aplicativo de e-mail deve ter aberto. Envie a mensagem por lá.", "Tu app de correo debería estar abierta. Envía el mensaje desde ahí.")
        : went === "copied" ? _(`Your message is copied. Paste it in a message to @${instagram}.`, `Sua mensagem foi copiada. Cole em uma mensagem para @${instagram}.`, `Tu mensaje está copiado. Pégalo en un mensaje para @${instagram}.`)
        : _(`Send a message to @${instagram}.`, `Envie uma mensagem para @${instagram}.`, `Envía un mensaje a @${instagram}.`)}</p>
      ${went === "email" && html`<p class="hint">${_("Nothing opened? Write to", "Não abriu? Escreva para", "¿No se abrió nada? Escribe a")} <b class="address">${email}</b></p>`}
      ${happy && html`<p>${_("Game Box is free and has no ads. If you enjoyed it, you can buy us a coffee.", "O Game Box é gratuito e não tem anúncios. Se você gostou, pode nos pagar um café.", "Game Box es gratis y no tiene anuncios. Si te gustó, puedes invitarnos un café.")}</p><${Support} />`}
      <button class="btn quiet" onClick=${closeFeedback}>${_("Back", "Voltar", "Volver")}</button>
    <//>`;
  }
  return html`<${Sheet} title=${game ? tx(game.name) : _("What do you think?", "O que você achou?", "¿Qué te parece?")} onClose=${closeFeedback}>
    <div class="feedback">
      <${about.quick ? Reasons : Faces} value=${rating} pick=${setRating} />
      <label><b>${_("Anything to add?", "Quer acrescentar algo?", "¿Quieres agregar algo?")}</b>
        <textarea rows="4" maxlength="1000" value=${message} onInput=${(event) => setMessage(event.currentTarget.value)} placeholder=${_("What worked, what didn't, what's missing", "O que funcionou, o que não funcionou, o que falta", "Qué funcionó, qué no, qué falta")}></textarea></label>
      ${email && html`<a class="btn primary" href=${mailTo(email, mail)} onClick=${() => { play("tap"); setWent("email"); }}>${_("Send by email", "Enviar por e-mail", "Enviar por correo")}</a>`}
      ${instagram && html`<a class=${email ? "btn plain" : "btn primary"} href=${profile(instagram)} target="_blank" rel="noopener" onClick=${() => { play("tap"); copy(); }}>${_("Send on Instagram", "Enviar pelo Instagram", "Enviar por Instagram")}</a>`}
      <p class="hint">${_("This opens on your phone, from your own account. You'll see everything before you send it.", "Abre no seu celular, com a sua conta. Você vê tudo antes de enviar.", "Se abre en tu celular, con tu cuenta. Verás todo antes de enviarlo.")}</p>
    </div>
  <//>`;
}

export const FooterLinks = () => (links.feedback || links.support) && html`<p class="footer-links">
  ${links.feedback && html`<button onClick=${() => openFeedback()}>${_("Send feedback", "Enviar sua opinião", "Enviar tu opinión")}</button>`}
  ${links.support && html`<a href=${links.support} target="_blank" rel="noopener">☕ ${_("Buy us a coffee", "Pagar um café", "Invitar un café")}</a>`}</p>`;
