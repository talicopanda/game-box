import { generate } from "../../vendor/lean-qr.js";
import { gameById } from "../games/index.js";
import { play, tx, unlockAudio, _ } from "../lib.js";
import { cleanCode, CODE_LENGTH } from "../net/room.js";
import { closeRoom, enterRoom, hostRoom, lastJoined, leaveRoom, lineUp, people, retryJoin, savedRoom, seatable, session, stepAside } from "../session.js";
import { Art, themeStyle } from "./art.js";
import { AddPhoneless, MeForm, RoomPeople } from "./crew.js";
import { cx, go, html, Icon, swap, useEffect, useMemo, useRef, useState } from "./h.js";
import { Toggles } from "./home.js";

export const joinUrl = (code) => `${location.origin}${location.pathname}#/join/${code}`;

function Qr({ text }) {
  const canvas = useRef();
  useEffect(() => { generate(text).toCanvas(canvas.current, { on: [27, 18, 38, 255], off: [255, 243, 220, 255] }); }, [text]);
  return html`<canvas class="qr" ref=${canvas} role="img" aria-label=${_("QR code to join", "QR code pra entrar", "Código QR para entrar")}></canvas>`;
}

export function RoomBadge() {
  const { code } = session.room;
  const [copied, setCopied] = useState(false);
  const url = joinUrl(code);
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Game Box", text: _(`Join room ${code}`, `Entra na sala ${code}`, `Entra a la sala ${code}`), url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    } catch { /* they closed the share sheet */ }
  };
  return html`<div class="room-badge"><${Qr} text=${url} /><div><small>${_("Scan it, or type this code", "Escaneie ou digite o código", "Escanea o escribe el código")}</small><strong>${code}</strong>
    ${(navigator.share || navigator.clipboard) && html`<button class="btn small plain" onClick=${share}>${copied ? _("Copied", "Copiado", "Copiado") : _("Send the link", "Mandar o link", "Mandar el enlace")}</button>`}</div></div>`;
}

const REASONS = {
  missing: () => _("That room isn't open. Check the code, and that the host has the game open on their phone.", "Essa sala não tá aberta. Confira o código e veja se quem criou a sala tá com o jogo aberto no celular.", "Esa sala no está abierta. Revisa el código y que quien la abrió tenga el juego abierto en su celular."),
  unreachable: () => _("We found the room but couldn't connect. Put both phones on the same Wi-Fi, or both on mobile data, and try again.", "Achamos a sala, mas não deu pra conectar. Coloquem os dois celulares no mesmo Wi-Fi, ou os dois nos dados móveis, e tentem de novo.", "Encontramos la sala, pero no se pudo conectar. Pongan los dos celulares en el mismo Wi-Fi, o los dos con datos móviles, e intenten otra vez."),
  offline: () => _("Rooms need internet to get started. Games on one phone don't.", "Pra criar sala precisa de internet. Pra jogar num celular só, não.", "Para abrir una sala hace falta internet. Para jugar en un solo celular, no."),
  closed: () => _("The room was closed.", "A sala foi encerrada.", "La sala se cerró."),
  removed: () => _("The host removed you from the room.", "Quem criou a sala tirou você dela.", "Quien abrió la sala te sacó de ella."),
  full: () => _("This room is full.", "Essa sala tá cheia.", "Esta sala está llena."),
};
const reason = (key) => (REASONS[key] ?? REASONS.offline)();

// Rooms involve other companies and other phones, so say so before anyone opens or joins one.
const Privacy = ({ opening }) => html`<p class="hint">${opening
  ? _("Rooms use PeerJS, Google and Cloudflare to connect your phones. They can see your IP address, and so can the people who join. Everyone's answers go to your phone.", "As salas usam PeerJS, Google e Cloudflare pra conectar os celulares. Esses serviços e quem entrar na sala podem ver o seu endereço IP. As respostas de todo mundo vão pro seu celular.", "Las salas usan PeerJS, Google y Cloudflare para conectar los celulares. Esos servicios y quienes entren a la sala pueden ver tu dirección IP. Las respuestas de todos llegan a tu celular.")
  : _("Rooms use PeerJS, Google and Cloudflare to connect your phones. They can see your IP address, and so can the host. Your answers go to the host's phone.", "As salas usam PeerJS, Google e Cloudflare pra conectar os celulares. Esses serviços e quem criou a sala podem ver o seu endereço IP. Suas respostas vão pro celular de quem criou a sala.", "Las salas usan PeerJS, Google y Cloudflare para conectar los celulares. Esos servicios y quien abrió la sala pueden ver tu dirección IP. Tus respuestas llegan al celular de quien abrió la sala.")}</p>`;

