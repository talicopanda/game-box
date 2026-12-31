// Device-level helpers: storage, language, sound, haptics, wake lock.

export const store = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(`gamebox.${key}`);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      if (value == null) localStorage.removeItem(`gamebox.${key}`);
      else localStorage.setItem(`gamebox.${key}`, JSON.stringify(value));
    } catch {
      // Private browsing or full storage: the game still works, it just won't be remembered.
    }
  },
};

const listeners = new Set();
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export const emit = () => listeners.forEach((fn) => fn());

export const LANGS = [
  { id: "en", name: "English", tag: "en-US" },
  { id: "pt", name: "Português", tag: "pt-BR" },
  { id: "es", name: "Español", tag: "es-419" },
];
// The first language on the phone's own list that we speak.
export function detectLang(nav = globalThis.navigator) {
  const wanted = (nav?.languages?.length ? nav.languages : [nav?.language ?? ""]).map((tag) => tag.toLowerCase().split("-")[0]);
  return wanted.find((id) => LANGS.some((lang) => lang.id === id)) ?? "en";
}

export const prefs = { lang: "en", sound: true, ...store.get("prefs", { lang: detectLang() }) };
export function setPref(key, value) {
  prefs[key] = value;
  store.set("prefs", prefs);
  if (key === "lang" && globalThis.document) document.documentElement.lang = LANGS.find((lang) => lang.id === value)?.tag ?? "en-US";
  emit();
}

// Resolves { en, pt, es } (or a plain string) for this device. Always returns a string.
export function tx(text) {
  const found = text && typeof text === "object" ? text[prefs.lang] ?? text.en : text;
  return typeof found === "string" || typeof found === "number" ? String(found) : "";
}
export const _ = (en, pt, es) => ({ en, pt, es })[prefs.lang] ?? en;

export function randomId(length = 16) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return [...bytes].map((byte) => (byte % 36).toString(36)).join("");
}

export const AVATARS = ["🦊", "🐸", "🐙", "🦁", "🐼", "🦉", "🐯", "🦄", "🐨", "🐵", "🦩", "🐝", "🐢", "🦖", "🐧", "🦔", "🐳", "🐰", "🦜", "🐺", "🐮", "🦥", "🐷", "🦞"];
export const COLORS = ["#ff7461", "#4fc3ff", "#ffd84a", "#4fd68a", "#c08bff", "#ff8fd0", "#ffa43a", "#2fd0c4", "#b6e64a", "#7f9dff", "#f4ead6", "#e07cff", "#d9b98a", "#9fe0b8", "#8fc0d9", "#ffb09a"];

// Invisible characters go, except the joiner that holds emoji like 👩‍🚀 together.
export const cleanName = (name) => (typeof name === "string" ? name.replace(/\u200D(?!\p{Extended_Pictographic})|(?!\u200D)\p{Cf}/gu, "").replace(/\s+/g, " ").trim().slice(0, 16) : "");

// Picks an avatar and colour nobody else at the table is using.
export function freshLook(people) {
  const free = (list, used) => list.filter((item) => !used.includes(item));
  const emojis = free(AVATARS, people.map((p) => p.emoji));
  const colors = free(COLORS.map((_c, i) => i), people.map((p) => p.color));
  return { emoji: emojis[Math.floor(Math.random() * emojis.length)] ?? AVATARS[0], color: colors[0] ?? people.length % COLORS.length };
}

// Names that look the same count as the same, whatever hides between the letters.
const looks = (name) => name.normalize("NFKC").replace(/[\p{Cf}\p{Default_Ignorable_Code_Point}]/gu, "").toLowerCase();
export function uniqueName(name, people) {
  const taken = new Set(people.map((p) => looks(p.name)));
  if (!taken.has(looks(name))) return name;
  for (let i = 2; ; i++) if (!taken.has(looks(`${name} ${i}`))) return `${name} ${i}`;
}

let audio;
export function unlockAudio() {
  const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!prefs.sound || !Ctx) return;
  audio ??= new Ctx();
  if (audio.state === "suspended") audio.resume();
}

function note(freq, at, length, { type = "triangle", gain = 0.12, to } = {}) {
  const start = audio.currentTime + at;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + length);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(amp).connect(audio.destination);
  osc.start(start);
  osc.stop(start + length);
}

const SOUNDS = {
  flip: () => note(320, 0, 0.09, { to: 620, gain: 0.07 }),
  tap: () => note(480, 0, 0.05, { gain: 0.05 }),
  tick: () => note(900, 0, 0.05, { type: "square", gain: 0.04 }),
  buzz: () => [0, 0.16, 0.32].forEach((at) => note(170, at, 0.14, { type: "sawtooth", gain: 0.12 })),
  confetti: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.09, 0.28)),
  win: () => [659, 988].forEach((f, i) => note(f, i * 0.08, 0.2, { gain: 0.08 })),
  boom: () => { note(150, 0, 0.7, { type: "sawtooth", to: 45, gain: 0.14 }); note(311, 0.05, 0.4, { to: 233, gain: 0.08 }); },
};
export function play(sound) {
  if (prefs.sound && audio?.state === "running") SOUNDS[sound]?.();
}
// A quick double tap must not land on whatever replaced the button. The same action again is fine.
let last = { what: "", at: 0 };
export function deliberate(action, now = Date.now()) {
  const what = JSON.stringify(action);
  const ok = what === last.what || now - last.at > 300;
  if (ok) last = { what, at: now };
  return ok;
}
export const buzz = (pattern = 12) => navigator.vibrate?.(pattern);

let lock;
let wanted = false;
export async function keepAwake(on) {
  wanted = on;
  if (!on) {
    lock?.release().catch(() => {});
    lock = null;
    return;
  }
  try {
    if (!lock || lock.released) lock = await navigator.wakeLock?.request("screen");
  } catch {
    // Low battery or an insecure origin. Not worth telling anyone.
  }
}
globalThis.document?.addEventListener("visibilitychange", () => {
  if (wanted && document.visibilityState === "visible") keepAwake(true);
});
