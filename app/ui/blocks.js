// Draws the blocks that games describe. Games never touch the DOM.
import { buzz, COLORS, deliberate, play, tx, _ } from "../lib.js";
import { clockOffset } from "../session.js";
import { BigButton, Glyphs, Maze, Switches, Wires } from "./bomb.js";
import { Hand, Rules, Table } from "./cards.js";
import { Bid, Dice, Field, Form, Grid, Ring, Stock, Tiles, Turn } from "./deck.js";
import { Draw, Sketch } from "./draw.js";
import { cx, html, useEffect, useRef, useState, useStill } from "./h.js";
import { ROLES } from "../games/werewolf.js";

// **bold** is the only markup copy may use.
const rich = (text) => tx(text).split("**").map((part, i) => (i % 2 ? html`<b>${part}</b>` : part));

export const Face = ({ person, size = "" }) => html`<span class=${cx("face", size)} style=${`--c:${COLORS[person.color] ?? COLORS[0]}`} aria-hidden="true">${person.emoji}</span>`;
export const Person = ({ person, size }) => html`<span class="person"><${Face} person=${person} size=${size} /><span class="person-name">${person.name}</span></span>`;

const allowed = (ctx, thing) => ctx.view.private || ctx.host || thing.open || (thing.by != null && thing.by === ctx.seat);
const Waiting = ({ ctx, thing }) => html`<p class="hint">${thing?.by != null
  ? _(`${ctx.players[thing.by].name} decides this one.`, `Quem decide é ${ctx.players[thing.by].name}.`, `Decide ${ctx.players[thing.by].name}.`)
  : _(`${ctx.hostName ?? "The host"} controls the game.`, `${ctx.hostName ?? "Quem criou a sala"} conduz o jogo.`, `${ctx.hostName ?? "Quien abrió la sala"} lleva el juego.`)}</p>`;

function Buttons({ block, ctx }) {
  const items = block.items.filter((item) => allowed(ctx, item));
  if (!items.length && block.items.every((item) => item.kind === "quiet")) return null; // nothing worth waiting for
  if (!items.length) return html`<${Waiting} ctx=${ctx} thing=${block.items[0]} />`;
  return html`<div class=${cx("foot", block.row && "row", block.row === "even" && "even")}>
    ${items.map((item) => html`<button key=${JSON.stringify(item.do)} class=${cx("btn", item.kind)} disabled=${item.peek && !ctx.peeked}
      onClick=${() => { if (!deliberate(item.do)) return; play("tap"); buzz(); ctx.act(item.do); }}>${tx(item.label)}</button>`)}
    ${items.some((item) => item.peek) && !ctx.peeked && html`<p class="hint">${_("Tap the card first", "Primeiro, toque na carta", "Primero toca la carta")}</p>`}
  </div>`;
}

