import { L, addScore, draw, go, missing, names, range, scoreBlock, seatOptions, shuffle } from "../kit.js";

const everyone = (s) => range(s.players.length);
// Crew size for each of the five missions, by head count, and how many moles there are.
export const CREWS = { 4: [2, 2, 3, 2, 3], 5: [2, 3, 2, 3, 3], 6: [2, 3, 4, 3, 4], 7: [2, 3, 3, 4, 4], 8: [3, 4, 4, 5, 5], 9: [3, 4, 4, 5, 5], 10: [3, 4, 4, 5, 5] };
export const molesFor = (n) => (n < 5 ? 1 : n < 7 ? 2 : n < 10 ? 3 : 4);
const VETOES = 2;

const isMole = (s, seat) => s.moles.includes(seat);
const size = (s) => CREWS[s.players.length][s.log.length];
// With seven or more, one sabotage isn't enough on the fourth mission.
export const needed = (s) => (s.players.length >= 7 && s.log.length === 3 ? 2 : 1);
const count = (s, won) => s.log.filter((ok) => ok === won).length;

function newGame(s, rng) {
  s.round += 1;
  s.moles = shuffle(everyone(s), rng).slice(0, molesFor(s.players.length));
  s.leader = Math.floor(rng() * s.players.length);
  Object.assign(s, { log: [], seen: {}, gains: {} });
  s.item = draw(s);
  go(s, "deal");
}

function nextLeader(s) {
  s.leader = (s.leader + 1) % s.players.length;
}

function card(s, seat) {
  const others = s.moles.filter((other) => other !== seat);
  return isMole(s, seat)
    ? { t: "secret", tone: "bad", label: L("You are", "Você é", "Eres"), text: L("A mole", "Sabotador", "Un topo"), sub: others.length ? L("Working with you: {who}. Ruin three missions without getting noticed.", "Do seu lado: {who}. Estraguem três missões sem que percebam.", "De tu lado: {who}. Arruinen tres misiones sin que se note.", { who: names(s, others) }) : L("You're on your own. Ruin three missions without getting noticed.", "Você age por conta própria. Estrague três missões sem que percebam.", "Actúas por tu cuenta. Arruina tres misiones sin que se note.") }
    : { t: "secret", label: L("You are", "Você é", "Eres"), text: L("Loyal", "Leal", "Leal"), sub: L("Get three missions done, and work out who's ruining the others.", "Façam três missões darem certo e descubram quem está estragando as outras.", "Logren tres misiones y descubran quién está arruinando las demás.") };
}

const track = (s) => ({ t: "eyebrow", text: L("Mission {n} of 5 · {a} done, {b} ruined", "Missão {n} de 5 · {a} cumpridas, {b} fracassadas", "Misión {n} de 5 · {a} logradas, {b} arruinadas", { n: s.log.length + 1, a: count(s, true), b: count(s, false) }) });
const warning = (s) => (needed(s) > 1 ? [{ t: "note", text: L("This one is harder to ruin: it takes **two** sabotages.", "Esta missão é resistente: só fracassa com **duas** sabotagens.", "Esta misión es resistente: hacen falta **dos** sabotajes para arruinarla.") }] : []);

