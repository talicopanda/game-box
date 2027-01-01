import { L, addScore, go, leaders, missing, names, range, sample, scoreBlock, seatOptions, shuffle, tally } from "../kit.js";

const NOBODY = -1;

export const ROLES = {
  wolf: { name: L("Werewolf", "Lobisomem", "Hombre lobo"), about: L("Pick a victim every night. By day, pretend you know nothing.", "Escolha uma vítima toda noite. De dia, finja que não sabe de nada.", "Elige una víctima cada noche. De día, finge que no sabes nada.") },
  seer: { name: L("Seer", "Vidente", "Vidente"), about: L("Each night, pick one person and find out if they're a werewolf.", "Toda noite, escolha uma pessoa e descubra se é lobisomem.", "Cada noche, elige a una persona y descubre si es hombre lobo.") },
  doctor: { name: L("Doctor", "Médico", "Médico"), about: L("Each night, protect one person. Never the same one twice in a row.", "Toda noite, proteja uma pessoa. Nunca a mesma duas vezes seguidas.", "Cada noche, protege a una persona. Nunca a la misma dos veces seguidas.") },
  hunter: { name: L("Hunter", "Caçador", "Cazador"), about: L("If you die, you take someone with you.", "Se você morrer, leva alguém com você.", "Si mueres, te llevas a alguien contigo.") },
  jester: { name: L("Jester", "Bobo da corte", "Bufón"), about: L("You win alone if the village votes you out.", "Se a vila eliminar você na votação, a vitória é só sua.", "Si la aldea te elimina por votación, la victoria es solo tuya.") },
  villager: { name: L("Villager", "Aldeão", "Aldeano"), about: L("No powers. Find out who is lying.", "Sem poderes. Descubra quem está mentindo.", "Sin poderes. Descubre quién miente.") },
};

export const wolfCount = (n) => (n <= 6 ? 1 : n <= 11 ? 2 : 3);
const alive = (s) => range(s.players.length).filter((seat) => s.alive[seat]);
const wolves = (s) => range(s.players.length).filter((seat) => s.roles[seat] === "wolf");

function deal(s, rng) {
  const n = s.players.length;
  const roles = [...Array(s.wolfCount).fill("wolf"), ...s.extras].slice(0, n);
  s.roles = shuffle([...roles, ...Array(n - roles.length).fill("villager")], rng);
  s.alive = Array(n).fill(true);
  s.seen = {};
  s.night = 0;
  s.saved = null;
  s.winner = null;
  s.gains = {};
  s.round = (s.round ?? 0) + 1;
  go(s, "deal");
}

function nightfall(s) {
  s.night += 1;
  s.picks = {};
  s.asleep = {};
  go(s, "night");
}

function resolveNight(s, rng) {
  const by = (role) => alive(s).filter((seat) => s.roles[seat] === role).map((seat) => s.picks[seat]);
  const victim = sample(leaders(tally(by("wolf"))), rng);
  s.saved = by("doctor")[0] ?? null;
  s.rescued = victim === s.saved;
  s.killed = s.rescued ? null : victim;
  const gossip = leaders(tally([...by("villager"), ...by("hunter"), ...by("jester")]));
  s.gossip = gossip.length === 1 ? gossip[0] : null;
  if (s.killed != null) s.alive[s.killed] = false;
  go(s, "dawn");
}

function finishIfWon(s) {
  const packs = wolves(s).filter((seat) => s.alive[seat]).length;
  const rest = alive(s).length - packs;
  if (packs === 0) return end(s, "village");
  if (packs >= rest) return end(s, "wolves");
  return false;
}

function end(s, winner) {
  s.winner = winner;
  range(s.players.length).forEach((seat) => {
    const role = s.roles[seat];
    if (winner === "jester" && role === "jester") addScore(s, seat, 3);
    if (winner === "wolves" && role === "wolf") addScore(s, seat, 2);
    if (winner === "village" && role !== "wolf" && role !== "jester") addScore(s, seat, 1);
  });
  go(s, "end");
  return true;
}

