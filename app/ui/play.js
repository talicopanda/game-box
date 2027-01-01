import { gameById } from "../games/index.js";
import { buzz, COLORS, play, tx, unlockAudio, _ } from "../lib.js";
import { act, canUndo, switchAloud, finishGame, leaveRoom, missing, peekAt, people, playAgain, putAway, screen, session, settleDown, takeOver, undo, unlock } from "../session.js";
import { Art, themeStyle } from "./art.js";
import { Blocks, Face } from "./blocks.js";
import { Ask } from "./feedback.js";
import { cx, html, Icon, swap, useEffect, usePaint, useState } from "./h.js";
import { RoomBadge, Signal } from "./room.js";
import { Toggles } from "./home.js";
import { Sheet } from "./sheet.js";

const playFor = (name) => _(`Play for ${name}`, `Jogar por ${name}`, `Jugar por ${name}`);

function Handoff({ person, onReady, left }) {
  return html`<section class="handoff" style=${`--c:${COLORS[person.color]}`} key=${person.name}>
    <p class="eyebrow">${left ? _("Left the room", "Saiu da sala", "Salió de la sala") : _("Pass the phone to", "Passe o celular para", "Pasa el celular a")}</p>
    <${Face} person=${person} size="xxl" />
    <h1>${person.name}</h1>
    <p>${left ? _("You're playing this turn. Don't show anyone.", "Você joga esta vez. Não mostre para ninguém.", "Este turno lo juegas tú. No se lo muestres a nadie.") : _("Everyone else, look away.", "Os outros não devem olhar.", "Los demás no deben mirar.")}</p>
    <div class="foot"><button class="btn ink" onClick=${() => { unlockAudio(); play("tap"); buzz(); onReady(); }}>${left ? playFor(person.name) : _(`I'm ${person.name}`, `Sou ${person.name}`, `Soy ${person.name}`)}</button></div>
  </section>`;
}

// Somebody left, and the game needs their seat. Their cards stay hidden until the host steps in.
const Empty = ({ now }) => (now.standIn
  ? html`<div class="banner lost" role="status"><p>${_(`You're playing for ${now.players[now.seat].name}.`, `Você está jogando por ${now.players[now.seat].name}.`, `Estás jugando por ${now.players[now.seat].name}.`)}</p><button class="btn small ink" onClick=${() => { play("tap"); unlock(null); }}>${_("My screen", "Minha tela", "Mi pantalla")}</button></div>`
  : (now.empty ?? []).map(({ seat, left }) => { const { name } = now.players[seat]; return html`<div class="banner lost" role="status" key=${seat}><p>${left ? _(`${name} left the room.`, `${name} saiu da sala.`, `${name} salió de la sala.`) : _(`${name} lost the connection.`, `${name} se desconectou.`, `${name} se desconectó.`)}</p><button class="btn small ink" onClick=${() => { play("tap"); buzz(); unlock(seat); }}>${playFor(name)}</button></div>`; }));

// Everyone else whose phone went quiet. Most come back by themselves, so this only says how.
function Away({ now, onFix }) {
  const offered = now.standIn ? [now.seat] : (now.empty ?? []).map(({ seat }) => seat);
  const away = missing().filter((person) => { const seat = session.game.pids.indexOf(person.pid); return seat >= 0 && !offered.includes(seat); });
  if (!away.length) return null;
  const [{ name }] = away;
  return html`<div class="banner lost" role="status"><p>${away.length > 1
    ? _(`${away.length} phones are offline. They reconnect when the game is opened on them.`, `${away.length} celulares se desconectaram. Eles voltam quando o jogo for aberto neles.`, `${away.length} celulares se desconectaron. Vuelven cuando se abra el juego en ellos.`)
    : _(`${name}'s phone is offline. It reconnects when the game is opened on it.`, `O celular de ${name} se desconectou. Ele volta quando o jogo for aberto nele.`, `El celular de ${name} se desconectó. Vuelve cuando se abra el juego en él.`)}</p>
    <button class="btn small ink" onClick=${() => { play("tap"); onFix(); }}>${_("Options", "Opções", "Opciones")}</button></div>`;
}

const Middle = () => html`<section class="handoff middle">
  <span class="middle-icon" aria-hidden="true">📱</span>
  <h1>${_("Phone in the middle", "Celular no meio", "Celular al centro")}</h1>
  <p>${_("This part is for everyone to see.", "Esta parte é para todos verem.", "Esta parte es para que la vean todos.")}</p>
  <div class="foot"><button class="btn ink" onClick=${() => { play("tap"); buzz(); settleDown(); }}>${_("Continue", "Continuar", "Continuar")}</button></div>
</section>`;

function PeekSheet({ now, onClose }) {
  const [who, setWho] = useState(null);
  const [ready, setReady] = useState(false);
  const shared = Boolean(now.peekers);
  const blocks = shared ? who != null && ready && peekAt(who) : now.secret;
  const ctx = { players: now.players, view: { private: true }, act() {} };
  return html`<${Sheet} title=${_("See your card", "Ver sua carta", "Ver tu carta")} onClose=${onClose}>
    ${shared && who == null && html`<div class="options people">${now.peekers.map((seat) => html`<button class="option" style=${`--c:${COLORS[now.players[seat].color]}`} onClick=${() => setWho(seat)}><span class="person"><${Face} person=${now.players[seat]} /><span class="person-name">${now.players[seat].name}</span></span></button>`)}</div>`}
    ${shared && who != null && !ready && html`<p class="text">${_(`Hand the phone to ${now.players[who].name}.`, `Passe o celular para ${now.players[who].name}.`, `Pasa el celular a ${now.players[who].name}.`)}</p><button class="btn primary" onClick=${() => setReady(true)}>${_(`I'm ${now.players[who].name}`, `Sou ${now.players[who].name}`, `Soy ${now.players[who].name}`)}</button>`}
    ${blocks && html`<${Blocks} blocks=${blocks} ctx=${ctx} /><button class="btn quiet" onClick=${onClose}>${_("Done", "Pronto", "Listo")}</button>`}
  <//>`;
}

function Menu({ now, onClose }) {
  const game = gameById(now.id);
  const guest = session.role === "guest";
  const away = session.role === "host" ? people().filter((p) => !p.local && !p.cid && session.game.pids.includes(p.pid)) : [];
  return html`<${Sheet} title=${tx(game.name)} onClose=${onClose}>
    <ol class="how">${game.how.map((line) => html`<li>${tx(line)}</li>`)}</ol>
    <${Toggles} />
    ${away.map((person) => html`<button class="btn plain" key=${person.pid} onClick=${() => { takeOver(person.pid); onClose(); }}>${game.idle ? _(`${person.name} is offline: go on without them`, `${person.name} se desconectou: continuar sem esperar`, `${person.name} se desconectó: seguir sin esperar`) : _(`${person.name} is offline: play their turn here`, `${person.name} se desconectou: jogar por aqui`, `${person.name} se desconectó: jugar desde aquí`)}</button>`)}
    ${canUndo() && html`<button class="btn plain" onClick=${() => { undo(); onClose(); }}>↩ ${_("Undo the last answer", "Desfazer a última resposta", "Deshacer la última respuesta")}</button>`}
    ${!guest && game.aloud && !session.game.state.over && html`<button class="btn plain" onClick=${() => { switchAloud(); onClose(); }}>${session.game.state.aloud
      ? _("Go back to typing", "Voltar a escrever", "Volver a escribir")
      : _("Play out loud, no typing", "Jogar em voz alta, sem escrever", "Jugar en voz alta, sin escribir")}</button>`}
    ${session.room && html`<${RoomBadge} />`}
    ${guest
      ? html`<button class="btn quiet" onClick=${() => swap("", leaveRoom)}>${_("Leave the room", "Sair da sala", "Salir de la sala")}</button>`
      : html`${session.role === "solo" && html`<button class="btn plain" onClick=${() => swap("")}>${_("Pause and see other games", "Pausar e ver outros jogos", "Pausar y ver otros juegos")}</button>`}
          <button class="btn quiet" onClick=${() => { finishGame(); onClose(); }}>${_("End this game", "Encerrar o jogo", "Terminar el juego")}</button>`}
  <//>`;
}

const Waiting = ({ now }) => html`<div class="waiting" role="status">
  <p>${now.view.waiting.length === 1 ? _("Waiting for", "Esperando", "Esperando a") : _(`Waiting for ${now.view.waiting.length}`, `Esperando ${now.view.waiting.length}`, `Esperando a ${now.view.waiting.length}`)}</p>
  <span class="faces">${now.view.waiting.map((seat) => html`<span class="person" key=${seat}><${Face} person=${now.players[seat]} size="s" />${now.view.waiting.length < 5 && html`<span class="person-name">${now.players[seat].name}</span>`}</span>`)}</span>
</div>`;

function View({ now }) {
  const [peeked, setPeeked] = useState(false);
  const { view, seat, players, host, hostName } = now;
  const ctx = {
    view, seat, players, host, hostName, peeked,
    onPeek: () => setPeeked(true),
    act: (action) => act(action, { seat, key: view.key }),
  };
  return html`<section class=${cx("view", view.steady && "steady")}>
    ${view.waiting && !view.blocks.length && html`<p class="eyebrow">${_("All set", "Tudo certo", "Todo listo")}</p><h1 class="title big">${_("Your part is done.", "Sua parte está pronta.", "Tu parte está lista.")}</h1>`}
    <${Blocks} blocks=${view.blocks} ctx=${ctx} />
    ${view.waiting && html`<${Waiting} now=${now} />`}
    ${view.over && html`<${Ask} now=${now} quick=${host && Boolean(session.game.quick)} />`}
    ${view.over && (host
      ? html`<div class="foot"><button class="btn primary" onClick=${playAgain}>${_("Play again", "Jogar de novo", "Jugar otra vez")}</button>
          <button class="btn quiet" onClick=${() => swap("", putAway)}>${_("Pick another game", "Escolher outro jogo", "Elegir otro juego")}</button></div>`
      : html`<p class="hint">${_(`${hostName} is picking what's next.`, `${hostName} está escolhendo o próximo.`, `${hostName} está eligiendo el siguiente.`)}</p>`)}
  </section>`;
}

export function Play() {
  const [sheet, setSheet] = useState(null);
  const now = screen();
  // A host who steps away from the game comes back to their own screen, not to somebody else's cards.
  useEffect(() => () => { if (session.role === "host") session.unlocked = null; }, []);
  useEffect(() => { if (!now) swap(session.role === "guest" ? "room" : ""); }, [!now]);
  const key = !now ? "" : now.mode === "view" ? `${now.view.key}${now.standIn ? `+${now.seat}` : ""}` : `${now.mode}${now.seat ?? ""}`;
  useEffect(() => { scrollTo(0, 0); }, [key]);
  usePaint(key);
  if (!now) return null;

  const canPeek = now.mode === "view" && !now.view.private && (now.peekers?.length || now.secret);
  const tone = now.mode === "handoff" ? "person" : now.mode === "middle" ? "color" : now.view.tone ?? "dark";
  return html`<main class=${cx("play", `tone-${tone}`)} style=${`${themeStyle(now.id)};${now.mode === "handoff" ? `--g:${COLORS[now.players[now.seat].color]};--g-ink:#1b1226` : ""}`}>
    <header class="topbar">
      <span class="topbar-game"><${Art} id=${now.id} /><span>${tx(gameById(now.id).name)}</span></span>
      ${canPeek && html`<button class="pill" onClick=${() => setSheet("peek")}>👀 ${_("My card", "Carta", "Mi carta")}</button>`}
      <button class="icon-btn" onClick=${() => setSheet("menu")} aria-label="Menu"><${Icon} name="menu" /></button>
    </header>
    <${Signal} />
    ${now.mode === "view" && html`<${Empty} now=${now} />`}
    ${!sheet && html`<${Away} now=${now} onFix=${() => setSheet("menu")} />`}
    <div class="stage" key=${key}>
      ${now.mode === "handoff" ? html`<${Handoff} person=${now.players[now.seat]} left=${now.left} onReady=${() => unlock(now.seat)} />`
        : now.mode === "middle" ? html`<${Middle} />`
        : html`<${View} now=${now} />`}
    </div>
    ${sheet === "menu" && html`<${Menu} now=${now} onClose=${() => setSheet(null)} />`}
    ${sheet === "peek" && canPeek && html`<${PeekSheet} now=${now} onClose=${() => setSheet(null)} />`}
  </main>`;
}
