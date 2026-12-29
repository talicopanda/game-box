import { generate } from "../../vendor/lean-qr.js";
import { play, unlockAudio, _ } from "../lib.js";
import { cleanCode, CODE_LENGTH } from "../net/room.js";
import { closeRoom, enterRoom, hostRoom, lastJoined, leaveRoom, people, retryJoin, session } from "../session.js";
import { AddPhoneless, MeForm, RoomPeople } from "./crew.js";
import { cx, go, html, Icon, swap, useEffect, useMemo, useRef, useState } from "./h.js";
import { Toggles } from "./home.js";

export const joinUrl = (code) => `${location.origin}${location.pathname}#/join/${code}`;

function Qr({ text }) {
  const canvas = useRef();
  useEffect(() => { generate(text).toCanvas(canvas.current, { on: [27, 18, 38, 255], off: [255, 243, 220, 255] }); }, [text]);
  return html`<canvas class="qr" ref=${canvas} role="img" aria-label=${_("QR code to join", "QR code para entrar")}></canvas>`;
}

export function RoomBadge() {
  const { code } = session.room;
  const [copied, setCopied] = useState(false);
  const url = joinUrl(code);
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Game Box", text: _(`Join room ${code}`, `Entre na sala ${code}`), url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    } catch { /* they closed the share sheet */ }
  };
  return html`<div class="room-badge"><${Qr} text=${url} /><div><small>${_("Scan, or enter this code", "Escaneie ou digite o código")}</small><strong>${code}</strong>
    ${(navigator.share || navigator.clipboard) && html`<button class="btn small plain" onClick=${share}>${copied ? _("Copied", "Copiado") : _("Send the link", "Enviar o link")}</button>`}</div></div>`;
}

const REASONS = {
  missing: () => _("That room isn't open. Check the code with the host.", "Essa sala não está aberta. Confira o código com o anfitrião."),
  unreachable: () => _("We found the room but couldn't get through. Put both phones on the same Wi-Fi, or both on mobile data, and try again.", "Achamos a sala, mas não deu para conectar. Coloquem os dois celulares no mesmo Wi-Fi, ou os dois nos dados móveis, e tentem de novo."),
  offline: () => _("Rooms need an internet connection to start. One-phone games work without it.", "Salas precisam de internet para começar. Jogos num só celular funcionam sem ela."),
  taken: () => _("This room is still open somewhere else, maybe in another tab.", "Esta sala ainda está aberta em outro lugar, talvez em outra aba."),
  closed: () => _("The host closed the room.", "O anfitrião encerrou a sala."),
  removed: () => _("The host removed you from the room.", "O anfitrião removeu você da sala."),
  full: () => _("This room is full.", "Esta sala está cheia."),
};
const reason = (key) => (REASONS[key] ?? REASONS.offline)();

const Shell = ({ back, children }) => html`<main class="room">
  <header class="topbar">${back ? html`<button class="icon-btn" onClick=${back} aria-label=${_("Back", "Voltar")}><${Icon} name="back" /></button>` : html`<span></span>`}<${Toggles} /></header>${children}</main>`;

function HostRoom() {
  const { room } = session;
  const [closing, setClosing] = useState(false);
  if (room.status === "failed") {
    return html`<${Shell} back=${() => { closeRoom(); swap(""); }}><section class="center"><h1 class="title big">${_("The room didn't open", "A sala não abriu")}</h1><p class="text">${reason(room.reason)}</p>
      <button class="btn primary" onClick=${() => { closeRoom(); hostRoom(); }}>${_("Try again", "Tentar de novo")}</button>
      <button class="btn quiet" onClick=${() => { closeRoom(); swap(""); }}>${_("Play on one phone", "Jogar num só celular")}</button></section><//>`;
  }
  if (!room.code || room.status === "opening") {
    return html`<${Shell}><section class="center" role="status"><div class="dots"><i></i><i></i><i></i></div><h1 class="title">${_("Opening the room…", "Abrindo a sala…")}</h1></section><//>`;
  }
  const count = people().length;
  return html`<${Shell} back=${() => go("")}>
    <${RoomBadge} />
    <h2>${count === 1 ? _("Waiting for people to join", "Esperando o pessoal entrar") : _(`${count} in the room`, `${count} na sala`)}</h2>
    <${RoomPeople} editable=${true} />
    <${AddPhoneless} />
    <p class="hint">${_("Keep this phone awake and on this page: it's running the game for everyone.", "Deixe este celular ligado e nesta página: ele roda o jogo para todos.")}</p>
    <div class="foot">
      <button class="btn primary" disabled=${count < 2} onClick=${() => go(session.game ? "play" : "")}>${session.game ? _("Back to the game", "Voltar ao jogo") : _("Pick a game", "Escolher um jogo")}</button>
      <button class="btn quiet" onClick=${() => { if (!closing) return setClosing(true); closeRoom(); swap(""); }}>${closing ? _("Tap again to close it for everyone", "Toque de novo para encerrar para todos") : _("Close the room", "Encerrar a sala")}</button>
    </div><//>`;
}

