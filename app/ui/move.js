// Moving from one screen to the next. A card on the shelf grows into its game's page and
// shrinks back into its place; everything else slides in. Uses View Transitions where the
// browser has them, and a plain entrance where it doesn't.
const root = document.documentElement;
const EASE = "cubic-bezier(0.2, 0.85, 0.25, 1)";
const TIME = 380;
const HOLD = 70; // everything waits this long, while an iPhone gets round to scrolling. Same as --hold in styles.css.
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let grow = null; // the card growing or shrinking. Left alone, it would also shape the next transition.
let inside = false; // a transition is drawing the new screen right now, and will scroll it later
export const isTravelling = () => inside;
let current = null;
let swiped = false; // the phone already animated its own back swipe
addEventListener("popstate", (event) => { swiped = Boolean(event.hasUAVisualTransition); });

const card = (kind) => document.querySelector(`.box[href="#/${kind}"]`);
const picture = (kind) => (kind === "home" ? null : document.querySelector(kind === "play" ? ".topbar-game .art" : ".cover .art"));

// The part of the screen a card takes up once the page is scrolled to `y`, or null if it's
// out of sight. iPhones scroll a moment after they are told to, so where it is now can't be trusted.
function frame(el, y) {
  const box = el?.getBoundingClientRect();
  if (!box) return null;
  const [top, bottom] = [box.top + scrollY - y, box.bottom + scrollY - y];
  if (bottom < 40 || top > innerHeight - 40) return null;
  return `inset(${Math.max(0, top)}px ${Math.max(0, innerWidth - box.right)}px ${Math.max(0, innerHeight - bottom)}px ${Math.max(0, box.left)}px round 22px)`;
}

// `from` and `to` are "home", "g/<id>", "play", "room" or "join". `draw` changes the screen,
// and `y` is how far down the new one starts.
export function travel(from, to, draw, y = 0) {
  if (from === to || swiped || calm() || !document.startViewTransition) { swiped = false; return draw(); }
  const opening = from === "home" && to.startsWith("g/");
  const closing = to === "home" && from.startsWith("g/");
  const named = [];
  grow?.cancel();
  delete root.dataset.go; // until it is set, the old picture is the only one there is
  const name = (el) => { if (el) { el.style.viewTransitionName = "art"; named.push(el); } };
  const before = opening ? card(to) : null;
  let shape = opening ? frame(before, scrollY) : null;
  if (opening ? shape : to === "play" || closing) name(opening ? before.querySelector(".art") : picture(from));
  const moving = current = document.startViewTransition(async () => {
    named.forEach((el) => { el.style.viewTransitionName = ""; });
    inside = true;
    draw();
    await new Promise((done) => setTimeout(done)); // let the screen draw itself
    inside = false;
    if (closing) shape = frame(card(from), Math.min(y, Math.max(0, root.scrollHeight - innerHeight)));
    if (shape || to === "play") name(closing ? shape && card(from).querySelector(".art") : picture(to));
    root.dataset.go = opening && shape ? "open" : closing && shape ? "close" : to === "home" ? "back" : "on";
  });
  // Any sooner, and the old screen would be seen jumping before it's covered.
  const settle = () => scrollTo(0, y);
  moving.ready.then(() => {
    requestAnimationFrame(settle);
    if (!shape) return;
    const whole = "inset(0px 0px 0px 0px round 0px)";
    const options = { duration: TIME, delay: HOLD, easing: EASE, fill: "both" };
    if (opening) grow = root.animate([{ clipPath: shape, opacity: 0 }, { opacity: 1, offset: 0.25 }, { clipPath: whole, opacity: 1 }], { ...options, pseudoElement: "::view-transition-new(root)" });
    else grow = root.animate([{ clipPath: whole, opacity: 1 }, { opacity: 1, offset: 0.7 }, { clipPath: shape, opacity: 0 }], { ...options, pseudoElement: "::view-transition-old(root)" });
  }, settle);
  moving.finished.then(() => { named.forEach((el) => { el.style.viewTransitionName = ""; }); if (current === moving) grow?.cancel(); }, () => {});
}

// For screens that change by themselves, like when a host starts a game.
export function arrive() {
  if (calm()) return;
  document.querySelector("main")?.animate([{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: EASE });
}

// Where a highlight should hop, from one position to another, turning around at the ends
// so that even a card next door takes a few hops.
export function hops(from, to, count, least = 8) {
  if (count < 2) return [to];
  const lap = 2 * (count - 1);
  const at = (n) => { const m = ((n % lap) + lap) % lap; return m < count ? m : lap - m; };
  let best = null;
  for (const way of [1, -1]) for (let n = least; n <= least + lap; n++) {
    if (at(from + way * n) !== to) continue;
    if (!best || n < best.n) best = { way, n };
    break;
  }
  return Array.from({ length: best.n + 1 }, (_v, i) => at(from + best.way * i));
}
