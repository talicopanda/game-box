// A real deck: the table everyone sees, and the hand only you see.
import { buzz, COLORS, play, tx, _ } from "../lib.js";
import { cx, html, useState } from "./h.js";

const SUITS = { S: "♠", H: "♥", D: "♦", C: "♣" };
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const NAMES = { S: ["spades", "espadas", "picas"], H: ["hearts", "copas", "corazones"], D: ["diamonds", "ouros", "diamantes"], C: ["clubs", "paus", "tréboles"] };

// "10H#2" is the ten of hearts from the second deck.
export function readCard(id) {
  const [face] = id.split("#");
  if (face.startsWith("X")) return { joker: true, rank: "★", suit: "", order: 99, name: _("Joker", "Curinga", "Comodín") };
  const suit = face.slice(-1);
  const rank = face.slice(0, -1);
  return { rank, suit, order: RANKS.indexOf(rank), red: suit === "H" || suit === "D", name: `${rank} ${_("of", "de", "de")} ${_(...NAMES[suit])}` };
}

export function PlayingCard({ id, onClick, pressed, disabled, tilt = 0, owner }) {
  const card = id && readCard(id);
  const body = card ? html`<b>${card.rank}</b><i>${card.joker ? "🃏" : SUITS[card.suit]}︎</i>` : html`<span class="card-back"></span>`;
  const props = { class: cx("playing", card?.red && "red", card?.joker && "joker", !card && "down"), style: `--tilt:${tilt}deg;${owner != null ? `--c:${COLORS[owner]}` : ""}`, "aria-label": card ? card.name : _("Face-down card", "Carta virada para baixo", "Carta boca abajo") };
  return onClick ? html`<button type="button" ...${props} aria-pressed=${pressed} disabled=${disabled} onClick=${onClick}>${body}</button>` : html`<span ...${props} role="img">${body}</span>`;
}

const LABELS = {
  flip: () => _("Flip one", "Virar uma", "Voltear una"), reveal: () => _("Flip them all", "Virar todas", "Voltear todas"),
  take: () => _("Take all", "Levar", "Llevar todo"), clear: () => _("Clear", "Limpar", "Limpiar"), pickup: () => _("Take from discards", "Pegar do descarte", "Tomar del descarte"), recycle: () => _("Reshuffle discards", "Reembaralhar descarte", "Barajar el descarte"),
};

export function Table({ block, ctx }) {
  const [more, setMore] = useState(false);
  const act = (value) => { play(value === "draw" ? "flip" : "tap"); buzz(); ctx.act({ type: block.do, value }); };
  const has = (value) => block.values.includes(value);
  const move = (value) => html`<button key=${value} onClick=${() => act(value)}>${LABELS[value]()}</button>`;
  const extra = ["flip", "reveal", "recycle"].filter((value) => has(value) && (value !== "flip" || has("draw")));
  return html`<div class="felt">
    <ul class="around">${block.seats.map((item) => html`<li key=${item.seat} class=${item.seat === ctx.seat ? "me" : ""} style=${`--c:${COLORS[ctx.players[item.seat].color]}`}>
      <span aria-hidden="true">${ctx.players[item.seat].emoji}</span><b>${ctx.players[item.seat].name}</b><small>${[item.cards != null && `🂠 ${item.cards}`, item.won > 0 && `✓ ${item.won}`, item.score !== 0 && `${item.score} pts`].filter(Boolean).join(" · ")}</small></li>`)}</ul>
    <div class="played">${block.cards.length ? block.cards.map((card, i) => {
      const back = `back:${card.key}`;
      return html`<${PlayingCard} key=${card.key} id=${card.id} tilt=${((i * 37) % 9) - 4} owner=${card.seat != null ? ctx.players[card.seat].color : null} onClick=${has(back) ? () => act(back) : undefined} />`;
    }) : html`<p>${_("Table's empty", "Mesa vazia", "Mesa vacía")}</p>`}</div>
    <div class="piles">
      <button disabled=${!has("draw") && !has("flip")} onClick=${() => act(has("draw") ? "draw" : "flip")}><${PlayingCard} /><small>${has("draw") ? _("Draw", "Comprar", "Robar") : _("Flip", "Virar", "Voltear")} · ${block.pile}</small></button>
      <button disabled=${!has("pickup")} onClick=${() => act("pickup")}>${block.discard ? html`<${PlayingCard} id=${block.discard} />` : html`<span class="playing empty"></span>`}<small>${_("Discards", "Descarte", "Descarte")} · ${block.discards}</small></button>
      <div class="table-moves">${["take", "clear"].filter(has).map(move)}
        ${(extra.length > 0 || has("plus1")) && html`<button aria-expanded=${more} onClick=${() => { play("tap"); setMore(!more); }}>${more ? _("Less", "Menos", "Menos") : _("More…", "Mais…", "Más…")}</button>`}</div>
    </div>
    ${more && extra.length > 0 && html`<div class="table-moves">${extra.map(move)}</div>`}
    ${more && has("plus1") && html`<div class="points"><span>${_("My points", "Meus pontos", "Mis puntos")}</span>${[["minus5", "−5"], ["minus1", "−1"], ["plus1", "+1"], ["plus5", "+5"]].map(([value, text]) => html`<button key=${value} onClick=${() => act(value)}>${text}</button>`)}</div>`}
  </div>`;
}