function GuestRoom() {
  const { room, frame } = session;
  useEffect(() => { if (frame?.game) swap("play"); }, [Boolean(frame?.game)]);
  if (room.status === "failed") {
    return html`<${Shell}><section class="center"><h1 class="title big">${["closed", "removed"].includes(room.reason) ? _("That's all, folks", "Por hoje é só") : _("Couldn't join", "Não deu para entrar")}</h1><p class="text">${reason(room.reason)}</p>
      ${!["closed", "removed"].includes(room.reason) && html`<button class="btn primary" onClick=${retryJoin}>${_("Try again", "Tentar de novo")}</button>`}
      <button class="btn quiet" onClick=${() => { leaveRoom(); swap(""); }}>${_("Back to the box", "Voltar para a caixa")}</button></section><//>`;
  }
  if (!frame) return html`<${Shell} back=${() => { leaveRoom(); swap(""); }}><section class="center" role="status"><div class="dots"><i></i><i></i><i></i></div><h1 class="title">${_(`Joining ${room.code}…`, `Entrando na sala ${room.code}…`)}</h1></section><//>`;
  return html`<${Shell}>
    <section class="you-are-in"><p class="eyebrow">${_("Room", "Sala")} ${room.code}</p><h1 class="title big">${_("You're in!", "Você entrou!")}</h1>
      <p class="text">${room.status === "open" ? _(`${people()[0].name} is picking a game. It'll appear here by itself.`, `${people()[0].name} está escolhendo um jogo. Ele aparece aqui sozinho.`) : _("Reconnecting…", "Reconectando…")}</p></section>
    <${RoomPeople} />
    <${RoomBadge} />
    <button class="btn quiet" onClick=${() => { leaveRoom(); swap(""); }}>${_("Leave the room", "Sair da sala")}</button><//>`;
}

export function Room() {
  if (session.role === "host") return html`<${HostRoom} />`;
  if (session.role === "guest") return html`<${GuestRoom} />`;
  return html`<${Shell} back=${() => swap("")}><section class="center">
    <h1 class="title big">${_("Everyone on their own phone", "Cada um no seu celular")}</h1>
    <p class="text">${_("You host, they scan a code. No app, no accounts.", "Você abre a sala, eles escaneiam um código. Sem app, sem cadastro.")}</p>
    <${MeForm} label=${_("Open the room", "Abrir a sala")} onDone=${() => { unlockAudio(); hostRoom(); }} /></section><//>`;
}

export function Join({ code: given }) {
  const preset = cleanCode(given);
  const [code, setCode] = useState(preset);
  const last = useMemo(lastJoined, []);
  const ready = code.length === CODE_LENGTH;
  const enter = () => { unlockAudio(); play("tap"); enterRoom(code); swap("room"); };
  return html`<${Shell} back=${() => swap("")}><section class="center">
    <h1 class="title big">${preset ? _(`Room ${preset}`, `Sala ${preset}`) : _("Join a room", "Entrar em uma sala")}</h1>
    ${!preset && html`<input class="code" value=${code} onInput=${(event) => { const next = cleanCode(event.currentTarget.value); event.currentTarget.value = next; setCode(next); }} placeholder=${last ?? "····"} aria-label=${_("Room code", "Código da sala")} autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="next" />
      ${last && !code && html`<button class="btn plain small" onClick=${() => setCode(last)}>${_(`Back to ${last}`, `Voltar para ${last}`)}</button>`}`}
    <div class=${cx(!ready && "dim")}><${MeForm} label=${_("Join", "Entrar")} busy=${!ready} onDone=${enter} /></div>
  </section><//>`;
}
