import { cleanOptions, optionValues } from "../engine.js";
import { gameById } from "../games/index.js";
import { LEVELS } from "../kit.js";
import { play, store, tx, unlockAudio, _ } from "../lib.js";
import { loadContent, seatable, session, startGame } from "../session.js";
import { Art, themeStyle } from "./art.js";
import { Person } from "./blocks.js";
import { cx, go, html, Icon, swap, useEffect, useState } from "./h.js";
import { Faces, headcount, Toggles, lastShelf } from "./home.js";

function Option({ option, options, count, categories, set }) {
  if (option.when && !option.when(options)) return null;
  const value = options[option.id];
  if (option.type === "toggle") {
    return html`<label class="toggle"><span><b>${tx(option.label)}</b>${option.note && html`<small>${tx(option.note)}</small>`}</span>
      <input type="checkbox" role="switch" checked=${value} onChange=${(event) => set(option.id, event.currentTarget.checked)} /></label>`;
  }
  if (option.type === "categories" || option.type === "levels") {
    const groups = option.type === "levels" ? LEVELS : categories;
    if (!groups) return null;
    const all = groups.map((group) => group.id);
    const chosen = value ?? all;
    const toggle = (id) => {
      const next = chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id];
      if (next.length) set(option.id, next.length === all.length ? null : next);
    };
    return html`<fieldset><legend>${tx(option.label)}</legend><div class="chips">${groups.map((group) => html`<button type="button" class="chip" aria-pressed=${chosen.includes(group.id)} onClick=${() => { play("tap"); toggle(group.id); }}>${tx(group.name)}</button>`)}</div></fieldset>`;
  }
  const values = optionValues(option, count);
  if (values.length < 2) return null;
  const note = values.find((entry) => entry.value === value)?.note;
  return html`<fieldset><legend>${tx(option.label)}</legend><div class=${option.layout === "wrap" ? "chips" : "segments"}>${values.map((entry) => html`<button type="button" key=${entry.value} class=${option.layout === "wrap" ? "chip" : ""} aria-pressed=${entry.value === value} onClick=${() => { play("tap"); set(option.id, entry.value); }}>${tx(entry.label)}</button>`)}</div>${note && html`<p class="hint">${tx(note)}</p>`}</fieldset>`;
}

export function Setup({ id, openCrew }) {
  const game = gameById(id);
  const everyone = seatable(game);
  const crowded = everyone.length > game.max;
  const [out, setOut] = useState(() => everyone.map((_p, i) => i).slice(game.max));
  const list = crowded ? everyone.filter((_p, i) => !out.includes(i)) : everyone;
  const bench = (i) => {
    play("tap");
    if (!out.includes(i)) return setOut([...out, i]);
    // Letting someone in when it's full sends the longest-seated person out.
    const next = out.filter((other) => other !== i);
    const seated = everyone.map((_p, j) => j).filter((j) => !next.includes(j) && j !== i);
    setOut(seated.length >= game.max ? [...next, seated[0]] : next);
  };
  const count = Math.min(game.max, Math.max(game.min, list.length));
  const room = session.role === "host";
  const lonely = game.phones === true && !room; // it can't be played on one phone
  const [chosen, setChosen] = useState(() => store.get("options", {})[id] ?? {});
  const [content, setContent] = useState(null);
  const [state, setState] = useState("idle");
  useEffect(() => {
    let live = true;
    loadContent(game).then((data) => live && setContent(data), () => {});
    return () => { live = false; };
  }, [id]);

  const options = cleanOptions(game, chosen, count, room);
  const set = (key, value) => {
    const next = { ...chosen, [key]: value };
    setChosen(next);
    store.set("options", { ...store.get("options", {}), [id]: next });
  };
  const short = game.min - list.length;
  const begin = async () => {
    unlockAudio();
    if (lonely) return go("room");
    if (short > 0) return room ? go("room") : openCrew();
    setState("loading");
    try {
      await startGame(id, options, list);
      swap("play");
    } catch {
      setState("error");
    }
  };

  return html`<main class="setup" style=${themeStyle(id)}>
    <header class="topbar"><a class="icon-btn" href=${`#/${lastShelf()}`} aria-label=${_("Back", "Voltar", "Volver")}><${Icon} name="back" /></a><${Toggles} /></header>
    <section class="cover"><${Art} id=${id} /><h1>${tx(game.name)}</h1><p>${tx(game.tagline)}</p>
      <ul class="facts"><li>${headcount(game)} ${_("players", "pessoas", "personas")}</li><li>${game.minutes > 60 ? _("all evening", "a noite toda", "toda la noche") : `~${game.minutes} min`}</li></ul></section>
    <section class="panel">
      <h2>${_("How to play", "Como se joga", "Cómo se juega")}</h2>
      <ol class="how">${game.how.map((line) => html`<li>${tx(line)}</li>`)}</ol>
      ${game.options.length > 0 && html`<div class="options-form">${game.options.map((option) => html`<${Option} key=${option.id} option=${option} options=${options} count=${count} categories=${content?.categories} set=${set} />`)}</div>`}
      <div class="foot start">
        ${state === "error" && html`<p class="hint error" role="alert">${_("Couldn't load the cards. Check your connection and try again.", "Não deu pra carregar as cartas. Veja sua conexão e tente de novo.", "No se pudieron cargar las cartas. Revisa tu conexión e intenta otra vez.")}</p>`}
        ${game.phones && !room && html`<p class="note">${lonely
          ? _("This one needs a phone each. Open a room, get people in, then pick it from the shelf.", "Esse precisa de um celular por pessoa. Crie uma sala, chame a galera e escolha o jogo na prateleira.", "Este necesita un celular por persona. Abre una sala, invita a los demás y elige el juego en el estante.")
          : _("On one phone, this is just the table and the pile. For secret hands, open a room so everyone uses their own.", "Num celular só, é só a mesa e o monte. Pra cada um ter cartas na mão, crie uma sala.", "En un solo celular, solo tienes la mesa y la pila. Para que cada quien tenga su mano, abre una sala.")}</p>`}
        ${lonely ? null : crowded ? html`<div class="bench"><p><b>${_(`This one's for ${game.max}. Who's in?`, `Esse é pra ${game.max}. Quem joga?`, `Este es para ${game.max}. ¿Quiénes juegan?`)}</b></p><div>${everyone.map((person, i) => html`<button key=${i} aria-pressed=${!out.includes(i)} onClick=${() => bench(i)}><${Person} person=${person} size="s" /></button>`)}</div></div>`
          : list.length > 0 && html`<button class="who" onClick=${room ? () => go("room") : openCrew}><${Faces} list=${list} /><span>${room ? _(`Room ${session.room.code}`, `Sala ${session.room.code}`, `Sala ${session.room.code}`) : _("Edit", "Editar", "Editar")}</span></button>`}
        <button class=${cx("btn", "primary")} disabled=${state === "loading" || (!lonely && crowded && short > 0)} onClick=${begin}>
          ${lonely ? _("Open a room", "Criar uma sala", "Abrir una sala") : short > 0 ? (list.length ? _(`Add ${short} more to play`, `${short === 1 ? "Falta" : "Faltam"} ${short} pra jogar`, `${short === 1 ? "Falta" : "Faltan"} ${short} para jugar`) : _("Add players", "Colocar os nomes", "Agregar nombres")) : _("Deal us in", "Bora jogar", "A jugar")}</button>
      </div>
    </section>
  </main>`;
}
