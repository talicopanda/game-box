// When to ask people what they think, and where the answer goes: the owner's email or Instagram,
// opened on the person's own phone. Nothing shows up until config.json has one of them.
import { emit, store } from "./lib.js";

const DAY = 24 * 3600 * 1000;
const FIRST = 2; // finished games on this phone before the first question
const REST = 7 * DAY; // and then this long before the next one
export const QUICK = 3 * 60 * 1000; // ending a game sooner than this is worth asking about

export const links = { feedback: null, support: null };
export const feedback = { about: null }; // the open feedback sheet: { game?, players?, rating?, quick? }

const safe = (url) => typeof url === "string" && url.startsWith("https://");
const match = (text, shape) => (typeof text === "string" && shape.test(text) ? text : null);
export function readLinks({ feedback: to, support } = {}) {
  const email = match(to?.email, /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/);
  const instagram = match(to?.instagram, /^[\w.]{1,30}$/);
  return { feedback: email || instagram ? { email, instagram } : null, support: safe(support) ? support : null };
}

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

// What people send, all of it in plain sight before they do. `about` is a list of short facts
// about the game. Names and typed answers from games never belong in it.
export function letter({ title, about = [], message = "" }) {
  const facts = about.filter(Boolean).join(" · ");
  return { subject: title ? `Game Box: ${title}` : "Game Box", body: [message.trim(), facts].filter(Boolean).join("\n\n") };
}
// Mail apps want %20 for a space and %0D%0A for a new line.
export const mailTo = (email, { subject, body }) => `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, "\r\n"))}`;
export const profile = (instagram) => `https://www.instagram.com/${instagram}/`;
