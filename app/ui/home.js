import { FAVORITES, fit, GAMES, gameById } from "../games/index.js";
import { shuffle } from "../kit.js";
import { headcount as peopleIn, questions, suggest } from "../match.js";
import { buzz, emit, LANGS, play, prefs, setPref, tx, _ } from "../lib.js";
import { dropSavedRoom, enterRoom, forgetJoined, forgetSave, hostRoom, lastJoined, lineUp, people, resumeGame, savedGames, savedRoom, session } from "../session.js";
import { Art, Logo, themeStyle } from "./art.js";
import { Face } from "./blocks.js";
import { FooterLinks } from "./feedback.js";
import { cx, go, html, Icon, useEffect, useRef, useState } from "./h.js";
import { nameOf, Quiz, TOPICS } from "./match.js";
import { calm, hops } from "./move.js";

const VIBES = [
  ["all", _t("All games", "Todos", "Todos")], ["couples", _t("Couples", "A dois", "En pareja")], ["brain", _t("Brainy", "Quebra-cuca", "Para pensar")], ["bluff", _t("Bluffing", "Blefe", "Engaño")],
  ["talk", _t("Good talks", "Boa conversa", "Buena charla")], ["team", _t("Team up", "Em time", "En equipo")], ["loud", _t("Loud", "Bagunça", "Con ruido")],
];
function _t(en, pt, es) { return { en, pt, es }; }

export const headcount = (game) => (game.min === game.max ? `${game.min}` : game.max >= 16 ? `${game.min}+` : `${game.min}–${game.max}`);

// Every visit gets its own order, so every game gets its turn near the top. It holds still while
// somebody is browsing, and changes again when they come back an hour later.
const AWAY = 3600 * 1000;
let order = shuffle(GAMES);
let left = null;
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") { left = Date.now(); return; }
  if (left && Date.now() - left > AWAY) { order = shuffle(GAMES); emit(); }
  left = null;
});

const SIZES = [2, 3, 4, 5, 6];
let asked = null; // head count tapped on the shelf, kept while browsing
const FEW = 6; // suggestions at a time
let match = null; // answers to "Help us choose": { answers, luck, shown, fresh }, kept while browsing
let shelf = ""; // the shelf last looked at, to come back to
export const lastShelf = () => shelf;

export function Toggles() {
  return html`<div class="toggles">
    <button class="icon-btn" aria-pressed=${prefs.sound} onClick=${() => setPref("sound", !prefs.sound)} aria-label=${_("Sound", "Som", "Sonido")}><${Icon} name=${prefs.sound ? "sound" : "mute"} /></button>
    <label class="icon-btn lang"><span aria-hidden="true">${prefs.lang.toUpperCase()}</span>
      <select aria-label="Language / Idioma" value=${prefs.lang} onChange=${(event) => setPref("lang", event.currentTarget.value)}>${LANGS.map((lang) => html`<option key=${lang.id} value=${lang.id} selected=${lang.id === prefs.lang}>${lang.name}</option>`)}</select></label>
  </div>`;
}

export const Faces = ({ list, max = 7 }) => html`<span class="faces">${list.slice(0, max).map((p, i) => html`<${Face} key=${i} person=${p} size="s" />`)}${list.length > max && html`<span class="more">+${list.length - max}</span>`}</span>`;