export default {
  id: "mole",
  name: L("Who's the Mole?", "Sabotador", "El topo"),
  tagline: L("Send crews on five ridiculous missions. Secret moles keep ruining them. Work out who before it's too late.", "Mandem equipes em cinco missões ridículas. Alguém sabota em segredo. Descubram quem antes que seja tarde.", "Manden equipos a cinco misiones ridículas. Alguien las sabotea en secreto. Descubran quién antes de que sea tarde."),
  min: 4,
  max: 10,
  best: [5, 8],
  minutes: 20,
  passes: true,
  vibes: ["bluff", "team", "loud"],
  crowd: [],
  content: "mole.json",
  how: [
    L("Everyone gets a secret side: loyal or mole. Each mission, a leader picks who goes.", "Cada um recebe um lado secreto: leal ou sabotador. A cada missão, alguém escolhe quem vai.", "Cada quien recibe un bando secreto: leal o topo. En cada misión, alguien elige quién va."),
    L("Vote on the crew with your thumbs. Whoever goes secretly helps or sabotages.", "Aprovem a equipe com o polegar. Quem vai escolhe em segredo: ajudar ou sabotar.", "Aprueben el equipo con el pulgar. Quien va elige en secreto: ayudar o sabotear."),
    L("Three missions done and the loyal win. Three ruined and the moles do.", "Três missões cumpridas: vitória dos leais. Três fracassadas: vitória dos sabotadores.", "Tres misiones logradas y ganan los leales. Tres arruinadas y ganan los topos."),
  ],
  options: [],

  setup({ players, deck, rng }) {
    const s = { players, deck, pos: 0, round: 0, scores: players.map(() => 0) };
    newGame(s, rng);
    return s;
  },

  pending: (s) => (s.phase === "deal" ? missing(s.seen, everyone(s)) : s.phase === "mission" ? missing(s.moves, s.crew) : []),
  secret: (s, seat) => (["crew", "vote", "report"].includes(s.phase) ? [card(s, seat)] : null),
  aside: (s) => (s.phase === "mission"
    ? [track(s), { t: "card", text: s.item.plan, big: true }, { t: "text", text: L("On the mission: {who}.", "Na missão: {who}.", "En la misión: {who}.", { who: names(s, s.crew) }) }]
    : [{ t: "title", text: L("Everyone is finding out whose side they're on.", "Cada um está descobrindo de que lado está.", "Cada quien está descubriendo de qué lado está.") }]),

  view(s, seat) {
    const leader = s.players[s.leader].name;
    switch (s.phase) {
      case "deal":
        return { blocks: [card(s, seat), { t: "buttons", items: [{ label: L("Got it", "Entendi", "Entendido"), do: { type: "seen" }, kind: "primary", peek: true }] }] };
      case "crew":
        return {
          blocks: [
            track(s),
            { t: "card", text: s.item.plan },
            ...warning(s),
            { t: "title", text: L("{who} picks {n} people", "{who} escolhe {n} pessoas", "{who} elige a {n} personas", { who: leader, n: size(s) }) },
            { t: "pick", do: "crew", by: s.leader, many: size(s), hint: L("Discuss it first. The leader can go too.", "Discutam antes. Quem escolhe também pode ir.", "Primero discutan. Quien elige también puede ir."), options: seatOptions(s, everyone(s)), confirm: L("This is the crew", "Esta é a equipe", "Este es el equipo") },
          ],
        };
      case "vote":
        return {
          blocks: [
            track(s),
            { t: "title", big: true, text: L("Thumbs up or down?", "Polegar para cima ou para baixo?", "¿Pulgar arriba o abajo?") },
            { t: "people", items: s.crew.map((one) => ({ seat: one })) },
            { t: "text", text: L("On three, everyone shows a thumb. Majority decides, and a tie means no.", "No três, todos mostram o polegar. A maioria decide, e empate é não.", "A la cuenta de tres, todos muestran el pulgar. Decide la mayoría, y un empate es no.") },
            ...(s.vetoes === 0 ? [{ t: "note", text: L("You've turned down two crews, so this one goes automatically.", "Vocês já recusaram duas equipes. Esta vai automaticamente.", "Ya rechazaron dos equipos. Este va automáticamente.") }] : []),
            { t: "buttons", items: [
              { label: L("Approve the crew", "Aprovar a equipe", "Aprobar el equipo"), do: { type: "send" }, kind: "good" },
              ...(s.vetoes ? [{ label: L("Reject the crew", "Recusar a equipe", "Rechazar el equipo"), do: { type: "veto" }, kind: "bad" }] : []),
            ] },
          ],
        };
      case "mission":
        // The loyal get two harmless choices, so everyone taps the same number of times.
        return {
          blocks: [
            track(s),
            { t: "card", text: s.item.plan },
            ...warning(s),
            { t: "title", text: L("What do you do?", "O que você faz?", "¿Qué haces?") },
            {
              t: "pick", do: "move", layout: "sides", confirm: L("Do it", "Fazer", "Hacerlo"),
              options: isMole(s, seat)
                ? [{ value: "help", label: L("Help out", "Ajudar", "Ayudar"), kind: "good" }, { value: "ruin", label: L("Sabotage", "Sabotar", "Sabotear"), kind: "bad" }]
                : [{ value: "help", label: L("Help out", "Ajudar", "Ayudar"), kind: "good" }, { value: "style", label: L("Help with style", "Ajudar com estilo", "Ayudar con estilo"), kind: "good" }],
            },
          ],
        };
      case "report": {
        const ok = s.log.at(-1);
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: ok ? "confetti" : "boom" },
            { t: "eyebrow", text: L("{who} are back", "{who} voltaram", "{who} ya volvieron", { who: names(s, s.crew) }) },
            { t: "title", big: true, text: ok ? L("Mission done", "Missão cumprida", "Misión cumplida") : L("Mission ruined", "Missão fracassada", "Misión arruinada") },
            { t: "card", text: ok ? s.item.win : s.item.fail },
            { t: "note", text: s.ruined === 0 ? L("Nobody sabotaged it.", "Ninguém sabotou.", "Nadie saboteó.") : s.ruined === 1 ? L("**1 sabotage** on that crew.", "**1 sabotagem** nessa equipe.", "**1 sabotaje** en ese equipo.") : L("**{n} sabotages** on that crew.", "**{n} sabotagens** nessa equipe.", "**{n} sabotajes** en ese equipo.", { n: s.ruined }) },
            { t: "text", text: L("Done: {a}. Ruined: {b}.", "Cumpridas: {a}. Fracassadas: {b}.", "Logradas: {a}. Arruinadas: {b}.", { a: count(s, true), b: count(s, false) }) },
            { t: "buttons", items: [{ label: count(s, ok) === 3 ? L("Reveal the moles", "Revelar os sabotadores", "Revelar a los topos") : L("Next mission", "Próxima missão", "Siguiente misión"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
      case "end": {
        const loyal = count(s, true) === 3;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: loyal ? "confetti" : "boom" },
            { t: "eyebrow", text: loyal ? L("The loyal win", "Vitória dos leais", "Ganan los leales") : L("The moles win", "Vitória dos sabotadores", "Ganan los topos") },
            { t: "title", big: true, text: s.moles.length > 1 ? L("It was {who}", "Eram {who}", "Eran {who}", { who: names(s, s.moles) }) : L("It was {who}", "Era {who}", "Era {who}", { who: names(s, s.moles) }) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: L("New roles", "Novos papéis", "Nuevos papeles"), do: { type: "again" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng }) {
    switch (action.type) {
      case "seen":
        s.seen[seat] = true;
        if (missing(s.seen, everyone(s)).length) return;
        s.vetoes = VETOES;
        return go(s, "crew");
      case "crew":
        s.crew = [...action.value].sort((a, b) => a - b);
        return go(s, "vote");
      case "veto":
        s.vetoes -= 1;
        nextLeader(s);
        return go(s, "crew");
      case "send":
        s.moves = {};
        return go(s, "mission");
      case "move": {
        s.moves[seat] = action.value;
        if (missing(s.moves, s.crew).length) return;
        s.ruined = Object.values(s.moves).filter((move) => move === "ruin").length;
        s.log.push(s.ruined < needed(s));
        s.moves = {};
        return go(s, "report");
      }
      case "next": {
        const loyal = count(s, true) === 3;
        if (loyal || count(s, false) === 3) {
          everyone(s).filter((one) => isMole(s, one) !== loyal).forEach((one) => addScore(s, one, 1));
          return go(s, "end");
        }
        s.item = draw(s);
        s.vetoes = VETOES;
        nextLeader(s);
        return go(s, "crew");
      }
      case "again":
        return newGame(s, rng);
    }
  },
};