export function Hand({ block, ctx }) {
  const [chosen, setChosen] = useState([]);
  const [giving, setGiving] = useState(false);
  const [bySuit, setBySuit] = useState(true);
  const mine = chosen.filter((id) => block.cards.includes(id));
  const suitOrder = "SHCD";
  const cards = [...block.cards].sort((a, b) => {
    const [x, y] = [readCard(a), readCard(b)];
    const suits = suitOrder.indexOf(x.suit) - suitOrder.indexOf(y.suit);
    return bySuit ? suits || x.order - y.order : x.order - y.order || suits;
  });
  const toggle = (id) => { play("tap"); setChosen(mine.includes(id) ? mine.filter((other) => other !== id) : [...mine, id]); };
  const send = (move, to) => { play("flip"); buzz(14); ctx.act({ type: block.do, value: { move, cards: mine, to } }); setChosen([]); setGiving(false); };
  return html`<section class="hand">
    <header><b>${_("Your hand", "Sua mão", "Tu mano")} · ${cards.length}</b><button onClick=${() => { play("tap"); setBySuit(!bySuit); }}>${bySuit ? _("Sort by number", "Ordenar por número", "Ordenar por número") : _("Sort by suit", "Ordenar por naipe", "Ordenar por palo")}</button></header>
    <div class=${cx("fan", cards.length > 8 && "many")}>${cards.map((id) => html`<${PlayingCard} key=${id} id=${id} pressed=${mine.includes(id)} onClick=${() => toggle(id)} />`)}</div>
    ${!cards.length && html`<p class="hint">${_("No cards. Tap the pile to draw.", "Sem cartas. Toque no monte para comprar.", "Sin cartas. Toca la pila para robar.")}</p>`}
    <div class="foot">
      ${giving
        ? html`<div class="give">${block.give.map((seat) => html`<button key=${seat} style=${`--c:${COLORS[ctx.players[seat].color]}`} onClick=${() => send("give", seat)}>${ctx.players[seat].emoji} ${ctx.players[seat].name}</button>`)}<button onClick=${() => setGiving(false)}>${_("Cancel", "Cancelar", "Cancelar")}</button></div>`
        : html`<div class="hand-moves">
            <button class="btn primary" disabled=${!mine.length} onClick=${() => send("play")}>${_("Play", "Jogar", "Jugar")}</button>
            <button class="btn plain" disabled=${!mine.length} onClick=${() => send("hide")}>${_("Face down", "Fechada", "Tapada")}</button>
            <button class="btn plain" disabled=${!mine.length} onClick=${() => send("discard")}>${_("Discard", "Descartar", "Descartar")}</button>
            <button class="btn plain" disabled=${!mine.length} onClick=${() => setGiving(true)}>${_("Give", "Dar", "Dar")}</button>
          </div>`}
    </div>
  </section>`;
}

export const Rules = ({ block }) => html`<details class="rules" open=${block.open}><summary>${tx(block.title)}</summary><ul>${block.items.map((item) => html`<li>${tx(item)}</li>`)}</ul></details>`;