// Whether the connection has been gone long enough to explain what's going on.
function useSlow() {
  const { since } = session.room ?? {};
  const [, redraw] = useState(0);
  const left = since ? since + 8000 - Date.now() : 0;
  useEffect(() => {
    if (left <= 0) return undefined;
    const timer = setTimeout(() => redraw((n) => n + 1), left + 50);
    return () => clearTimeout(timer);
  }, [since]);
  return Boolean(since) && left <= 0;
}

// How this phone's connection is doing. Nothing while all is well.
export function Signal() {
  const slow = useSlow();
  const { status, hostName: name } = session.room ?? {};
  if (!["reconnecting", "lost"].includes(status)) return null;
  if (status === "reconnecting" && (!slow || session.role === "host")) {
    return html`<p class="banner" role="status">${slow ? _("Weak signal. Still reconnecting…", "Sinal fraco. Ainda reconectando…", "Señal débil. Seguimos reconectando…") : _("Reconnecting…", "Reconectando…", "Reconectando…")}</p>`;
  }
  return html`<div class="banner lost" role="alert"><p>${name
    ? _(`We can't reach ${name}'s phone. Is it locked?`, `O celular de ${name} não responde. Tá bloqueado?`, `El celular de ${name} no responde. ¿Está bloqueado?`)
    : _("We lost touch with the room.", "Perdemos contato com a sala.", "Se perdió la conexión con la sala.")}</p>
    <button class="btn small ink" onClick=${() => { play("tap"); retryJoin(); }}>${_("Try now", "Tentar já", "Intentar ya")}</button></div>`;
}

const Shell = ({ back, children }) => html`<main class="room">
  <header class="topbar">${back ? html`<button class="icon-btn" onClick=${back} aria-label=${_("Back", "Voltar", "Volver")}><${Icon} name="back" /></button>` : html`<span></span>`}<${Toggles} /></header>${children}</main>`;

const NextGame = ({ game, note }) => html`<div class="next-game" style=${themeStyle(game.id)}><${Art} id=${game.id} /><span><small>${note}</small><b>${tx(game.name)}</b></span></div>`;

// Two tabs in the same room would fight over it, so only the one in use stays in.
const Moved = ({ onReturn }) => html`<${Shell}><section class="center"><h1 class="title big">${_("Open in another tab", "Aberta em outra aba", "Abierta en otra pestaña")}</h1>
  <p class="text">${_("You're in this room in another tab of this browser. Close that one, or bring the room here.", "Você tá nessa sala em outra aba do navegador. Feche aquela ou traga a sala pra cá.", "Estás en esta sala en otra pestaña del navegador. Cierra aquella o trae la sala para acá.")}</p>
  <button class="btn primary" onClick=${onReturn}>${_("Use it here", "Usar aqui", "Usarla aquí")}</button>
  <button class="btn quiet" onClick=${() => swap("", stepAside)}>${_("Back to the games", "Voltar pros jogos", "Volver a los juegos")}</button></section><//>`;