function Secret({ block, ctx }) {
  const [open, setOpen] = useState(false);
  const card = useRef();
  // Long secrets can run under the pinned button. Bring the whole card up when it opens.
  useEffect(() => {
    if (open && card.current.getBoundingClientRect().bottom > innerHeight - 130) card.current.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [open]);
  const flip = () => { setOpen(!open); play("flip"); buzz(); if (!open) ctx.onPeek?.(); };
  return html`<button ref=${card} class=${cx("flip", open && "open")} onClick=${flip} aria-expanded=${open}>
    <span class="flip-in">
      <span class="flip-back" aria-hidden=${open}><span class="flip-eye">👀</span><b>${_("Tap to peek", "Toque para ver", "Toca para ver")}</b><small>${_("Tap again to hide", "Toque de novo para esconder", "Toca otra vez para taparla")}</small></span>
      <span class=${cx("flip-front", open && block.tone)} aria-hidden=${!open}>${open && html`
        ${block.icon && html`<${RoleIcon} role=${block.icon} />`}
        <small>${tx(block.label)}</small><strong class=${cx(block.huge && "huge", tx(block.text).length > 26 && "long")}>${tx(block.text)}</strong>${block.sub && html`<span>${rich(block.sub)}</span>`}`}
      </span>
    </span>
  </button>`;
}

const ROLE_EMOJI = { wolf: "🐺", seer: "🔮", doctor: "💉", hunter: "🏹", jester: "🃏", villager: "🧑‍🌾" };
const RoleIcon = ({ role }) => html`<span class="role-icon">${ROLES[role] && ROLE_EMOJI[role]}</span>`;

function Pick({ block, ctx }) {
  const [chosen, setChosen] = useState([]);
  const need = block.many ?? 1;
  const can = allowed(ctx, block);
  const toggle = (value) => {
    if (!can) return;
    play("tap");
    buzz();
    if (block.instant) return ctx.act({ type: block.do, value });
    setChosen(chosen.includes(value) ? chosen.filter((v) => v !== value) : [...chosen, value].slice(block.atLeast ? 0 : -need));
  };
  const people = block.options.some((option) => option.seat != null);
  return html`<div class="pick">
    ${block.hint && html`<p class="hint">${tx(block.hint)}</p>`}
    <div class=${cx("options", block.layout ?? (people ? "people" : "words"), block.options.length > 8 && "dense", block.instant && "instant")} role="group">
      ${block.options.map((option) => html`<button key=${option.value} class=${cx("option", option.kind)} aria-pressed=${block.instant ? undefined : chosen.includes(option.value)} disabled=${!can}
        style=${option.seat != null ? `--c:${COLORS[ctx.players[option.seat].color]}` : ""} onClick=${() => toggle(option.value)}>
        ${option.seat != null ? html`<${Person} person=${ctx.players[option.seat]} />` : html`<span>${tx(option.label)}</span>`}
        ${option.note && html`<strong>${tx(option.note)}</strong>`}
        ${option.sub && html`<small>${tx(option.sub)}</small>`}
      </button>`)}
    </div>
    ${can
      ? !block.instant && html`<div class="foot"><button class="btn primary" disabled=${block.atLeast ? chosen.length < block.atLeast : chosen.length !== need} onClick=${() => { play("tap"); buzz(20); ctx.act({ type: block.do, value: block.many || block.atLeast ? chosen : chosen[0] }); }}>${tx(block.confirm)}</button></div>`
      : html`<${Waiting} ctx=${ctx} thing=${block} />`}
  </div>`;
}

function Input({ block, ctx }) {
  const count = block.lines ?? 1;
  const [values, setValues] = useState(() => Array(count).fill(""));
  const [hint, setHint] = useState(0);
  const set = (i, value) => setValues((old) => old.map((v, j) => (j === i ? value : v)));
  const numeric = block.mode === "number";
  const ready = values.every((value) => (numeric ? /^\s*-?\d+([.,]\d+)?\s*$/.test(value) : value.trim()));
  const placeholder = (i) => tx(Array.isArray(block.placeholder) ? block.placeholder[i] : block.placeholder);
  const submit = (event) => {
    event.preventDefault();
    if (!ready) return;
    document.activeElement?.blur();
    play("tap");
    ctx.act({ type: block.do, value: block.lines ? values : values[0] });
  };
  const suggest = () => {
    const empty = values.findIndex((value) => !value.trim());
    if (empty < 0) return;
    set(empty, tx(block.hints[hint % block.hints.length]));
    setHint(hint + 1);
  };
  return html`<form class="input" onSubmit=${submit}>
    ${values.map((value, i) => html`<input key=${i} value=${value} onInput=${(event) => set(i, event.currentTarget.value)} maxlength=${block.max} placeholder=${placeholder(i)} aria-label=${placeholder(i)}
      inputmode=${numeric ? "numeric" : "text"} enterkeyhint=${i < count - 1 ? "next" : "done"} autocomplete="off" autocorrect="off" spellcheck="false"
      onKeyDown=${(event) => { if (event.key === "Enter" && i < count - 1) { event.preventDefault(); event.currentTarget.nextElementSibling?.focus(); } }} />`)}
    ${block.hints && html`<button type="button" class="btn quiet small" onClick=${suggest} disabled=${values.every((v) => v.trim())}>${_("Suggest an idea", "Sugerir uma ideia", "Sugerir una idea")}</button>`}
    <div class="foot"><button class="btn primary" disabled=${!ready}>${tx(block.confirm)}</button></div>
  </form>`;
}

const polar = (value, r) => { const a = Math.PI * (1 - value / 100); return [160 + Math.cos(a) * r, 160 - Math.sin(a) * r]; };
function wedge(from, to, r = 138) {
  const [x1, y1] = polar(Math.max(0, from), r);
  const [x2, y2] = polar(Math.min(100, to), r);
  return `M160 160L${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}Z`;
}

function Dial({ block, ctx }) {
  const live = Boolean(block.do) && allowed(ctx, block);
  const [drag, setDrag] = useState(null);
  const svg = useRef();
  useStill(svg, live);
  const sent = useRef(0);
  const value = drag ?? block.value;
  const send = (next, force) => {
    setDrag(next);
    if (!force && Date.now() - sent.current < 90) return;
    sent.current = Date.now();
    ctx.act({ type: block.do, value: next });
  };
  const at = (event) => {
    const box = svg.current.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 320 - 160;
    const y = Math.max(0, 160 - ((event.clientY - box.top) / box.height) * 176);
    return Math.round(100 * (1 - Math.atan2(y, x) / Math.PI));
  };
  const handlers = live && {
    onPointerDown: (event) => { event.currentTarget.setPointerCapture(event.pointerId); send(at(event)); },
    onPointerMove: (event) => event.currentTarget.hasPointerCapture(event.pointerId) && send(at(event)),
    onPointerUp: (event) => { send(at(event), true); setDrag(null); buzz(); },
    onPointerCancel: () => setDrag(null),
  };
  const key = (event) => {
    const by = { ArrowLeft: -2, ArrowDown: -2, ArrowRight: 2, ArrowUp: 2 }[event.key];
    if (by) { event.preventDefault(); ctx.act({ type: block.do, value: Math.min(100, Math.max(0, block.value + by)) }); }
  };
  const { target } = block;
  return html`<div class=${cx("dial", live && "live", block.reveal && "reveal")}>
    <svg ref=${svg} viewBox="0 0 320 176" ...${handlers || {}} tabindex=${live ? 0 : undefined} onKeyDown=${live ? key : undefined}
      role=${live ? "slider" : "img"} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${value ?? undefined} aria-label=${`${tx(block.left)} – ${tx(block.right)}`}>
      <path class="dial-face" d=${wedge(0, 100, 150)} />
      ${target != null && html`<g class="dial-target">
        <path d=${wedge(target - 14, target + 14)} fill="#ffd84a" /><path d=${wedge(target - 9, target + 9)} fill="#ffa43a" /><path d=${wedge(target - 4, target + 4)} fill="#ff5f48" />
        ${[[-11.5, 2], [-6.5, 3], [0, 4], [6.5, 3], [11.5, 2]].map(([d, n]) => { const [x, y] = polar(target + d, 122); return target + d > 1 && target + d < 99 && html`<text x=${x} y=${y + 5} text-anchor="middle">${n}</text>`; })}
      </g>`}
      ${Array.from({ length: 21 }, (_v, i) => { const [x1, y1] = polar(i * 5, 150); const [x2, y2] = polar(i * 5, i % 5 ? 143 : 137); return html`<path class="dial-tick" d=${`M${x1} ${y1}L${x2} ${y2}`} />`; })}
      ${value != null && html`<g class="dial-needle" style=${`transform:rotate(${(value - 50) * 1.8}deg)`}><path d="M153 160L160 26L167 160Z" /><circle cx="160" cy="26" r="9" /></g>`}
      <circle class="dial-hub" cx="160" cy="160" r="16" />
    </svg>
    <div class="dial-ends"><span>${tx(block.left)}</span><span>${tx(block.right)}</span></div>
  </div>`;
}

function Order({ block, ctx }) {
  const [drag, setDrag] = useState(null); // { id, ids, dy }
  const list = useRef();
  const start = useRef();
  const ids = drag?.ids ?? block.items.map((item) => item.id);
  const byId = Object.fromEntries(block.items.map((item) => [item.id, item]));
  const row = block.items.length > 7 ? 52 : 62;
  const commit = (next) => ctx.act({ type: block.do, value: next });
  const shift = (id, by) => {
    const from = ids.indexOf(id);
    const to = Math.min(ids.length - 1, Math.max(0, from + by));
    if (to === from) return;
    const next = ids.filter((other) => other !== id);
    next.splice(to, 0, id);
    return next;
  };
  const down = (event, id) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { y: event.clientY, index: ids.indexOf(id) };
    setDrag({ id, ids, dy: 0 });
    buzz();
  };
  const move = (event, id) => {
    if (drag?.id !== id) return;
    const dy = event.clientY - start.current.y;
    const to = Math.min(ids.length - 1, Math.max(0, start.current.index + Math.round(dy / row)));
    const now = ids.indexOf(id);
    let next = ids;
    if (to !== now) { next = shift(id, to - now); buzz(8); play("tap"); }
    setDrag({ id, ids: next, dy: dy - (to - start.current.index) * row });
  };
  const up = (id) => {
    if (drag?.id !== id) return;
    commit(drag.ids);
    setDrag(null);
  };
  const keys = (event, id) => {
    const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    const next = by && shift(id, by);
    if (next) { event.preventDefault(); commit(next); }
  };
  return html`<div class="order">
    <p class="pole">↑ ${tx(block.low)}</p>
    <div class="order-list" ref=${list} style=${`height:${ids.length * row}px;--row:${row}px`}>
      ${block.items.map((item) => {
        const held = drag?.id === item.id;
        const y = ids.indexOf(item.id) * row + (held ? drag.dy : 0);
        const grab = {
          onPointerDown: (event) => down(event, item.id), onPointerMove: (event) => move(event, item.id),
          onPointerUp: () => up(item.id), onPointerCancel: () => up(item.id),
        };
        // On long lists only the grip drags, so the page can still be scrolled.
        const short = ids.length <= 7;
        return html`<div key=${item.id} class=${cx("order-item", held && "held", short && "grab")} style=${`transform:translateY(${y}px);--c:${COLORS[ctx.players[item.seat].color]}`}
          tabindex="0" role="button" aria-label=${`${ids.indexOf(item.id) + 1}. ${ctx.players[item.seat].name}. ${_("Use the arrow keys to move", "Use as setas para mover", "Usa las flechas para mover")}`} onKeyDown=${(event) => keys(event, item.id)} ...${short ? grab : {}}>
          <${Person} person=${ctx.players[item.seat]} />${item.note && html`<small>${tx(item.note)}</small>`}<span class="grip grab" aria-hidden="true" ...${short ? {} : grab}></span>
        </div>`;
      })}
    </div>
    <p class="pole">↓ ${tx(block.high)}</p>
  </div>`;
}

