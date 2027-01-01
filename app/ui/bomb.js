// The bomb's moving parts, used by Defuse It. The same drawings appear in the manual,
// without `do`, so what one person describes is what the other one sees.
import { buzz, play, tx, _ } from "../lib.js";
import { cx, html } from "./h.js";

export const WIRE = { red: "#ff4d4d", blue: "#3d8bff", yellow: "#ffd23f", green: "#35c98a", white: "#ffffff" };

// Hand-drawn signs with no obvious name. Describing them is the point.
const GLYPHS = {
  orbit: "M12 4a8 8 0 1 0 .01 0M12 10.5a1.5 1.5 0 1 0 .01 0",
  tent: "M4 18L12 4l8 14M4 21h16",
  curl: "M13 12a2 2 0 1 1-2-2c4-1 6 5 1 7-7 1-9-9-1-12 9-1 11 9 8 15",
  waves: "M3 8q3-4 6 0t6 0 6 0M3 16q3-4 6 0t6 0 6 0",
  target: "M12 3v18M3 12h18M12 7a5 5 0 1 0 .01 0",
  moon: "M16 4a9 9 0 1 0 4 14A8 8 0 0 1 16 4zM19 7v.01",
  bolt: "M14 3L6 13h6l-3 8 9-11h-6z",
  fish: "M4 12q7-9 13 0q-6 9-13 0zM17 12l4-4v8zM8 11v.01",
  key: "M8 5a4 4 0 1 0 .01 0M8 13v8M8 17h4M8 20h3",
  glass: "M6 3h12L6 21h12zM10 18h4",
  eye: "M3 12q9-10 18 0q-9 10-18 0zM12 9.5a2.5 2.5 0 1 0 .01 0M12 4V2M6 6L5 4M18 6l1-2",
  hook: "M9 21V9a4 4 0 1 1 8 0v3M14 12h6",
  dots: "M12 5a1.5 1.5 0 1 0 .01 0M6 16a1.5 1.5 0 1 0 .01 0M18 16a1.5 1.5 0 1 0 .01 0M12 9l-4 6h8z",
  ladder: "M8 3v18M16 3v18M8 8h8M8 13h8M8 18h8",
  shroom: "M4 12a8 8 0 0 1 16 0zM10 12v8h4v-8M9 8v.01M14 7v.01",
  star: "M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9",
};
export const Glyph = ({ id }) => html`<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d=${GLYPHS[id]} /></svg>`;

const press = (ctx, block, value) => { play("tap"); buzz(18); ctx.act({ type: block.do, value }); };

export const Wires = ({ block, ctx, can }) => html`<ol class="wires">${block.items.map((wire, i) => html`<li key=${i}><button class=${cx(wire.cut && "cut")} style=${`--w:${WIRE[wire.color]}`} disabled=${!can || wire.cut || !block.values.includes(i)} onClick=${() => press(ctx, block, i)}>
  <b>${i + 1}</b><i></i><span>${tx(wire.name)}</span></button></li>`)}</ol>`;

export const Glyphs = ({ block, ctx, can }) => html`<div class=${cx("glyphs", block.do && "pad")}>${block.rows.map((row, i) => html`<div key=${i}>${!block.do && html`<b>${String.fromCharCode(65 + i)}</b>`}${row.map((id) => block.do
  ? html`<button key=${id} class=${cx(block.lit.includes(id) && "lit")} disabled=${!can || block.lit.includes(id)} aria-label=${_("Sign", "Símbolo", "Símbolo")} onClick=${() => press(ctx, block, id)}><${Glyph} id=${id} /></button>`
  : html`<${Glyph} key=${id} id=${id} />`)}</div>`)}</div>`;

export const Switches = ({ block, ctx, can }) => html`<div class=${cx("switches", !block.do && "print")}>${block.label && html`<b>${tx(block.label)}</b>`}
  <div>${block.items.map((on, i) => html`<button key=${i} class=${on ? "on" : ""} disabled=${!can} aria-label=${`${i + 1}: ${on ? _("up", "para cima", "arriba") : _("down", "para baixo", "abajo")}`} onClick=${() => press(ctx, block, i)}><i></i></button>`)}</div></div>`;

export const BigButton = ({ block, ctx, can }) => html`<button class="big-button" style=${`--w:${WIRE[block.color]}`} disabled=${!can} onClick=${() => press(ctx, block, "push")}><span>${block.number}</span></button>`;

const ARROWS = [["up", "M12 19V5M5 12l7-7 7 7"], ["left", "M19 12H5M12 5l-7 7 7 7"], ["right", "M5 12h14M12 5l7 7-7 7"], ["down", "M12 5v14M5 12l7 7 7-7"]];
const SIDES = [["up", 1], ["right", 2], ["down", 4], ["left", 8]];

// `open` holds, for each cell, which sides you can walk through. Only the manual has it.
export const Maze = ({ block, ctx, can }) => html`<div class=${cx("maze", !block.do && "print")}>
  ${block.label && html`<b>${tx(block.label)}</b>`}
  <div class="maze-grid" style=${`--n:${Number(block.size)}`}>${Array.from({ length: block.size ** 2 }, (_v, i) => html`<span key=${i} class=${cx(...SIDES.map(([side, bit]) => block.open && !(block.open[i] & bit) && `wall-${side}`))}>
    ${i === block.star ? html`<i class="star">★</i>` : i === block.at ? html`<i class="you"></i>` : i === block.goal ? html`<i class="goal"></i>` : null}${i === block.star && i === block.at && html`<i class="you"></i>`}</span>`)}</div>
  ${block.do && html`<div class="pad-arrows">${ARROWS.map(([side, d]) => html`<button key=${side} class=${side} disabled=${!can} aria-label=${{ up: _("Up", "Para cima", "Arriba"), down: _("Down", "Para baixo", "Abajo"), left: _("Left", "Esquerda", "Izquierda"), right: _("Right", "Direita", "Derecha") }[side]} onClick=${() => press(ctx, block, side)}><svg class="icon" viewBox="0 0 24 24"><path d=${d} /></svg></button>`)}</div>`}
</div>`;