function HostRoom() {
  const { room } = session;
  const [closing, setClosing] = useState(false);
  if (room.reason === "moved") return html`<${Moved} onReturn=${() => hostRoom(savedRoom() ?? undefined)} />`;
  if (room.status === "failed") {
    return html`<${Shell} back=${() => swap("", closeRoom)}><section class="center"><h1 class="title big">${_("The room didn't open", "A sala não abriu", "La sala no se abrió")}</h1><p class="text">${reason(room.reason)}</p>
      <button class="btn primary" onClick=${() => { closeRoom(); hostRoom(); }}>${_("Try again", "Tentar de novo", "Intentar otra vez")}</button>
      <button class="btn quiet" onClick=${() => swap("", closeRoom)}>${_("Play on one phone", "Jogar num celular só", "Jugar en un solo celular")}</button></section><//>`;
  }
  if (!room.code || room.status === "opening") {
    return html`<${Shell}><section class="center" role="status"><div class="dots"><i></i><i></i><i></i></div><h1 class="title">${_("Opening the room…", "Abrindo a sala…", "Abriendo la sala…")}</h1></section><//>`;
  }
  const count = people().length;
  const next = !session.game && gameById(session.next);
  const missing = next ? Math.max(0, next.min - seatable(next).length) : 0;
  return html`<${Shell} back=${() => go("")}>
    ${next && html`<${NextGame} game=${next} note=${_("Up next", "A seguir", "A continuación")} />`}
    <${Signal} />
    <${RoomBadge} />
    <h2>${count === 1 ? _("Waiting for people to join", "Esperando a galera entrar", "Esperando a que entren") : _(`${count} in the room`, `${count} na sala`, `${count} en la sala`)}</h2>
    <${RoomPeople} editable=${true} />
    <${AddPhoneless} />
    <p class="hint">${_("Keep this phone awake and on this page. It's running the game for everyone.", "Deixe esse celular ligado e nessa página. É ele que roda o jogo pra todo mundo.", "Deja este celular encendido y en esta página. Es el que lleva el juego para todos.")}</p>
    <div class="foot">
      ${next ? html`<button class="btn primary" disabled=${missing > 0} onClick=${() => go(`g/${next.id}`)}>${missing > 0 ? _(`Waiting for ${missing} more`, `${missing === 1 ? "Falta 1 pessoa" : "Faltam " + missing + " pessoas"}`, `${missing === 1 ? "Falta 1 persona" : "Faltan " + missing + " personas"}`) : _("We're all here", "Todo mundo entrou", "Ya estamos todos")}</button>
`
      : html`<button class="btn primary" disabled=${count < 2} onClick=${() => go(session.game ? "play" : "")}>${session.game ? _("Back to the game", "Voltar pro jogo", "Volver al juego") : _("Pick a game", "Escolher um jogo", "Elegir un juego")}</button>`}
      <div class="pairs">${next && html`<button class="btn quiet" onClick=${() => { lineUp(null); go(""); }}>${_("Change game", "Trocar de jogo", "Cambiar de juego")}</button>`}
      <button class="btn quiet" onClick=${() => { if (!closing) return setClosing(true); swap("", closeRoom); }}>${closing ? _("Tap again to close it for everyone", "Toque de novo pra encerrar pra todos", "Toca otra vez para cerrarla para todos") : _("Close the room", "Encerrar a sala", "Cerrar la sala")}</button></div>
    </div><//>`;
}

function GuestRoom() {
  const { room, frame } = session;
  useEffect(() => { if (frame?.game) swap("play"); }, [Boolean(frame?.game)]);
  const slow = useSlow();
  if (room.reason === "moved") return html`<${Moved} onReturn=${() => enterRoom(room.code)} />`;
  if (!frame && (room.status === "lost" || (room.status === "reconnecting" && slow))) {
    const name = room.hostName;
    return html`<${Shell}><section class="center" role="status">${room.status !== "lost" && html`<div class="dots"><i></i><i></i><i></i></div>`}
      <h1 class="title big">${name ? _(`Looking for ${name}'s phone`, `Procurando o celular de ${name}`, `Buscando el celular de ${name}`) : _(`Looking for room ${room.code}`, `Procurando a sala ${room.code}`, `Buscando la sala ${room.code}`)}</h1>
      <p class="text">${_("It runs the room, and it may be locked. As soon as it's open on the game again, you're back in.", "É ele que mantém a sala, e pode estar bloqueado. Assim que abrir o jogo de novo, você volta.", "Es el que mantiene la sala, y puede estar bloqueado. En cuanto vuelva a abrir el juego, vuelves a entrar.")}</p>
      <button class="btn primary" onClick=${() => { play("tap"); retryJoin(); }}>${_("Try now", "Tentar já", "Intentar ya")}</button>
      <button class="btn quiet" onClick=${() => swap("", leaveRoom)}>${_("Back to the games", "Voltar pros jogos", "Volver a los juegos")}</button></section><//>`;
  }
  if (room.status === "failed") {
    return html`<${Shell}><section class="center"><h1 class="title big">${["closed", "removed"].includes(room.reason) ? _("That's a wrap", "Por hoje é só", "Eso es todo por hoy") : _("Couldn't join", "Não deu pra entrar", "No se pudo entrar")}</h1><p class="text">${reason(room.reason)}</p>
      ${room.reason === "closed" && html`<p class="hint">${_(`If they open it again tonight, it'll have the same code: ${room.code}.`, `Se abrirem de novo hoje, o código é o mesmo: ${room.code}.`, `Si la vuelven a abrir hoy, tendrá el mismo código: ${room.code}.`)}</p>`}
      ${room.reason !== "removed" && html`<button class="btn primary" onClick=${retryJoin}>${room.reason === "closed" ? _("Join again", "Entrar de novo", "Volver a entrar") : _("Try again", "Tentar de novo", "Intentar otra vez")}</button>`}
      <button class="btn quiet" onClick=${() => swap("", leaveRoom)}>${_("Back to the games", "Voltar pros jogos", "Volver a los juegos")}</button></section><//>`;
  }
  if (!frame) return html`<${Shell} back=${() => swap("", leaveRoom)}><section class="center" role="status"><div class="dots"><i></i><i></i><i></i></div><h1 class="title">${_(`Joining ${room.code}…`, `Entrando na sala ${room.code}…`, `Entrando a la sala ${room.code}…`)}</h1></section><//>`;
  const next = gameById(frame.next);
  return html`<${Shell}>
    <section class="you-are-in"><p class="eyebrow">${_("Room", "Sala", "Sala")} ${room.code}</p><h1 class="title big">${_("You're in!", "Você entrou!", "¡Ya estás dentro!")}</h1>
      ${room.status === "open" ? html`<p class="text">${next ? _("It starts here on its own once everyone's in.", "Começa aqui sozinho quando todo mundo entrar.", "Empieza aquí solo cuando estén todos.") : _(`${people()[0].name} is picking a game. It'll show up here on its own.`, `${people()[0].name} tá escolhendo um jogo. Ele aparece aqui sozinho.`, `${people()[0].name} está eligiendo un juego. Aparecerá aquí solo.`)}</p>` : html`<${Signal} />`}</section>
    ${next && html`<${NextGame} game=${next} note=${_("Up next", "A seguir", "A continuación")} />`}
    <${RoomPeople} />
    <${RoomBadge} />
    <button class="btn quiet" onClick=${() => swap("", leaveRoom)}>${_("Leave the room", "Sair da sala", "Salir de la sala")}</button><//>`;
}

