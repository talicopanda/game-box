// Tells a connection that this phone may have been away: locked, in another app, brought back
// from the browser's memory, or on a new network. `slept` is roughly how long, in milliseconds.
const BEAT = 1000;

export function onWake(fn) {
  let last = Date.now();
  let away = 0;
  // Timers stop while a phone sleeps, so a missed beat means it did.
  const timer = setInterval(() => {
    const slept = Date.now() - last;
    last = Date.now();
    if (slept > 8 * BEAT && document.visibilityState === "visible") fn(slept);
  }, BEAT);
  timer.unref?.();
  const back = () => {
    if (document.visibilityState !== "visible") { away = Date.now(); return; }
    const slept = Math.max(away ? Date.now() - away : 0, Date.now() - last);
    away = 0;
    last = Date.now();
    fn(slept);
  };
  const shown = (event) => { if (event.persisted) fn(Infinity); };
  const online = () => fn(Infinity);
  document.addEventListener("visibilitychange", back);
  globalThis.addEventListener?.("pageshow", shown);
  globalThis.addEventListener?.("online", online);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", back);
    globalThis.removeEventListener?.("pageshow", shown);
    globalThis.removeEventListener?.("online", online);
  };
}
