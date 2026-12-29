import { AVATARS, buzz, cleanName, freshLook, play, uniqueName, _ } from "../lib.js";
import { addLocal, MAX_PEOPLE, people, removePerson, session, setCrew, setMe } from "../session.js";
import { Face } from "./blocks.js";
import { cx, html, Icon, useRef, useState } from "./h.js";
import { Sheet } from "./sheet.js";

const nextEmoji = (current, taken) => {
  const from = AVATARS.indexOf(current);
  for (let i = 1; i <= AVATARS.length; i++) {
    const emoji = AVATARS[(from + i) % AVATARS.length];
    if (!taken.includes(emoji)) return emoji;
  }
  return current;
};

function AddName({ onAdd, full }) {
  const [name, setName] = useState("");
  const field = useRef();
  const add = (event) => {
    event.preventDefault();
    if (!cleanName(name)) return;
    onAdd(cleanName(name));
    play("tap");
    buzz();
    setName("");
    field.current.focus();
  };
  return html`<form class="add-name" onSubmit=${add}>
    <input ref=${field} value=${name} onInput=${(event) => setName(event.currentTarget.value)} maxlength="16" placeholder=${full ? _("The table is full", "A mesa está cheia") : _("Add a name", "Adicione um nome")} aria-label=${_("Name", "Nome")}
      disabled=${full} enterkeyhint="next" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" />
    <button class="btn primary" disabled=${!cleanName(name)}>${_("Add", "Incluir")}</button>
  </form>`;
}

export function CrewSheet({ onClose }) {
  const crew = session.crew;
  const update = (i, patch) => setCrew(crew.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  return html`<${Sheet} title=${_("Who's playing?", "Quem vai jogar?")} onClose=${onClose}>
    <p class="hint">${crew.length ? _("Tap a face to change it. The phone goes around in this order.", "Toque no rosto para trocar. O celular passa nesta ordem.") : _("Add everyone in the order you're sitting.", "Adicione todos na ordem em que estão sentados.")}</p>
    <ul class="crew-list">
      ${crew.map((person, i) => html`<li key=${person.emoji + person.color}>
        <button class="face-btn" onClick=${() => { play("tap"); update(i, { emoji: nextEmoji(person.emoji, crew.map((p) => p.emoji)) }); }} aria-label=${_(`Change ${person.name}'s face`, `Trocar o rosto de ${person.name}`)}><${Face} person=${person} /></button>
        <input value=${person.name} maxlength="16" aria-label=${_("Name", "Nome")} autocomplete="off" spellcheck="false"
          onChange=${(event) => { const name = cleanName(event.currentTarget.value); if (name) update(i, { name: uniqueName(name, crew.filter((_p, j) => j !== i)) }); else event.currentTarget.value = person.name; }} />
        <button class="icon-btn" onClick=${() => setCrew(crew.filter((_p, j) => j !== i))} aria-label=${_(`Remove ${person.name}`, `Remover ${person.name}`)}><${Icon} name="close" /></button>
      </li>`)}
    </ul>
    <${AddName} full=${crew.length >= MAX_PEOPLE} onAdd=${(name) => setCrew([...crew, { name: uniqueName(name, crew), ...freshLook(crew) }])} />
    <button class=${cx("btn", crew.length ? "good" : "quiet")} onClick=${onClose}>${crew.length ? _(`That's all ${crew.length} of us`, `Somos ${crew.length}`) : _("Later", "Depois")}</button>
  <//>`;
}

// Name and face for playing on your own phone.
export function MeForm({ label, onDone, busy }) {
  const { me } = session;
  const [name, setName] = useState(me.name);
  const submit = (event) => {
    event.preventDefault();
    if (!cleanName(name)) return;
    document.activeElement?.blur();
    setMe({ name: cleanName(name) });
    onDone?.();
  };
  return html`<form class="me-form" onSubmit=${submit}>
    <button type="button" class="face-btn big" onClick=${() => { play("tap"); setMe({ emoji: nextEmoji(me.emoji, []) }); }} aria-label=${_("Change my face", "Trocar meu rosto")}><${Face} person=${me} size="xl" /><small>${_("Tap to change", "Toque para trocar")}</small></button>
    <input value=${name} onInput=${(event) => setName(event.currentTarget.value)} maxlength="16" placeholder=${_("Your name", "Seu nome")} aria-label=${_("Your name", "Seu nome")} autocomplete="given-name" autocapitalize="words" spellcheck="false" />
    <button class="btn primary" disabled=${!cleanName(name) || busy}>${label}</button>
  </form>`;
}

export function RoomPeople({ editable }) {
  const list = people();
  return html`<ul class="crew-list room-list">${list.map((person, i) => {
    const online = editable ? person.local || Boolean(person.cid) : person.online;
    return html`<li key=${i} class=${online ? "" : "offline"}><${Face} person=${person} />
      <span class="person-name">${person.name}</span>
      <small>${i === 0 ? _("host", "anfitrião") : !online ? _("reconnecting…", "reconectando…") : person.local ? _("on the host's phone", "no celular do anfitrião") : ""}</small>
      ${editable && i > 0 && html`<button class="icon-btn" onClick=${() => removePerson(person.pid)} aria-label=${_(`Remove ${person.name}`, `Remover ${person.name}`)}><${Icon} name="close" /></button>`}
    </li>`;
  })}</ul>`;
}

export const AddPhoneless = () => html`<details class="phoneless"><summary>${_("Someone doesn't have a phone?", "Alguém está sem celular?")}</summary>
  <p class="hint">${_("Add them here and pass them this phone on their turn.", "Adicione aqui e passe este celular na vez da pessoa.")}</p>
  <${AddName} full=${people().length >= MAX_PEOPLE} onAdd=${addLocal} /></details>`;
