// Cards with a picture or a number, dice, whose turn it is, gifts going around a table,
// goods to trade, bingo cards, and a sheet of answers that saves itself while people type.
import { buzz, COLORS, deliberate, play, tx, _ } from "../lib.js";
import { cx, html, useEffect, useRef, useState } from "./h.js";

const send = (ctx, action) => { if (!deliberate(action)) return; play("tap"); buzz(); ctx.act(action); };

// These end up in a style, and in a room they come from the host's phone.
const hex = (color) => (/^#[0-9a-f]{3,8}$/i.test(color) ? color : null);
const count = (size) => (Number.isInteger(size) ? size : 1);

export function Tile({ item, block, ctx, can }) {
  const live = can && block.values.includes(item.value);
  const body = html`${item.corner && html`<i aria-hidden="true">${item.corner}</i>`}<b>${item.big}</b>${item.name && html`<span>${tx(item.name)}</span>`}${item.note && html`<small>${tx(item.note)}</small>`}`;
  const props = { class: cx("tile", item.on && "on", (item.dim || (block.faded && !live)) && "dim", String(item.big).length > 2 && "wide"), style: hex(item.color) ? `--t:${item.color}` : "", "aria-label": `${tx(item.label ?? item.name) || item.big}${item.corner ? ` ${item.corner}` : ""}` };
  return live ? html`<button type="button" ...${props} aria-pressed=${Boolean(item.on)} onClick=${() => send(ctx, { type: block.do, value: item.value })}>${body}</button>` : html`<span ...${props} role="img">${body}</span>`;
}

export function Tiles({ block, ctx, can }) {
  const first = block.items[0]?.value;
  const [seen, setSeen] = useState(first);
  // Everyone's phone nods when a new card lands.
  useEffect(() => { if (block.pulse && seen !== first) { setSeen(first); play("flip"); buzz(30); } }, [first]);
  const box = useRef();
  useEffect(() => { if (block.focus) box.current.scrollIntoView({ block: "center", behavior: "smooth" }); }, [block.focus]);
  return html`<section ref=${box} class=${cx("tiles", block.size)}>${block.label && html`<p class="tiles-label">${tx(block.label)}</p>`}<div>${block.items.map((item) => html`<${Tile} key=${item.value} item=${item} block=${block} ctx=${ctx} can=${can} />`)}</div></section>`;
}

export function Turn({ block, ctx }) {
  const mine = ctx.seat === block.seat;
  const person = ctx.players[block.seat];
  useEffect(() => { if (mine) buzz([30, 50, 30]); }, [mine]);
  return html`<p class=${cx("turn", mine && "mine")} role="status" style=${`--c:${COLORS[person.color]}`}><span aria-hidden="true">${person.emoji}</span>${mine ? _("Your turn", "Sua vez", "Tu turno") : _(`${person.name}'s turn`, `Vez de ${person.name}`, `Turno de ${person.name}`)}</p>`;
}

const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const Die = ({ face, lit, dim }) => html`<span class=${cx("die", lit && "lit", dim && "dim")} role="img" aria-label=${face}>${PIPS[face].map((at) => html`<i style=${`grid-area:${Math.ceil(at / 3)}/${((at - 1) % 3) + 1}`}></i>`)}</span>`;

export const Dice = ({ block, ctx }) => html`<ul class=${cx("dice", block.big && "big")}>${block.items.map((row, i) => {
  const hit = (face) => block.mark != null && (face === block.mark || (block.wild && face === 1));
  return html`<li key=${i}><b>${row.seat != null ? `${ctx.players[row.seat].emoji} ${ctx.players[row.seat].name}` : tx(row.label)}</b><span>${row.times && html`<em>${row.times} ×</em>`}${row.faces.map((face, j) => html`<${Die} key=${j} face=${face} lit=${hit(face)} dim=${block.mark != null && !hit(face)} />`)}</span></li>`;
})}</ul>`;

const parts = (value) => value.split("x").map(Number);
export function Bid({ block, ctx, can }) {
  const lowest = parts(block.values[0]);
  const [n, setN] = useState(lowest[0]);
  const [face, setFace] = useState(lowest[1]);
  // The table moved on: start again from the lowest bid allowed.
  useEffect(() => { setN(lowest[0]); setFace(lowest[1]); }, [block.values[0]]);
  if (!can) return null;
  const counts = block.values.map((value) => parts(value)[0]);
  const faces = [...new Set(block.values.map((value) => parts(value)[1]))].sort();
  const all = [...new Set([...faces, ...[2, 3, 4, 5, 6]])].sort();
  const ok = block.values.includes(`${n}x${face}`);
  const change = (by) => { play("tap"); setN(Math.min(Math.max(...counts), Math.max(Math.min(...counts), n + by))); };
  return html`<div class="bid">
    <div class="bid-count"><button type="button" aria-label=${_("One less", "Menos um", "Uno menos")} onClick=${() => change(-1)}>−</button><b aria-live="polite">${n}</b><button type="button" aria-label=${_("One more", "Mais um", "Uno más")} onClick=${() => change(1)}>+</button></div>
    <div class="bid-faces">${all.map((one) => html`<button type="button" key=${one} aria-pressed=${face === one} onClick=${() => { play("tap"); setFace(one); }}><${Die} face=${one} /></button>`)}</div>
    <button class="btn primary" disabled=${!ok} onClick=${() => send(ctx, { type: block.do, value: `${n}x${face}` })}>${ok ? tx(block.confirm) : _("Has to be higher", "Precisa ser mais alto", "Tiene que ser más alta")}</button>
  </div>`;
}

// People in a ring, in turn order, with you at the bottom. The next person is always clockwise.
export function Ring({ block, ctx }) {
  const n = block.items.length;
  const start = Math.max(0, block.items.findIndex((item) => item.seat === ctx.seat));
  return html`<div class=${cx("ring", n > 5 && "crowd")}>${block.items.map((item, i) => {
    const angle = Math.PI / 2 + ((i - start) * 2 * Math.PI) / n;
    const person = ctx.players[item.seat];
    return html`<div key=${item.seat} class=${cx("ring-seat", block.from === item.seat && "from", block.to === item.seat && "to")} style=${`left:${50 + Math.cos(angle) * (n > 5 ? 37 : 34)}%;top:${50 + Math.sin(angle) * (n > 5 ? 39 : 37)}%;--c:${COLORS[person.color]}`}>
      <span class="ring-gifts">${item.gifts.map((gift) => html`<span key=${gift.key} class=${cx("gift", gift.out && "out", gift.emoji && "open")}><b aria-hidden="true">${gift.emoji ?? "🎁"}</b><i aria-label=${gift.dir > 0 ? _("goes clockwise", "vai no sentido horário", "va en sentido horario") : _("goes counterclockwise", "vai no sentido anti-horário", "va en sentido antihorario")}>${gift.dir > 0 ? "↻" : "↺"}</i>${gift.name && html`<small>${tx(gift.name)}</small>`}</span>`)}</span>
      <span class="ring-name">${person.emoji} ${person.name}</span>${item.marks > 0 && html`<span class="ring-marks" aria-label=${item.marks}>${"✕".repeat(item.marks)}</span>`}
    </div>`;
  })}</div>`;
}

// Trading Floor: one row per kind, and one tap to offer that many. Tapping the same number takes it back.
export const Stock = ({ block, ctx, can }) => html`<ul class="stock">${block.items.map((item) => html`<li key=${item.value} class=${cx(item.on > 0 && "on")}>
  <span class="stock-what"><b aria-hidden="true">${item.big}</b><span>${tx(item.name)}<small>× ${item.count}</small></span></span>
  <span class="stock-offer">${Array.from({ length: item.most }, (_v, i) => i + 1).map((n) => html`<button type="button" key=${n} disabled=${!can} aria-pressed=${item.on === n} aria-label=${`${n} × ${tx(item.name)}`}
    onClick=${() => { play("tap"); buzz(); ctx.act({ type: block.do, value: `${item.value}:${item.on === n ? 0 : n}` }); }}>${n}</button>`)}</span>
</li>`)}</ul>`;

export const Grid = ({ block, ctx, can }) => html`<div class=${cx("grid", block.size === 3 && "words")} style=${`--n:${count(block.size)}`}>
  ${block.size === 5 && [..."BINGO"].map((letter) => html`<b key=${letter} aria-hidden="true">${letter}</b>`)}
  ${block.items.map((item) => {
    const value = `${item.value}:${item.on ? 0 : 1}`;
    const inside = item.text ? tx(item.text) : item.big;
    return can && block.do
      ? html`<button type="button" key=${item.value} aria-pressed=${item.on} onClick=${() => { if (!block.values.includes(value)) return; play("tap"); buzz(); ctx.act({ type: block.do, value }); }}>${inside}</button>`
      : html`<span key=${item.value} class=${cx(item.on && "on")}>${inside}</span>`;
  })}
</div>`;

// Minefield. Colour is never the only sign: every kind has its own mark.
const MARKS = { pink: "▲", blue: "●", free: "–", mine: "💣" };
export const Field = ({ block, ctx, can }) => html`<div class="field">${block.items.map((item) => {
  const inside = html`<b>${tx(item.text)}</b>${item.kind && html`<i aria-hidden="true">${MARKS[item.kind]}</i>`}`;
  const look = cx(item.kind, item.open && "open", item.aim && "aim");
  return can && block.values.includes(item.value)
    ? html`<button type="button" key=${item.value} class=${look} aria-pressed=${item.aim} onClick=${() => send(ctx, { type: block.do, value: item.value })}>${inside}</button>`
    : html`<span key=${item.value} class=${look}>${inside}</span>`;
})}</div>`;

// What people type is saved every moment, so nothing is lost when somebody else ends the round.
export function Form({ block, ctx, can }) {
  const [values, setValues] = useState(block.values);
  const latest = useRef(values);
  const act = useRef();
  act.current = ctx.act;
  const timer = useRef();
  const send = () => { clearTimeout(timer.current); timer.current = null; act.current({ type: block.do, value: latest.current }); };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { if (block.hurry && timer.current) send(); }, [block.hurry]);
  const set = (i, text) => {
    latest.current = latest.current.map((old, j) => (i === j ? text : old));
    setValues(latest.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(send, block.hurry ? 150 : latest.current.every((one) => one.trim()) ? 250 : 700);
  };
  const next = (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const inputs = [...event.currentTarget.closest(".form").querySelectorAll("input")];
    const after = inputs.slice(inputs.indexOf(event.currentTarget) + 1).find((input) => !input.value.trim());
    if (after) after.focus(); else event.currentTarget.blur();
  };
  if (!can) return null;
  return html`<div class="form">${block.fields.map((field, i) => html`<label key=${i}><span>${tx(field)}</span><input value=${values[i]} maxlength=${block.max} onInput=${(event) => set(i, event.currentTarget.value)} onBlur=${() => timer.current && send()} onKeyDown=${next}
    enterkeyhint=${i < block.fields.length - 1 ? "next" : "done"} autocomplete="off" autocorrect="off" spellcheck="false" /></label>`)}</div>`;
}
