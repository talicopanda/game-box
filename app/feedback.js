// When to ask people what they think, and where the answer goes. Nothing shows up until
// config.json says where to send it.
import { emit, prefs, store } from "./lib.js";

const DAY = 24 * 3600 * 1000;
const FIRST = 2; // finished games on this phone before the first question
const REST = 7 * DAY; // and then this long before the next one
export const QUICK = 3 * 60 * 1000; // ending a game sooner than this is worth asking about

export const links = { feedback: null, support: null };
export const feedback = { about: null }; // the open feedback sheet: { game?, players?, rating?, quick? }

const safe = (url) => typeof url === "string" && url.startsWith("https://");
export const readLinks = ({ feedback: form, support } = {}) => ({ feedback: safe(form?.url) ? form : null, support: safe(support) ? support : null });

export async function loadLinks() {
  try {
    const res = await fetch(new URL("../config.json", import.meta.url), { cache: "no-cache" });
    Object.assign(links, readLinks(await res.json()));
    emit();
  } catch {
    // Offline. The links just stay hidden.
  }
}

export const shouldAsk = ({ games = 0, asked = 0 }, quick, now) => now - asked >= REST && (quick || games >= FIRST);

// Call once per finished game. True means: show the question on this end screen.
export function gameEnded(quick, now = Date.now()) {
  const past = store.get("feedback", {});
  const next = { ...past, games: (past.games ?? 0) + 1 };
  const ask = Boolean(links.feedback) && shouldAsk(next, quick, now);
  store.set("feedback", ask ? { ...next, asked: now } : next);
  return ask;
}

export const openFeedback = (about = {}) => { feedback.about = about; emit(); };
export const closeFeedback = () => { feedback.about = null; emit(); };

// Everything in the form's config except its address goes along with the message, so any
// service that takes JSON works. Names and typed answers from games are never included.
// The sheet in ui/feedback.js tells people what is sent and who delivers it: keep them in step.
export function letter({ game, players, quick, rating, message, email }) {
  const { url: _url, ...form } = links.feedback;
  const subject = `Game Box: ${game?.name.en ?? "general"}${rating ? ` (${rating})` : ""}`;
  return {
    ...form,
    subject,
    _subject: subject, // what FormSubmit calls it
    message: message.trim() || "(no message)",
    ...(email.trim() ? { email: email.trim() } : {}),
    ...(rating ? { rating } : {}),
    ...(game ? { game: game.id, players, ended_early: Boolean(quick) } : {}),
    language: prefs.lang,
  };
}

export async function sendFeedback(answer) {
  const res = await fetch(links.feedback.url, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(letter(answer)),
    signal: AbortSignal.timeout?.(15000),
  });
  // FormSubmit says 200 even when it refuses a message.
  const reply = await res.json().catch(() => ({}));
  if (!res.ok || String(reply.success) === "false") throw new Error(`feedback ${res.status}`);
}