export function Timer({ block, ctx }) {
  const left = () => Math.max(0, block.endsAt - (Date.now() + clockOffset())) / 1000;
  const [seconds, setSeconds] = useState(left);
  const rang = useRef(left() <= 0 && !block.do);
  useEffect(() => {
    let last = Math.ceil(left());
    if (left() > 0) rang.current = false; // more time, or the next countdown
    const id = setInterval(() => {
      const now = left();
      setSeconds(now);
      const whole = Math.ceil(now);
      if (!block.quiet && whole !== last && whole > 0 && whole <= 5) { play("tick"); buzz(15); }
      last = whole;
      if (now <= 0 && !rang.current) {
        rang.current = true;
        if (!block.quiet) { play("buzz"); buzz([120, 60, 120]); }
        if (block.do && allowed(ctx, block)) ctx.act({ type: block.do });
      }
    }, 200);
    return () => clearInterval(id);
  }, [block.endsAt]);
  const whole = Math.ceil(seconds);
  return html`<div class=${cx("timer", !block.quiet && whole <= 5 && "hot", block.quiet && "calm")} role="timer" style=${`--left:${Math.min(1, seconds / block.total)}`}>
    <span>${whole > 0 ? (block.total > 60 ? `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}` : whole) : _("Time's up!", "Tempo esgotado!", "¡Se acabó el tiempo!")}</span><i></i>
  </div>`;
}

