import { fit, GAMES, gameById } from "../games/index.js";
import { LANGS, play, prefs, setPref, tx, _ } from "../lib.js";
import { dropSavedRoom, forgetSave, hostRoom, people, resumeGame, savedGames, savedRoom, session } from "../session.js";
import { Art, Logo, themeStyle } from "./art.js";
import { Face } from "./blocks.js";
import { FooterLinks } from "./feedback.js";
import { cx, go, html, Icon, useState } from "./h.js";

const VIBES = [
  ["all", _t("All games", "Todos", "Todos")], ["couples", _t("Couples", "A dois", "En pareja")], ["brain", _t("Brainy", "Quebra-cuca", "Para pensar")], ["bluff", _t("Bluffing", "Blefe", "Engaño")],
  ["talk", _t("Good talks", "Boa conversa", "Buena charla")], ["team", _t("Team up", "Em time", "En equipo")], ["loud", _t("Loud", "Bagunça", "Con ruido")],
];
function _t(en, pt, es) { return { en, pt, es }; }

export const headcount = (game) => (game.min === game.max ? `${game.min}` : game.max >= 16 ? `${game.min}+` : `${game.min}–${game.max}`);

const SIZES = [2, 3, 4, 5, 6];
let asked = null; // head count tapped on the shelf, kept while browsing

export function Toggles() {
  return html`<div class="toggles">
    <button class="icon-btn" aria-pressed=${prefs.sound} onClick=${() => setPref("sound", !prefs.sound)} aria-label=${_("Sound", "Som", "Sonido")}><${Icon} name=${prefs.sound ? "sound" : "mute"} /></button>
    <label class="icon-btn lang"><span aria-hidden="true">${prefs.lang.toUpperCase()}</span>
      <select aria-label="Language / Idioma" value=${prefs.lang} onChange=${(event) => setPref("lang", event.currentTarget.value)}>${LANGS.map((lang) => html`<option key=${lang.id} value=${lang.id} selected=${lang.id === prefs.lang}>${lang.name}</option>`)}</select></label>
  </div>`;
}

export const Faces = ({ list, max = 7 }) => html`<span class="faces">${list.slice(0, max).map((p, i) => html`<${Face} key=${i} person=${p} size="s" />`)}${list.length > max && html`<span class="more">+${list.length - max}</span>`}</span>`;