// After any death: hunters shoot first, then we check for a winner, then time moves on.
function afterDeath(s, dead, next) {
  if (dead != null && s.roles[dead] === "hunter" && s.shooter == null) {
    s.shooter = dead;
    s.then = next;
    return go(s, "hunter");
  }
  s.shooter = null;
  if (finishIfWon(s)) return;
  if (next === "day") go(s, "day");
  else nightfall(s);
}

function condemn(s, seat) {
  s.condemned = seat === NOBODY ? null : seat;
  if (s.condemned != null) s.alive[s.condemned] = false;
  go(s, "verdict");
}

function roleCard(s, seat) {
  const role = s.roles[seat];
  const pack = wolves(s).filter((other) => other !== seat);
  return {
    t: "secret", tone: role === "wolf" ? "bad" : undefined, icon: role,
    label: L("You are the", "Você é", "Eres"), text: ROLES[role].name,
    sub: role === "wolf" && pack.length ? L("Your pack: {who}.", "Sua alcateia: {who}.", "Tu manada: {who}.", { who: names(s, pack) }) : ROLES[role].about,
  };
}

function nightTask(s, seat) {
  const others = alive(s).filter((other) => other !== seat);
  switch (s.roles[seat]) {
    case "wolf": {
      const prey = alive(s).filter((other) => s.roles[other] !== "wolf");
      const picked = (target) => wolves(s).filter((wolf) => wolf !== seat && s.picks[wolf] === target);
      return {
        title: L("Who does the pack eat?", "Quem a alcateia vai devorar?", "¿A quién devora la manada?"),
        options: prey.map((target) => ({ value: target, seat: target, sub: picked(target).length ? L("Picked by {who}", "Escolha de {who}", "Elección de {who}", { who: names(s, picked(target)) }) : undefined })),
      };
    }
    case "seer":
      return { title: L("Who do you want to investigate?", "Quem você quer investigar?", "¿A quién quieres investigar?"), options: seatOptions(s, others) };
    case "doctor":
      return { title: L("Who do you protect tonight?", "Quem você protege essa noite?", "¿A quién proteges esta noche?"), options: seatOptions(s, alive(s).filter((other) => other !== s.saved)) };
    default:
      return { title: L("Who do you suspect?", "De quem você suspeita?", "¿De quién sospechas?"), options: seatOptions(s, others) };
  }
}

function nightNote(s, seat) {
  const target = s.picks[seat];
  const who = s.players[target].name;
  switch (s.roles[seat]) {
    case "wolf":
      return { label: L("The hunt", "A caçada", "La cacería"), text: L("You went for {who}", "Você foi atrás de {who}", "Fuiste tras {who}", { who }) };
    case "seer":
      return s.roles[target] === "wolf"
        ? { label: L("Your vision", "Sua visão", "Tu visión"), text: L("{who} is a werewolf", "{who} é lobisomem", "{who} es hombre lobo", { who }), tone: "bad" }
        : { label: L("Your vision", "Sua visão", "Tu visión"), text: L("{who} is not a werewolf", "{who} não é lobisomem", "{who} no es hombre lobo", { who }) };
    case "doctor":
      return { label: L("On watch", "De plantão", "De guardia"), text: L("{who} is safe tonight", "{who} está a salvo essa noite", "{who} está a salvo esta noche", { who }) };
    default:
      return { label: L("Noted", "Anotado", "Anotado"), text: L("You suspect {who}", "Você suspeita de {who}", "Sospechas de {who}", { who }), sub: L("The village will hear a rumor about it.", "A vila vai ouvir um boato sobre isso.", "La aldea va a oír un rumor sobre esto.") };
  }
}

const deathLine = (s, seat) =>
  s.reveal
    ? L("{who}'s role: {role}.", "O papel de {who}: {role}.", "El rol de {who}: {role}.", { who: s.players[seat].name, role: ROLES[s.roles[seat]].name })
    : L("{who}'s role stays a mystery.", "O papel de {who} continua um mistério.", "El rol de {who} sigue siendo un misterio.", { who: s.players[seat].name });

