// The drawing pad and finished drawings. A drawing is a list of strokes: { c: ink number,
// p: [x, y, x, y, ...] } on a 1000×1000 canvas, so it looks the same on every phone.
import { INK } from "../engine.js";
import { buzz, play, tx, _ } from "../lib.js";
import { cx, html, useRef, useState, useStill } from "./h.js";

// Same order as the player colours in lib.js, but darker, so every line shows up on paper.
export const INKS = ["#e8432f", "#1787d4", "#d99a00", "#1f9d57", "#8b4fe0", "#e04fa6", "#e27a00", "#0f9f95", "#7ba80f", "#4361d8", "#8a7348", "#b03ed6", "#9a6a2b", "#3d9c6b", "#3f7f9c", "#d8693f"];
const PALETTE = ["#1b1226", "#e8432f", "#1787d4", "#1f9d57", "#d99a00", "#8b4fe0", "#8a5a2b", "#ffffff"];

function line(p) {
  if (p.length < 5) return `M${p[0]} ${p[1]}L${(p[2] ?? p[0]) + 0.1} ${p[3] ?? p[1]}`;
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) d += `Q${p[i]} ${p[i + 1]} ${(p[i] + p[i + 2]) / 2} ${(p[i + 1] + p[i + 3]) / 2}`;
  return `${d}L${p[p.length - 2]} ${p[p.length - 1]}`;
}

const Strokes = ({ strokes, inks, replay }) => strokes.map((stroke, i) => html`<path key=${i} d=${line(stroke.p)} stroke=${inks[stroke.c] ?? inks[0]}
  stroke-width=${inks[stroke.c] === "#ffffff" ? 46 : 15} pathLength=${replay ? 1 : undefined} class=${replay ? "replay" : ""} style=${replay ? `animation-delay:${Math.min(i * 0.13, 2.6)}s` : ""} />`);

export const Sketch = ({ block }) => html`<svg class=${cx("paper", block.small && "small")} viewBox="0 0 1000 1000" role="img" aria-label=${_("A drawing", "Um desenho", "Un dibujo")}>
  <${Strokes} strokes=${block.strokes} inks=${block.players ? INKS : PALETTE} replay=${block.replay} /></svg>`;

export function Draw({ block, ctx, can }) {
  const [strokes, setStrokes] = useState([]);
  const [live, setLive] = useState(null);
  const [ink, setInk] = useState(0);
  const pad = useRef();
  useStill(pad, can);
  const current = useRef(null);
  const inks = block.one ? INKS : PALETTE;
  const used = strokes.reduce((sum, stroke) => sum + stroke.p.length / 2, 0);
  const full = block.one ? strokes.length > 0 : strokes.length >= INK.strokes || used >= INK.points;

  const at = (event) => {
    const box = pad.current.getBoundingClientRect();
    const fit = (value) => Math.min(1000, Math.max(0, Math.round(value * 1000)));
    return [fit((event.clientX - box.left) / box.width), fit((event.clientY - box.top) / box.height)];
  };
  const down = (event) => {
    if (full || current.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    current.current = { id: event.pointerId, c: block.one ? block.ink : ink, p: at(event) };
    setLive({ ...current.current });
  };
  const move = (event) => {
    const stroke = current.current;
    if (stroke?.id !== event.pointerId) return;
    const [x, y] = at(event);
    const n = stroke.p.length;
    if (Math.hypot(x - stroke.p[n - 2], y - stroke.p[n - 1]) < 9 || used + n / 2 >= (block.one ? INK.line : INK.points)) return;
    stroke.p = [...stroke.p, x, y];
    setLive({ ...stroke });
  };
  const up = (event) => {
    const stroke = current.current;
    if (stroke?.id !== event.pointerId) return;
    current.current = null;
    setLive(null);
    setStrokes((old) => [...old, { c: stroke.c, p: stroke.p }]);
    buzz(6);
  };

  if (!can) return html`<${Sketch} block=${{ strokes: block.base ?? [], players: true }} />`;
  return html`<div class=${cx("draw", block.one && "one")}>
    <svg ref=${pad} class="paper live" viewBox="0 0 1000 1000" onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up} role="img" aria-label=${_("Drawing pad", "Área de desenho", "Área de dibujo")}>
      ${block.base && html`<${Strokes} strokes=${block.base} inks=${INKS} />`}
      <${Strokes} strokes=${live ? [...strokes, live] : strokes} inks=${inks} />
    </svg>
    ${!block.one && html`<div class="inks" role="group" aria-label=${_("Color", "Cor", "Color")}>${PALETTE.map((color, i) => html`<button type="button" key=${color} aria-pressed=${ink === i} style=${`--i:${color}`} aria-label=${i === PALETTE.length - 1 ? _("Eraser", "Borracha", "Borrador") : `${_("Color", "Cor", "Color")} ${i + 1}`} onClick=${() => { play("tap"); setInk(i); }}></button>`)}</div>`}
    <div class="foot">
      <button class="btn primary" disabled=${!strokes.length} onClick=${() => { play("tap"); buzz(20); ctx.act({ type: block.do, value: strokes }); }}>${tx(block.confirm)}</button>
      <button class="btn quiet" disabled=${!strokes.length} onClick=${() => { play("tap"); setStrokes(strokes.slice(0, -1)); }}>${block.one ? _("Redo", "Refazer", "Repetir") : _("Undo", "Desfazer", "Deshacer")}</button>
    </div>
  </div>`;
}