export function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  canvas.className = "confetti";
  document.body.append(canvas);
  const w = (canvas.width = innerWidth);
  const h = (canvas.height = innerHeight);
  const ctx = canvas.getContext("2d");
  const bits = Array.from({ length: 130 }, () => ({
    x: w / 2 + (Math.random() - 0.5) * w * 0.5, y: h * 0.32, vx: (Math.random() - 0.5) * 15, vy: -Math.random() * 15 - 3,
    size: 6 + Math.random() * 8, spin: Math.random() * 6, color: COLORS[Math.floor(Math.random() * COLORS.length)],
  }));
  const began = performance.now();
  (function frame(now) {
    ctx.clearRect(0, 0, w, h);
    for (const bit of bits) {
      bit.vy += 0.42; bit.vx *= 0.985; bit.x += bit.vx; bit.y += bit.vy; bit.spin += 0.12;
      ctx.save(); ctx.translate(bit.x, bit.y); ctx.rotate(bit.spin); ctx.fillStyle = bit.color;
      ctx.fillRect(-bit.size / 2, -bit.size / 3, bit.size, bit.size * 0.66 * Math.abs(Math.cos(bit.spin * 1.3)) + 1);
      ctx.restore();
    }
    if (now - began < 3200) requestAnimationFrame(frame);
    else canvas.remove();
  })(began);
}