function Box({ game, count, lit }) {
  const off = count && !fit(game, count);
  return html`<li><a href=${`#/g/${game.id}`} class=${cx("box", off && "off", lit && "lit")} style=${themeStyle(game.id)}>
    <${Art} id=${game.id} />
    <span class="box-name">${tx(game.name)}</span>
    <span class="box-tag">${tx(game.tagline)}</span>
    <span class="box-meta">${headcount(game)} ${_("players", "pessoas", "personas")}${game.phones === true && html`<b>${_("One phone each", "Um celular cada", "Un celular por persona")}</b>`}</span>
  </a></li>`;
}

export function Home({ vibe, openCrew }) {
  const [rolling, setRolling] = useState(null);
  const [, redraw] = useState(0);
  const list = people();
  const hosting = session.role === "host";
  const couples = vibe === "couples";
  const count = couples ? 2 : asked ?? (list.length || null);
  const ask = (n) => { play("tap"); asked = asked === n ? null : n; redraw((x) => x + 1); };
  const shown = GAMES.filter((game) => vibe === "all" || game.vibes.includes(vibe));
  const fits = (game) => !count || fit(game, count) > 0;
  const level = (n) => shown.filter((game) => fit(game, count) === n);
  const shelves = !count || couples
    ? [[null, couples ? [...shown].sort((a, b) => a.max - b.max) : shown]]
    : [
        [_(`Best with ${count}`, `Perfeitos pra ${count}`, `Ideales para ${count}`), level(2)],
        [_(`Also good with ${count}`, `Também funcionam com ${count}`, `También sirven para ${count}`), level(1)],
        [_("For another night", "Pra outro dia", "Para otro día"), level(0)],
      ].filter(([, games]) => games.length);
  const saves = hosting ? [] : savedGames();
  const room = !hosting && savedRoom();

  const roll = () => {
    const best = count && !couples ? level(2) : [];
    const pool = best.length ? best : shown.filter(fits);
    if (!pool.length || rolling) return;
    let turns = 0;
    const id = setInterval(() => {
      setRolling(pool[turns % pool.length].id);
      play("tick");
      if (++turns < 11) return;
      clearInterval(id);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      setRolling(pick.id);
      setTimeout(() => { setRolling(null); go(`g/${pick.id}`); }, 350);
    }, 90);
  };

  return html`<main class="home">
    <header class="masthead">
      <h1 class="wordmark"><${Logo} />${_("Game Box", "Game Box", "Game Box")}</h1>
      <${Toggles} />
    </header>

    ${hosting
      ? html`<button class="crew-bar in-room" onClick=${() => go("room")}><${Faces} list=${list} /><span><b>${_("Room", "Sala", "Sala")} ${session.room.code}</b><small>${_("Pick a game for everyone", "Escolha um jogo pra galera", "Elige un juego para la mesa")}</small></span><${Icon} name="next" /></button>`
      : html`<button class=${cx("crew-bar", !list.length && "empty")} onClick=${openCrew}>
          ${list.length ? html`<${Faces} list=${list} />` : html`<span class="plus">+</span>`}
          <span><b>${list.length ? _(`${list.length} playing`, `${list.length} na mesa`, `${list.length} en la mesa`) : _("Who's in?", "Quem tá na mesa?", "¿Quiénes juegan?")}</b><small>${list.length ? _("On this phone", "Neste celular", "En este celular") : _("Add names, then pass one phone around", "Coloque os nomes e passem um celular só", "Agrega los nombres y pasen un solo celular")}</small></span><i>${_("Edit", "Editar", "Editar")}</i></button>
        <div class="room-row">
          <button class="btn plain" onClick=${() => { go("room"); }}>${_("Open a room", "Criar sala", "Abrir sala")}</button>
          <button class="btn plain" onClick=${() => go("join")}>${_("Join a room", "Entrar numa sala", "Entrar a una sala")}</button>
        </div>`}

    ${room && html`<div class="resume"><button onClick=${() => { hostRoom(room); go(room.game ? "play" : "room"); }}><b>${_(`Reopen room ${room.code}`, `Reabrir a sala ${room.code}`, `Reabrir la sala ${room.code}`)}</b><small>${room.people.map((p) => p.name).join(", ")}</small></button>
      <button class="icon-btn" onClick=${dropSavedRoom} aria-label=${_("Forget it", "Descartar", "Descartar")}><${Icon} name="close" /></button></div>`}
    ${saves.map((save) => html`<div class="resume" key=${save.id} style=${themeStyle(save.id)}><button onClick=${() => resumeGame(save.id) && go("play")}><${Art} id=${save.id} /><span><b>${_("Continue", "Continuar", "Continuar")} ${tx(gameById(save.id).name)}</b><small>${save.players.map((p) => p.name).join(", ")}</small></span></button>
      <button class="icon-btn" onClick=${() => forgetSave(save.id)} aria-label=${_("Forget it", "Descartar", "Descartar")}><${Icon} name="close" /></button></div>`)}

    <nav class="vibes" aria-label=${_("Filter games", "Filtrar jogos", "Filtrar juegos")}>${VIBES.map(([id, name]) => html`<a key=${id} href=${id === "all" ? "#/" : `#/${id}`} aria-current=${vibe === id ? "true" : undefined}>${tx(name)}</a>`)}</nav>

    ${couples
      ? html`<header class="couples-head"><h2>${_("Just the two of you", "Só vocês", "Solo ustedes")}</h2><p>${_("For a dinner, a train ride or a slow Sunday. Funny first, honest when you want it.", "Pro jantar, pra estrada ou pra um domingo sem pressa. Começa engraçado e fica sincero quando vocês quiserem.", "Para una cena, un viaje o un domingo sin prisa. Empieza con risas y se pone honesto cuando quieran.")}</p></header>`
      : html`<div class="sizes" role="group" aria-label=${_("How many of you?", "Quantas pessoas?", "¿Cuántas personas?")}><span>${_("How many?", "Quantas pessoas?", "¿Cuántas personas?")}</span>${SIZES.map((n) => html`<button key=${n} aria-pressed=${count === n || (n === 6 && count > 6)} onClick=${() => ask(n)}>${n === 6 ? "6+" : n}</button>`)}</div>`}

    ${vibe === "all" && (count === 2 || !count) && html`<a class="couples-card" href="#/couples"><${Art} id="peas" /><span><b>${_("Just the two of you?", "Só vocês?", "¿Solo ustedes?")}</b><small>${_("There's a shelf for couples.", "Tem uma prateleira só pra casais.", "Hay un estante solo para parejas.")}</small></span><${Icon} name="next" /></a>`}

    ${shelves.map(([title, games]) => html`<section key=${title ?? "all"}>${title && html`<h2 class="shelf-title">${title}</h2>`}
      <ul class="shelf">${games.map((game) => html`<${Box} key=${game.id} game=${game} count=${count} lit=${rolling === game.id} />`)}</ul></section>`)}

    <button class="btn primary roll" onClick=${roll}><span aria-hidden="true">🎲</span> ${_("Pick one for us", "Escolhe pra gente", "Elige por nosotros")}</button>
    <footer class="colophon"><${FooterLinks} /><p>${_("Works offline once it's loaded. On one phone, what you type stays there. In a room, it goes to the host's phone.", "Depois de abrir uma vez, funciona sem internet. Num celular só, o que vocês escrevem fica nele. Numa sala, vai pro celular de quem criou a sala.", "Después de abrirlo una vez, funciona sin internet. En un solo celular, lo que escriben se queda ahí. En una sala, llega al celular de quien abrió la sala.")}</p></footer>
  </main>`;
}