function Box({ game, count, lit, won }) {
  const off = count && !fit(game, count);
  return html`<li><a href=${`#/g/${game.id}`} class=${cx("box", off && "off", lit && "lit", won && "won")} style=${themeStyle(game.id)}>
    <${Art} id=${game.id} />
    <span class="box-name">${tx(game.name)}</span>
    <span class="box-tag">${tx(game.tagline)}</span>
    <span class="box-meta">${headcount(game)} ${_("players", "pessoas", "personas")}${game.phones === true && html`<b>${_("One phone each", "Um celular cada", "Un celular por persona")}</b>`}</span>
  </a></li>`;
}

export function Home({ vibe, openCrew }) {
  const [rolling, setRolling] = useState(null);
  const [, redraw] = useState(0);
  const [quiz, setQuiz] = useState(null); // the questions being asked
  const list = people();
  const hosting = session.role === "host";
  const couples = vibe === "couples";
  // What the app already knows, so it doesn't have to ask.
  const known = { ...(list.length > 1 ? { count: list.length } : {}), ...(hosting ? { phones: "each" } : {}) };
  const matched = vibe === "all" && match ? { ...match.answers, ...known } : null;
  if (matched?.who === "couple" && (matched.count ?? 2) !== 2) matched.who = "friends";
  const count = matched ? peopleIn(matched) : couples ? 2 : asked ?? (list.length || null);
  const ask = (n) => { play("tap"); asked = asked === n ? null : n; redraw((x) => x + 1); };
  const shown = order.filter((game) => vibe === "all" || game.vibes.includes(vibe));
  const fits = (game) => !count || fit(game, count) > 0;
  const level = (n) => shown.filter((game) => fit(game, count) === n);
  // The favorites lead the main shelf, as long as they work for this many people.
  const top = vibe === "all" ? order.filter((game) => FAVORITES.includes(game) && fits(game)) : [];
  const rest = (games) => games.filter((game) => !top.includes(game));
  const ranked = matched ? suggest(GAMES, matched, match.luck) : [];
  const change = (next) => { match = next; redraw((x) => x + 1); };
  const answered = (answers) => {
    setQuiz(null);
    if (!Object.keys(answers).length) return change(null); // nothing to go on
    change({ answers, luck: GAMES.map(() => Math.random()), shown: FEW, fresh: true });
    if (vibe !== "all") go("");
    setTimeout(() => {
      if (match) match.fresh = false;
      document.querySelector(".matched")?.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" });
    }, vibe === "all" ? 60 : 500);
  };
  const FAVORITE = _("House favorites", "Favoritos da casa", "Favoritos de la casa");
  const shelves = matched
    ? [[null, ranked.slice(0, match.shown)]]
    : !count || couples
    ? couples ? [[null, [...shown].sort((a, b) => (b.max === 2) - (a.max === 2))]] : [[top.length ? FAVORITE : null, top], [top.length ? _("The rest of the box", "O resto da caixa", "El resto de la caja") : null, rest(shown)]].filter(([, games]) => games.length)
    : [
        [FAVORITE, top],
        [_(`Best with ${count}`, `Perfeitos pra ${count}`, `Ideales para ${count}`), rest(level(2))],
        [_(`Also good with ${count}`, `Também funcionam com ${count}`, `También sirven para ${count}`), rest(level(1))],
        [_("For another night", "Pra outro dia", "Para otro día"), level(0)],
      ].filter(([, games]) => games.length);
  const saves = hosting ? [] : savedGames();
  const room = !hosting && savedRoom();
  const joined = !hosting && lastJoined();
  const playing = hosting && session.game && !session.game.state.over && session.game;

  shelf = vibe === "all" ? "" : vibe;
  const spin = useRef(0);
  useEffect(() => () => { cancelAnimationFrame(spin.current); clearTimeout(spin.current); }, []);

  // The highlight runs along the shelf, slowing down, and the page follows it.
  const roll = () => {
    const best = count && !couples && !matched ? level(2) : [];
    const pool = shelves.flatMap(([, games]) => games).filter((game) => (best.length ? best.includes(game) : fits(game)));
    if (!pool.length || rolling) return;
    const middles = pool.map((game) => { const box = document.querySelector(`.box[href="#/g/${game.id}"]`).getBoundingClientRect(); return scrollY + (box.top + box.bottom) / 2; });
    const target = Math.floor(Math.random() * pool.length);
    const land = () => {
      scrollTo(0, middles[target] - innerHeight / 2);
      setRolling({ id: pool[target].id, won: true });
      play("flip");
      buzz([20, 40, 40]);
      spin.current = setTimeout(() => { setRolling(null); go(`g/${pool[target].id}`); }, calm() ? 900 : 650);
    };
    if (calm()) return land();
    const top = scrollY;
    const eye = top + innerHeight / 2;
    const near = middles.reduce((found, y, i) => (Math.abs(y - eye) < Math.abs(middles[found] - eye) ? i : found), 0);
    const path = hops(near, target, pool.length);
    const time = 1500 + Math.min(900, path.length * 25);
    let began = null;
    let last = -1;
    let ticked = 0;
    const step = (now) => {
      began ??= now;
      const t = Math.min(1, (now - began) / time);
      const at = (1 - (1 - t) ** 3) * (path.length - 1);
      const [a, b] = [middles[path[Math.floor(at)]], middles[path[Math.ceil(at)]]];
      const follow = a + (b - a) * (at % 1) - innerHeight / 2;
      const catchUp = Math.min(1, t * 5); // the shelf may start out of sight
      const hop = Math.round(at);
      const lit = middles[path[hop]] - innerHeight / 2;
      // Never lose sight of the lit card, however fast it's going.
      const slack = Math.max(innerHeight * 0.3, Math.abs(middles[near] - eye) * (1 - t * 8));
      scrollTo(0, Math.min(lit + slack, Math.max(lit - slack, top + (follow - top) * catchUp * (2 - catchUp))));
      if (hop !== last) { last = hop; setRolling({ id: pool[path[hop]].id }); if (now - ticked > 60) { ticked = now; play("tick"); } }
      if (t < 1) spin.current = requestAnimationFrame(step); else land();
    };
    spin.current = requestAnimationFrame(step);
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
        <p class="room-label">${_("Or everyone on their own phone", "Ou cada um no seu celular", "O cada quien en su celular")}</p>
        <div class="room-row">
          <button class="btn plain" onClick=${() => { lineUp(null); go("room"); }}>${_("Open a room", "Criar sala", "Abrir sala")}</button>
          <button class="btn plain" onClick=${() => go("join")}>${_("Join a room", "Entrar numa sala", "Entrar a una sala")}</button>
        </div>`}

    ${playing && html`<div class="resume" style=${themeStyle(playing.id)}><button onClick=${() => go("play")}><${Art} id=${playing.id} /><span><b>${_("Back to", "Voltar pra", "Volver a")} ${tx(gameById(playing.id).name)}</b><small>${_("It's still going on everyone's phone", "Ainda tá rolando no celular de todo mundo", "Sigue en el celular de todos")}</small></span></button></div>`}
    ${joined && html`<div class="resume"><button onClick=${() => { enterRoom(joined.code); go("room"); }}><b>${_(`Back to room ${joined.code}`, `Voltar pra sala ${joined.code}`, `Volver a la sala ${joined.code}`)}</b>${joined.host && html`<small>${_(`${joined.host} opened it`, `Sala de ${joined.host}`, `La abrió ${joined.host}`)}</small>`}</button>
      <button class="icon-btn" onClick=${forgetJoined} aria-label=${_("Forget it", "Descartar", "Descartar")}><${Icon} name="close" /></button></div>`}
    ${room && html`<div class="resume"><button onClick=${() => { hostRoom(room); go(room.game ? "play" : "room"); }}><b>${_(`Reopen room ${room.code}`, `Reabrir a sala ${room.code}`, `Reabrir la sala ${room.code}`)}</b><small>${room.people.map((p) => p.name).join(", ")}</small></button>
      <button class="icon-btn" onClick=${dropSavedRoom} aria-label=${_("Forget it", "Descartar", "Descartar")}><${Icon} name="close" /></button></div>`}
    ${saves.map((save) => html`<div class="resume" key=${save.id} style=${themeStyle(save.id)}><button onClick=${() => resumeGame(save.id) && go("play")}><${Art} id=${save.id} /><span><b>${_("Continue", "Continuar", "Continuar")} ${tx(gameById(save.id).name)}</b><small>${save.players.map((p) => p.name).join(", ")}</small></span></button>
      <button class="icon-btn" onClick=${() => forgetSave(save.id)} aria-label=${_("Forget it", "Descartar", "Descartar")}><${Icon} name="close" /></button></div>`)}

    <nav class="vibes" aria-label=${_("Filter games", "Filtrar jogos", "Filtrar juegos")}>${VIBES.map(([id, name]) => html`<a key=${id} href=${id === "all" ? "#/" : `#/${id}`} aria-current=${vibe === id && !matched ? "true" : undefined} onClick=${() => match && change(null)}>${tx(name)}</a>`)}</nav>

    ${matched
      ? html`<header class="matched"><h2>${_("Try these first", "Comecem por estes", "Empiecen por estos")}</h2>
          <div class="chips">${["count", "who", "mood", "phones", "time"].map((id) => html`<button key=${id} class=${cx("chip", matched[id] == null && "blank")} onClick=${() => { play("tap"); if (known[id] == null) setQuiz([id]); else if (hosting) go("room"); else openCrew(); }}>${matched[id] == null ? `+ ${TOPICS[id]()}` : nameOf(id, matched[id])}</button>`)}</div></header>`
      : couples
      ? html`<header class="couples-head"><h2>${_("Just the two of you", "Só vocês", "Solo ustedes")}</h2><p>${_("For a dinner, a train ride or a slow Sunday. Funny first, honest when you want it.", "Pro jantar, pra estrada ou pra um domingo sem pressa. Começa engraçado e fica sincero quando vocês quiserem.", "Para una cena, un viaje o un domingo sin prisa. Empieza con risas y se pone honesto cuando quieran.")}</p></header>`
      : html`<div class="sizes" role="group" aria-label=${_("How many of you?", "Quantas pessoas?", "¿Cuántas personas?")}><span>${_("How many?", "Quantas pessoas?", "¿Cuántas personas?")}</span>${SIZES.map((n) => html`<button key=${n} aria-pressed=${count === n || (n === 6 && count > 6)} onClick=${() => ask(n)}>${n === 6 ? "6+" : n}</button>`)}</div>`}

    ${vibe === "all" && !matched && (count === 2 || !count) && html`<a class="couples-card" href="#/couples"><${Art} id="peas" /><span><b>${_("Just the two of you?", "Só vocês?", "¿Solo ustedes?")}</b><small>${_("There's a shelf for couples.", "Tem uma prateleira só pra casais.", "Hay un estante solo para parejas.")}</small></span><${Icon} name="next" /></a>`}

    ${shelves.map(([title, games]) => html`<section key=${title ?? "all"}>${title && html`<h2 class="shelf-title">${title}</h2>`}
      <ul class=${cx("shelf", matched && match.fresh && "fresh")}>${games.map((game) => html`<${Box} key=${game.id} game=${game} count=${count} lit=${rolling?.id === game.id} won=${rolling?.won && rolling.id === game.id} />`)}</ul></section>`)}

    ${matched && html`<div class="more-row">
      ${ranked.length > match.shown && html`<button class="btn plain" onClick=${() => { play("tap"); change({ ...match, shown: match.shown + FEW }); }}>${_("Show a few more", "Mostrar mais alguns", "Mostrar algunos más")}</button>`}
      <button class="btn quiet" onClick=${() => { change(null); scrollTo(0, 0); }}>${_(`See all ${GAMES.length} games`, `Ver os ${GAMES.length} jogos`, `Ver los ${GAMES.length} juegos`)}</button></div>`}

    <div class="pickers" aria-busy=${Boolean(rolling)}>
      <button class="btn primary roll" onClick=${roll}><span aria-hidden="true">🎲</span> ${_("Pick one", "Sortear um", "Sortear uno")}</button>
      <button class="btn primary help" onClick=${() => { play("tap"); setQuiz(questions(known)); }}><span aria-hidden="true">💡</span> ${_("Help us choose", "Ajuda a escolher", "Ayuda a elegir")}</button>
    </div>
    ${quiz && html`<${Quiz} steps=${quiz} known=${{ ...match?.answers, ...known }} onDone=${answered} onClose=${() => setQuiz(null)} />`}
    <footer class="colophon"><${FooterLinks} /><p>${_("Works offline once it's loaded. On one phone, what you type stays there. In a room, it goes to the host's phone.", "Depois de abrir uma vez, funciona sem internet. Num celular só, o que vocês escrevem fica nele. Numa sala, vai pro celular de quem criou a sala.", "Después de abrirlo una vez, funciona sin internet. En un solo celular, lo que escriben se queda ahí. En una sala, llega al celular de quien abrió la sala.")}</p></footer>
  </main>`;
}