function Fx({ block }) {
  useEffect(() => {
    play(block.kind);
    if (block.kind === "confetti") { confetti(); buzz([20, 40, 20]); }
    if (block.kind === "boom") buzz([60, 30, 90]);
  }, []);
  return null;
}

// Shrinks card text until it fits, so a long prompt never pushes the buttons away.
function Card({ block }) {
  const text = tx(block.text);
  const size = text.length > 130 ? "s" : text.length > 70 ? "m" : text.length > 24 ? "l" : "xl";
  return html`<div class=${cx("card", block.big && `big ${size}`, block.fill && "fill", block.tone)}>
    ${block.label && html`<small>${tx(block.label)}</small>`}<p>${text}</p>${block.sub && html`<span>${tx(block.sub)}</span>`}
  </div>`;
}

const label = (ctx, item) => (item.seat != null ? html`<${Person} person=${ctx.players[item.seat]} size="s" />` : html`<span class="person-name">${tx(item.label)}</span>`);

// Blocks from other files are told whether this person may use them.
const gated = (View) => ({ block, ctx }) => html`<${View} block=${block} ctx=${ctx} can=${Boolean(block.do) && allowed(ctx, block)} />`;

const VIEWS = {
  draw: ({ block, ctx }) => html`<${Draw} block=${block} ctx=${ctx} can=${allowed(ctx, block)} />${!allowed(ctx, block) && html`<${Waiting} ctx=${ctx} thing=${block} />`}`,
  sketch: Sketch,
  wires: gated(Wires),
  glyphs: gated(Glyphs),
  switches: gated(Switches),
  "big-button": gated(BigButton),
  maze: gated(Maze),
  table: Table,
  hand: Hand,
  rules: Rules,
  tiles: gated(Tiles),
  stock: gated(Stock),
  grid: gated(Grid),
  field: gated(Field),
  form: gated(Form),
  bid: gated(Bid),
  turn: Turn,
  dice: Dice,
  ring: Ring,
  eyebrow: ({ block }) => html`<p class="eyebrow">${tx(block.text)}</p>`,
  title: ({ block }) => html`<h1 class=${cx("title", block.big && "big")}>${rich(block.text)}</h1>`,
  text: ({ block }) => html`<p class="text">${rich(block.text)}</p>`,
  note: ({ block }) => html`<p class="note">${rich(block.text)}</p>`,
  card: Card, secret: Secret, buttons: Buttons, pick: Pick, input: Input, dial: Dial, order: Order, timer: Timer, fx: Fx,
  "order-line": ({ block, ctx }) => html`<ol class="line">${block.seats.map((seat) => html`<li key=${seat}><${Person} person=${ctx.players[seat]} size="s" /></li>`)}</ol>`,
  people: ({ block, ctx }) => html`<ul class="roster">${block.items.map((item) => html`<li key=${item.seat} class=${cx(item.out && "out", item.mark && "mark")}><${Person} person=${ctx.players[item.seat]} size="s" />${item.note && html`<small>${tx(item.note)}</small>`}</li>`)}</ul>`,
  bars: ({ block, ctx }) => {
    const top = Math.max(...block.items.map((item) => item.count));
    return html`<ul class="bars">${block.items.map((item) => html`<li style=${`--w:${item.count / top};--c:${item.seat != null ? COLORS[ctx.players[item.seat].color] : "#bbb"}`}>
      <span class="bar">${label(ctx, item)}<b>${item.count}</b></span><span class="voters">${item.voters.map((seat) => html`<${Face} person=${ctx.players[seat]} size="xs" />`)}</span></li>`)}</ul>`;
  },
  scores: ({ block, ctx }) => html`<details class="scores" open=${block.items.length <= 8}><summary>${_("Scores", "Placar", "Marcador")}</summary><ul>${block.items.map((item) => html`<li key=${item.seat}><${Person} person=${ctx.players[item.seat]} size="s" />${item.delta > 0 && html`<em>+${item.delta}</em>`}<b>${item.score}</b></li>`)}</ul></details>`,
  podium: ({ block, ctx }) => html`<ol class="podium">${block.items.map((item) => {
    const place = 1 + block.items.filter((other) => other.score > item.score).length;
    return html`<li key=${item.seat} class=${place === 1 && item.score > 0 ? "win" : ""}><i>${place}</i><${Person} person=${ctx.players[item.seat]} /><b>${item.score}</b></li>`;
  })}</ol>`,
  pair: ({ block, ctx }) => html`<div class=${cx("pair", block.versus && "versus")}>
    ${[["a", block.noteA], ["b", block.noteB]].map(([side, note], i) => html`${i === 1 && html`<span class="pair-link">${tx(block.link)}</span>`}
      <span class=${`pair-${side}`} style=${`--c:${COLORS[ctx.players[block[side]].color]}`}><${Face} person=${ctx.players[block[side]]} size="l" /><b>${ctx.players[block[side]].name}</b>${note && html`<small>${tx(note)}</small>`}</span>`)}
  </div>`,
  sides: ({ block, ctx }) => html`<div class="sides">${[block.a, block.b].map((side) => html`<div class=${side.kind}><small>${tx(side.label)}</small>${side.seats.map((seat) => html`<${Person} person=${ctx.players[seat]} size="s" />`)}</div>`)}</div>`,
  split: ({ block }) => html`<div class="split"><small>${tx(block.label)}</small><div>
    ${[[block.a, block.la, "good"], [block.b, block.lb, "bad"]].map(([n, text, kind]) => n > 0 && html`<span class=${kind} style=${`flex:${n}`}><b>${n}</b> ${tx(text)}</span>`)}</div></div>`,
  teams: ({ block, ctx }) => html`<div class="teams">${block.items.map((team) => html`<div class=${cx("team", `tint-${team.tint}`, team.win && "win")}><header><b>${tx(team.name)}</b>${team.score != null && html`<strong>${team.score}</strong>`}</header>
    <div>${team.seats.map((seat) => html`<${Person} person=${ctx.players[seat]} size="xs" />`)}</div></div>`)}</div>`,
  hearts: ({ block }) => html`<p class="hearts"><span>${tx(block.text)}</span><span role="img" aria-label=${_(`${block.n} of ${block.of} lives`, `${block.n} de ${block.of} vidas`, `${block.n} de ${block.of} vidas`)}>${Array.from({ length: block.of }, (_v, i) => html`<i class=${i < block.n ? "" : "gone"}>♥</i>`)}</span></p>`,
  scale: ({ block }) => html`<div class="scale"><b>${tx(block.title)}</b><div><span><i>1</i>${tx(block.low)}</span><span>${tx(block.high)}<i>100</i></span></div></div>`,
  numbers: ({ block, ctx }) => html`<ol class="numbers">${block.items.map((item, i) => html`<li key=${`${item.seat}-${i}`} class=${cx(item.n != null && "up", item.bad && "bad")}><${Person} person=${ctx.players[item.seat]} size="s" />${item.note && html`<small>${tx(item.note)}</small>`}<b>${item.n ?? "?"}</b></li>`)}</ol>`,
  answers: ({ block, ctx }) => html`<ul class="answers">${block.items.map((item) => html`<li key=${item.seat}><${Person} person=${ctx.players[item.seat]} size="s" /><p>${tx(item.text)}</p></li>`)}</ul>`,
  path: ({ block }) => html`<ol class="path">${block.items.map((item) => html`<li>${tx(item)}</li>`)}</ol>`,
  matches: ({ block, ctx }) => html`<ul class="matches">${block.items.map((item) => html`<li>
    ${[item.a, item.b].map((text, side) => html`<div class=${item.picks.includes(side) ? "on" : ""}><span>${tx(text)}</span><span class="faces">${[0, 1].filter((seat) => item.picks[seat] === side).map((seat) => html`<${Face} person=${ctx.players[seat]} size="s" />`)}</span></div>`)}
    ${item.fooled.length > 0 && html`<small>${item.fooled.length === 2 ? _("You both missed this one", "Ninguém acertou essa", "Nadie acertó esta") : _(`${ctx.players[item.fooled[0]].name} got this one wrong`, `${ctx.players[item.fooled[0]].name} errou esta`, `${ctx.players[item.fooled[0]].name} falló esta`)}</small>`}</li>`)}</ul>`,
  chips: ({ block }) => html`<ul class=${cx("wordlist", block.big && "big")}>${block.items.map((item) => html`<li>${tx(item)}</li>`)}</ul>`,
  crown: ({ block, ctx }) => html`<div class=${cx("crown", block.plain && "plain")}>${block.seats.map((seat) => html`<span>${!block.plain && html`<i aria-hidden="true">👑</i>`}<${Face} person=${ctx.players[seat]} size="xl" /></span>`)}</div>`,
  embers: ({ block }) => html`<p class="embers"><span aria-hidden="true">${"🔥".repeat(block.level)}</span> ${tx(block.text)}</p>`,
  starter: ({ block, ctx }) => html`<p class="starter"><${Face} person=${ctx.players[block.seat]} size="s" /> ${tx(block.text)}</p>`,
};

export const Blocks = ({ blocks, ctx }) => blocks.map((block, i) => {
  const View = VIEWS[block.t];
  return View ? html`<${View} key=${`${block.t}${i}`} block=${block} ctx=${ctx} />` : null;
});