export function Room() {
  if (session.role === "host") return html`<${HostRoom} />`;
  if (session.role === "guest") return html`<${GuestRoom} />`;
  const next = gameById(session.next);
  return html`<${Shell} back=${() => swap(next ? `g/${next.id}` : "")}><section class="center">
    ${next && html`<${NextGame} game=${next} note=${_("Up next", "A seguir", "A continuación")} />`}
    <h1 class="title big">${_("Everyone on their own phone", "Cada um no seu celular", "Cada quien en su celular")}</h1>
    <p class="text">${_("You open the room, they scan a code. No app, no accounts.", "Você cria a sala, a galera escaneia um código. Sem baixar nada, sem cadastro.", "Tú abres la sala y los demás escanean un código. Sin descargar nada, sin cuentas.")}</p>
    <${MeForm} label=${_("Open the room", "Criar a sala", "Abrir la sala")} onDone=${() => { unlockAudio(); hostRoom(); }} /><${Privacy} opening=${true} /></section><//>`;
}

export function Join({ code: given }) {
  const preset = cleanCode(given);
  const [code, setCode] = useState(preset);
  const last = useMemo(lastJoined, [])?.code;
  const ready = code.length === CODE_LENGTH;
  const enter = () => { unlockAudio(); play("tap"); enterRoom(code); swap("room"); };
  return html`<${Shell} back=${() => swap("")}><section class="center">
    <h1 class="title big">${preset ? _(`Room ${preset}`, `Sala ${preset}`, `Sala ${preset}`) : _("Join a room", "Entrar numa sala", "Entrar a una sala")}</h1>
    ${!preset && html`<input class="code" value=${code} onInput=${(event) => { const next = cleanCode(event.currentTarget.value); event.currentTarget.value = next; setCode(next); }} placeholder=${last ?? "····"} aria-label=${_("Room code", "Código da sala", "Código de la sala")} autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="next" />
      ${last && !code && html`<button class="btn plain small" onClick=${() => setCode(last)}>${_(`Back to ${last}`, `Voltar pra ${last}`, `Volver a ${last}`)}</button>`}`}
    <div class=${cx(!ready && "dim")}><${MeForm} label=${_("Join", "Entrar", "Entrar")} busy=${!ready} onDone=${enter} /></div>
    <${Privacy} />
  </section><//>`;
}
