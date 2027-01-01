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
  return html`<canvas class="qr" ref=${canvas} role="img" aria-label=${_("QR code to join", "QR code para entrar", "Código QR para entrar")}></canvas>`;
}

export function RoomBadge() {
  const { code } = session.room;
  const [copied, setCopied] = useState(false);
  const url = joinUrl(code);
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Game Box", text: _(`Join room ${code}`, `Entre na sala ${code}`, `Entra a la sala ${code}`), url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    } catch { /* they closed the share sheet */ }
  };
  return html`<div class="room-badge"><${Qr} text=${url} /><div><small>${_("Scan it, or type this code", "Escaneie ou digite o código", "Escanea o escribe el código")}</small><strong>${code}</strong>
    ${(navigator.share || navigator.clipboard) && html`<button class="btn small plain" onClick=${share}>${copied ? _("Copied", "Copiado", "Copiado") : _("Send the link", "Enviar o link", "Enviar el enlace")}</button>`}</div></div>`;
}

const REASONS = {
  missing: () => _("That room isn't open. Check the code, and that the host has the game open on their phone.", "Essa sala não está aberta. Confira o código e veja se quem criou a sala está com o jogo aberto no celular.", "Esa sala no está abierta. Revisa el código y que quien la abrió tenga el juego abierto en su celular."),
  unreachable: () => _("We found the room but couldn't connect. Put both phones on the same Wi-Fi, or both on mobile data, and try again.", "Encontramos a sala, mas não foi possível conectar. Coloquem os dois celulares no mesmo Wi-Fi, ou os dois nos dados móveis, e tentem de novo.", "Encontramos la sala, pero no se pudo conectar. Pongan los dos celulares en el mismo Wi-Fi, o los dos con datos móviles, e intenten otra vez."),
  offline: () => _("You need internet to open a room. Games on one phone work without it.", "Para criar uma sala, é preciso ter internet. Os jogos em um só celular funcionam sem ela.", "Para abrir una sala se necesita internet. Los juegos en un solo celular funcionan sin conexión."),
  closed: () => _("The room was closed.", "A sala foi encerrada.", "La sala se cerró."),
  removed: () => _("The host removed you from the room.", "Quem criou a sala removeu você.", "Quien abrió la sala te quitó de ella."),
  full: () => _("This room is full.", "Essa sala está cheia.", "Esta sala está llena."),
};
const reason = (key) => (REASONS[key] ?? REASONS.offline)();

// What to do so the connection holds, before anyone opens or joins a room.
const Tips = ({ opening }) => html`<p class="hint">${opening
  ? _("Keep this phone unlocked while you play: the game runs on it. If someone can't join, put all the phones on the same Wi-Fi.", "Deixe este celular desbloqueado durante o jogo, porque é ele que mantém a sala. Se alguém não conseguir entrar, usem todos o mesmo Wi-Fi.", "Deja este celular desbloqueado mientras juegan, porque mantiene la sala. Si alguien no puede entrar, usen todos el mismo Wi-Fi.")
  : _("If you can't connect, use the same Wi-Fi as the host. If you lose the connection, open the game again to get back in.", "Se não conseguir conectar, use o mesmo Wi-Fi de quem criou a sala. Se a conexão cair, abra o jogo de novo para voltar.", "Si no puedes conectarte, usa el mismo Wi-Fi que quien abrió la sala. Si se pierde la conexión, abre el juego de nuevo para volver.")}</p>
  <p class="hint">${_("Other players and connection services may see your IP address. Answers go to the host's phone.", "Outras pessoas na sala e serviços de conexão podem ver seu endereço IP. As respostas vão para o celular de quem criou a sala.", "Otras personas en la sala y servicios de conexión pueden ver tu dirección IP. Las respuestas van al celular de quien abrió la sala.")}</p>`;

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
    ? _(`We can't reach ${name}'s phone. Is it locked?`, `O celular de ${name} não responde. Está bloqueado?`, `El celular de ${name} no responde. ¿Está bloqueado?`)
    : _("We lost touch with the room.", "Perdemos contato com a sala.", "Se perdió la conexión con la sala.")}</p>
    <button class="btn small ink" onClick=${() => { play("tap"); retryJoin(); }}>${_("Try now", "Tentar agora", "Intentar ahora")}</button></div>`;
}

const Shell = ({ back, children }) => html`<main class="room">
  <header class="topbar">${back ? html`<button class="icon-btn" onClick=${back} aria-label=${_("Back", "Voltar", "Volver")}><${Icon} name="back" /></button>` : html`<span></span>`}<${Toggles} /></header>${children}</main>`;

const NextGame = ({ game, note }) => html`<div class="next-game" style=${themeStyle(game.id)}><${Art} id=${game.id} /><span><small>${note}</small><b>${tx(game.name)}</b></span></div>`;

// Two tabs in the same room would fight over it, so only the one in use stays in.
const Moved = ({ onReturn }) => html`<${Shell}><section class="center"><h1 class="title big">${_("Open in another tab", "Aberta em outra aba", "Abierta en otra pestaña")}</h1>
  <p class="text">${_("You're in this room in another tab of this browser. Close that one, or bring the room here.", "Você está nesta sala em outra aba do navegador. Feche a outra aba ou traga a sala para cá.", "Estás en esta sala en otra pestaña del navegador. Cierra aquella o trae la sala para acá.")}</p>
  <button class="btn primary" onClick=${onReturn}>${_("Use it here", "Usar aqui", "Usarla aquí")}</button>
  <button class="btn quiet" onClick=${() => swap("", stepAside)}>${_("Back to the games", "Voltar para os jogos", "Volver a los juegos")}</button></section><//>`;

