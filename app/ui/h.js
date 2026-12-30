import { html } from "../../vendor/preact-htm.js";
export { html, render, useEffect, useLayoutEffect, useMemo, useRef, useState } from "../../vendor/preact-htm.js";
import { useEffect, useLayoutEffect, useState } from "../../vendor/preact-htm.js";
import { subscribe } from "../lib.js";

export const cx = (...names) => names.filter(Boolean).join(" ");

export function useApp() {
  const [, bump] = useState(0);
  useEffect(() => subscribe(() => bump((n) => n + 1)), []);
}

// Keeps the page still while a finger is on this element. iPhones ignore `touch-action: none`
// on an <svg>, so drawing a vertical line used to scroll the page away.
export function useStill(ref, on) {
  useEffect(() => {
    const el = on && ref.current;
    if (!el) return;
    const stop = (event) => { if (event.cancelable) event.preventDefault(); };
    const kinds = ["touchstart", "touchmove"];
    kinds.forEach((kind) => el.addEventListener(kind, stop, { passive: false }));
    return () => kinds.forEach((kind) => el.removeEventListener(kind, stop));
  }, [on]);
}

export const go = (path) => { location.hash = `#/${path}`; };
// `work` runs together with the change of screen, so the old one stays up until then.
let work = null;
export const takeWork = () => { const now = work; work = null; now?.(); };
export const swap = (path, first = null) => { work = first; history.replaceState(null, "", `#/${path}`); dispatchEvent(new HashChangeEvent("hashchange")); };

// Matches the browser's own bars and overscroll to whatever colour is on screen.
export function usePaint(key) {
  useLayoutEffect(() => {
    const main = document.querySelector("main");
    const color = main ? getComputedStyle(main).backgroundColor : "";
    const solid = color && color !== "rgba(0, 0, 0, 0)" ? color : "#1a1124";
    document.documentElement.style.background = solid;
    document.querySelector("meta[name=theme-color]").content = solid;
  }, [key]);
}

const ICONS = {
  back: "M15 5l-7 7 7 7",
  close: "M6 6l12 12M18 6L6 18",
  sound: "M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11",
  mute: "M4 9.5v5h3.5L12 18V6L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5",
  menu: "M4 7h16M4 12h16M4 17h16",
  next: "M9 5l7 7-7 7",
};
export const Icon = ({ name }) => html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d=${ICONS[name]} /></svg>`;