const continueButton = (label) => ({ t: "buttons", items: [{ label, do: { type: "continue" }, kind: "primary" }] });

export default {
  id: "werewolf",
  name: L("Werewolf", "Lobisomem", "Hombres lobo"),
  tagline: L("At night, secret wolves take someone out. By day, everyone argues and votes. The app narrates.", "De noite, os lobos escolhem uma vítima. De dia, todos discutem e votam. O app narra.", "De noche, los lobos eligen una víctima. De día, todos discuten y votan. La app narra."),
  min: 5,
  max: 16,
  best: [7, 16],
  minutes: 20,
  passes: true,
  vibes: ["bluff"],
  crowd: ["family", "new"],
  how: [
    L("Everyone gets a secret role. Nobody has to sit out to narrate.", "Cada um recebe um papel secreto. Ninguém precisa ficar de fora para narrar.", "Cada quien recibe un rol secreto. Nadie tiene que quedarse fuera para narrar."),
    L("At night every player makes a secret choice, so nobody can tell who has a power.", "De noite, todos fazem uma escolha secreta. Assim, ninguém sabe quem tem poderes.", "De noche, todos hacen una elección secreta. Así, nadie sabe quién tiene poderes."),
    L("By day, discuss and vote someone out. With no wolves left, the village wins. If the wolves equal everyone else, they win.", "De dia, discutam e votem. Sem lobos, a vila vence. Se houver tantos lobos quanto outras pessoas, os lobos vencem.", "De día, discutan y voten. Sin lobos, gana la aldea. Si hay tantos lobos como otras personas, ganan los lobos."),
  ],
  options: [
    {
      id: "wolves", label: L("Werewolves", "Lobisomens", "Hombres lobo"), default: wolfCount,
      values: (n) => range(Math.max(1, Math.min(4, Math.floor((n - 1) / 2)))).map((i) => ({ value: i + 1, label: L(`${i + 1}`, `${i + 1}`, `${i + 1}`) })),
    },
    { id: "seer", type: "toggle", label: ROLES.seer.name, note: ROLES.seer.about, default: true },
    { id: "doctor", type: "toggle", label: ROLES.doctor.name, note: ROLES.doctor.about, default: true },
    { id: "hunter", type: "toggle", label: ROLES.hunter.name, note: ROLES.hunter.about, default: (n) => n >= 8 },
    { id: "jester", type: "toggle", label: ROLES.jester.name, note: ROLES.jester.about, default: false },
    { id: "reveal", type: "toggle", label: L("Reveal roles at death", "Revelar o papel de quem morre", "Revelar el rol de quien muere"), default: true },
    {
      id: "minutes", label: L("Debate timer", "Tempo de debate", "Tiempo de debate"), default: 0,
      values: [0, 2, 3, 5].map((m) => ({ value: m, label: m ? L(`${m} min`, `${m} min`, `${m} min`) : L("Off", "Livre", "Libre") })),
    },
  ],

  setup({ players, options, rng }) {
    const s = {
      players, scores: players.map(() => 0), wolfCount: options.wolves, reveal: options.reveal, minutes: options.minutes,
      extras: ["seer", "doctor", "hunter", "jester"].filter((role) => options[role]),
    };
    deal(s, rng);
    return s;
  },

  pending(s) {
    if (s.phase === "deal") return missing(s.seen, range(s.players.length));
    if (s.phase === "night") return missing(s.asleep, alive(s));
    if (s.phase === "vote") return missing(s.votes, alive(s));
    return [];
  },

  secret: (s, seat) => (["deal", "end"].includes(s.phase) ? null : [roleCard(s, seat)]),

  aside(s, seat) {
    if (s.phase !== "night") return null;
    return [
      { t: "eyebrow", text: L("Night {n}", "Noite {n}", "Noche {n}", { n: s.night }) },
      { t: "title", text: seat != null && !s.alive[seat] ? L("You're out, but you can keep watching.", "Você saiu, mas pode continuar assistindo.", "Quedaste fuera, pero puedes seguir mirando.") : L("The village is asleep.", "A vila está dormindo.", "La aldea duerme.") },
    ];
  },

  view(s, seat) {
    switch (s.phase) {
      case "deal":
        return { blocks: [roleCard(s, seat), { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary", peek: true }] }] };
      case "night": {
        const eyebrow = { t: "eyebrow", text: L("Night {n}", "Noite {n}", "Noche {n}", { n: s.night }) };
        if (s.picks[seat] != null) {
          return { sub: "note", tone: "night", blocks: [eyebrow, { t: "card", big: true, ...nightNote(s, seat) }, { t: "buttons", items: [{ label: L("Back to sleep", "Voltar a dormir", "Volver a dormir"), do: { type: "sleep" }, kind: "primary" }] }] };
        }
        const task = nightTask(s, seat);
        return { tone: "night", blocks: [eyebrow, { t: "title", text: task.title }, { t: "pick", do: "pick", options: task.options, confirm: L("Confirm", "Confirmar", "Confirmar") }] };
      }
      case "dawn":
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: L("Morning {n}", "Manhã {n}", "Mañana {n}", { n: s.night }) },
            { t: "title", big: true, text: s.killed == null ? L("Everyone woke up", "Todo mundo acordou", "Todos despertaron") : L("{who} didn't wake up", "{who} não acordou", "{who} no despertó", { who: s.players[s.killed].name }) },
            { t: "text", text: s.killed == null ? L("Last night's attack failed.", "O ataque não deu certo.", "El ataque no funcionó.") : deathLine(s, s.killed) },
            ...(s.gossip != null ? [{ t: "note", text: L("Village rumor: people are suspicious of **{who}**.", "Boato na vila: há quem suspeite de **{who}**.", "Rumor en la aldea: hay quien sospecha de **{who}**.", { who: s.players[s.gossip].name }) }] : []),
            continueButton(L("Start the day", "Começar o dia", "Empezar el día")),
          ],
        };
      case "hunter":
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: L("The Hunter falls", "O Caçador caiu", "Cae el cazador") },
            { t: "title", big: true, text: L("{who}, take your last shot", "{who}, dê o seu último tiro", "{who}, tu último disparo", { who: s.players[s.shooter].name }) },
            { t: "pick", do: "shoot", by: s.shooter, options: seatOptions(s, alive(s)), confirm: L("Fire", "Atirar", "Disparar") },
          ],
        };
      case "day":
        return {
          blocks: [
            { t: "eyebrow", text: L("Day {n}", "Dia {n}", "Día {n}", { n: s.night }) },
            { t: "title", text: L("Somebody here is lying.", "Alguém aqui está mentindo.", "Alguien aquí está mintiendo.") },
            ...(s.minutes ? [{ t: "timer", endsAt: s.endsAt, total: s.minutes * 60 }] : []),
            { t: "people", items: range(s.players.length).map((i) => ({ seat: i, out: !s.alive[i], note: !s.alive[i] && s.reveal ? ROLES[s.roles[i]].name : undefined })) },
            {
              t: "buttons",
              items: [
                { label: L("3, 2, 1… point!", "3, 2, 1… apontem!", "3, 2, 1… ¡señalen!"), do: { type: "point" }, kind: "primary" },
                { label: L("Secret ballot", "Voto secreto", "Voto secreto"), do: { type: "ballot" }, kind: "quiet" },
              ],
            },
          ],
        };
      case "vote":
      case "point":
        return {
          blocks: [
            { t: "eyebrow", text: s.phase === "vote" ? L("Secret ballot", "Voto secreto", "Voto secreto") : L("On three, everyone points", "No três, todos apontam", "A la cuenta de tres, todos señalan") },
            { t: "title", text: s.phase === "vote" ? L("Who leaves the village?", "Quem sai da vila?", "¿Quién se va de la aldea?") : L("Who got pointed at the most?", "Para quem mais pessoas apontaram?", "¿A quién señalaron más?") },
            {
              t: "pick", do: s.phase === "vote" ? "vote" : "condemn", confirm: L("Lock it in", "Confirmar", "Confirmar"),
              options: [...seatOptions(s, alive(s).filter((other) => s.phase !== "vote" || other !== seat)), { value: NOBODY, label: L("Nobody today", "Ninguém hoje", "Nadie hoy") }],
            },
          ],
        };
      case "verdict":
        return {
          tone: "color",
          blocks: [
            { t: "eyebrow", text: L("The village has spoken", "A vila decidiu", "La aldea decidió") },
            { t: "title", big: true, text: s.condemned == null ? L("Nobody leaves today", "Ninguém sai hoje", "Hoy no se va nadie") : L("Goodbye, {who}", "Adeus, {who}", "Adiós, {who}", { who: s.players[s.condemned].name }) },
            { t: "text", text: s.condemned == null ? L("Good news for the wolves.", "Boa notícia para os lobos.", "Buena noticia para los lobos.") : deathLine(s, s.condemned) },
            ...(s.votes ? [{ t: "bars", items: ballots(s) }] : []),
            continueButton(L("Continue", "Continuar", "Continuar")),
          ],
        };
      case "end":
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: s.winner === "wolves" ? "boom" : "confetti" },
            { t: "title", big: true, text: { village: L("The village wins!", "A vila venceu!", "¡Ganó la aldea!"), wolves: L("The wolves win!", "Os lobos venceram!", "¡Ganaron los lobos!"), jester: L("The jester wins!", "O bobo da corte venceu!", "¡Ganó el bufón!") }[s.winner] },
            { t: "people", items: range(s.players.length).map((i) => ({ seat: i, out: !s.alive[i], note: ROLES[s.roles[i]].name, mark: s.roles[i] === "wolf" })) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("Play again", "Jogar de novo", "Jugar otra vez"), do: { type: "again" }, kind: "primary" }] },
          ],
        };
    }
  },

  act(s, action, { seat, rng, now }) {
    const { type, value } = action;
    switch (type) {
      case "seen":
        s.seen[seat] = true;
        if (!missing(s.seen, range(s.players.length)).length) nightfall(s);
        return;
      case "pick":
        s.picks[seat] = value;
        return;
      case "sleep":
        s.asleep[seat] = true;
        if (!missing(s.asleep, alive(s)).length) resolveNight(s, rng);
        return;
      case "continue":
        if (s.phase === "dawn") {
          s.endsAt = now + s.minutes * 60000;
          return afterDeath(s, s.killed, "day");
        }
        if (s.condemned != null && s.roles[s.condemned] === "jester") return end(s, "jester");
        return afterDeath(s, s.condemned, "night");
      case "shoot":
        s.alive[value] = false;
        s.endsAt = now + s.minutes * 60000;
        return afterDeath(s, null, s.then);
      case "point":
        s.votes = null;
        return go(s, "point");
      case "ballot":
        s.votes = {};
        return go(s, "vote");
      case "vote": {
        s.votes[seat] = value;
        if (missing(s.votes, alive(s)).length) return;
        const top = leaders(tally(Object.values(s.votes)));
        return condemn(s, top.length === 1 ? top[0] : NOBODY);
      }
      case "condemn":
        return condemn(s, value);
      case "again":
        return deal(s, rng);
    }
  },
};

function ballots(s) {
  const by = new Map();
  for (const [voter, target] of Object.entries(s.votes)) by.set(target, [...(by.get(target) ?? []), Number(voter)]);
  return [...by]
    .map(([target, voters]) => (target === NOBODY ? { label: L("Nobody", "Ninguém", "Nadie"), voters, count: voters.length } : { seat: target, voters, count: voters.length }))
    .sort((a, b) => b.count - a.count);
}