function HostRoom() {
  const { room } = session;
  const [closing, setClosing] = useState(false);
  if (room.reason === "moved") return html`<${Moved} onReturn=${() => hostRoom(savedRoom() ?? undefined)} />`;
  if (room.status === "failed") {
    return html`<${Shell} back=${() => swap("", closeRoom)}><section class="center"><h1 class="title big">${_("The room didn't open", "A sala não abriu", "La sala no se abrió")}</h1><p class="text">${reason(room.reason)}</p>
      <button class="btn primary" onClick=${() => { closeRoom(); hostRoom(); }}>${_("Try again", "Tentar de novo", "Intentar otra vez")}</button>
      <button class="btn quiet" onClick=${() => swap("", closeRoom)}>${_("Play on one phone", "Jogar em um só celular", "Jugar en un solo celular")}</button></section><//>`;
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
    <h2>${count === 1 ? _("Waiting for people to join", "Aguardando as pessoas entrarem", "Esperando a que entren las personas") : _(`${count} in the room`, `${count} na sala`, `${count} en la sala`)}</h2>
    <${RoomPeople} editable=${true} />
    <${AddPhoneless} />
    <p class="hint">${_("Keep this phone awake and on this page. It's running the game for everyone.", "Deixe este celular ligado e nesta página. É ele que conduz o jogo para todos.", "Deja este celular encendido y en esta página. Es el que lleva el juego para todos.")}</p>
    <div class="foot">
      ${next ? html`<button class="btn primary" disabled=${missing > 0} onClick=${() => go(`g/${next.id}`)}>${missing > 0 ? _(`Waiting for ${missing} more`, `${missing === 1 ? "Falta 1 pessoa" : "Faltam " + missing + " pessoas"}`, `${missing === 1 ? "Falta 1 persona" : "Faltan " + missing + " personas"}`) : _("Everyone is here", "Todos entraram", "Ya estamos todos")}</button>
`
      : html`<button class="btn primary" disabled=${count < 2} onClick=${() => go(session.game ? "play" : "")}>${session.game ? _("Back to the game", "Voltar para o jogo", "Volver al juego") : _("Pick a game", "Escolher um jogo", "Elegir un juego")}</button>`}
      <div class="pairs">${next && html`<button class="btn quiet" onClick=${() => { lineUp(null); go(""); }}>${_("Change game", "Trocar de jogo", "Cambiar de juego")}</button>`}
      <button class="btn quiet" onClick=${() => { if (!closing) return setClosing(true); swap("", closeRoom); }}>${closing ? _("Tap again to close it for everyone", "Toque de novo para encerrar para todos", "Toca otra vez para cerrarla para todos") : _("Close the room", "Encerrar a sala", "Cerrar la sala")}</button></div>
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
      <p class="text">${_("That phone runs the room, and it may be locked. You'll be back in as soon as the game is open on it again.", "É esse celular que mantém a sala, e ele pode estar bloqueado. Você volta assim que o jogo for aberto nele de novo.", "Ese celular mantiene la sala, y puede estar bloqueado. Vuelves en cuanto se abra de nuevo el juego en él.")}</p>
      <button class="btn primary" onClick=${() => { play("tap"); retryJoin(); }}>${_("Try now", "Tentar agora", "Intentar ahora")}</button>
      <button class="btn quiet" onClick=${() => swap("", leaveRoom)}>${_("Back to the games", "Voltar para os jogos", "Volver a los juegos")}</button></section><//>`;
  }
  if (room.status === "failed") {
    return html`<${Shell}><section class="center"><h1 class="title big">${["closed", "removed"].includes(room.reason) ? _("You're no longer in the room", "Você não está mais na sala", "Ya no estás en la sala") : _("Couldn't join", "Não foi possível entrar", "No se pudo entrar")}</h1><p class="text">${reason(room.reason)}</p>
      ${room.reason === "closed" && html`<p class="hint">${_(`If they open it again tonight, it'll have the same code: ${room.code}.`, `Se abrirem de novo hoje, o código é o mesmo: ${room.code}.`, `Si la vuelven a abrir hoy, tendrá el mismo código: ${room.code}.`)}</p>`}
      ${room.reason !== "removed" && html`<button class="btn primary" onClick=${retryJoin}>${room.reason === "closed" ? _("Join again", "Entrar de novo", "Volver a entrar") : _("Try again", "Tentar de novo", "Intentar otra vez")}</button>`}
      <button class="btn quiet" onClick=${() => swap("", leaveRoom)}>${_("Back to the games", "Voltar para os jogos", "Volver a los juegos")}</button></section><//>`;
  }
  if (!frame) return html`<${Shell} back=${() => swap("", leaveRoom)}><section class="center" role="status"><div class="dots"><i></i><i></i><i></i></div><h1 class="title">${_(`Joining ${room.code}…`, `Entrando na sala ${room.code}…`, `Entrando a la sala ${room.code}…`)}</h1></section><//>`;
  const next = gameById(frame.next);
  return html`<${Shell}>
    <section class="you-are-in"><p class="eyebrow">${_("Room", "Sala", "Sala")} ${room.code}</p><h1 class="title big">${_("You're in!", "Você entrou!", "¡Ya estás dentro!")}</h1>
      ${room.status === "open" ? html`<p class="text">${next ? _("The game starts here automatically once everyone has joined.", "O jogo começa aqui automaticamente quando todos entrarem.", "El juego empieza aquí automáticamente cuando estén todos.") : _(`${people()[0].name} is choosing a game. It will appear here automatically.`, `${people()[0].name} está escolhendo um jogo. Ele aparece aqui automaticamente.`, `${people()[0].name} está eligiendo un juego. Aparecerá aquí automáticamente.`)}</p>` : html`<${Signal} />`}</section>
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
    <p class="text">${_("You open the room and the others scan a code. No download, no account.", "Você cria a sala e os outros escaneiam um código. Sem baixar nada e sem cadastro.", "Tú abres la sala y los demás escanean un código. Sin descargas ni cuentas.")}</p>
    <${MeForm} label=${_("Open the room", "Criar a sala", "Abrir la sala")} onDone=${() => { unlockAudio(); hostRoom(); }} /><${Tips} opening=${true} /></section><//>`;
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
      ${last && !code && html`<button class="btn plain small" onClick=${() => setCode(last)}>${_(`Back to ${last}`, `Voltar para ${last}`, `Volver a ${last}`)}</button>`}`}
    <div class=${cx(!ready && "dim")}><${MeForm} label=${_("Join", "Entrar", "Entrar")} busy=${!ready} onDone=${enter} /></div>
    <${Tips} />
  </section><//>`;
}
