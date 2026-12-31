import { L, addScore, draw, go, missing, range, scoreBlock, shuffle } from "../kit.js";
import { plain, tidy, tidyPair, tooClose } from "./fibs.js";

const everyone = (s) => range(s.players.length);
const critics = (s) => everyone(s).filter((seat) => seat !== artist(s));
const artist = (s) => s.artists[s.at];
const piece = (s) => s.pieces[artist(s)];

function newRound(s) {
  s.round += 1;
  s.artists = s.style === "all" ? everyone(s) : [(s.round - 1) % s.players.length];
  s.pieces = Object.fromEntries(s.artists.map((seat) => [seat, { item: draw(s), strokes: null }]));
  s.at = 0;
  s.gains = {};
  go(s, "draw");
}

function hang(s) {
  Object.assign(s, { titles: {}, retry: {}, votes: {}, ballot: null, gains: {} });
  go(s, "title");
}

// Typed titles exist in one language only, so the real one is shown in that language too.
function openBallot(s, rng, lang) {
  const titles = new Map();
  for (const seat of critics(s)) {
    const key = plain(s.titles[seat]);
    if (titles.has(key)) titles.get(key).by.push(seat);
    else titles.set(key, { label: tidy(s.titles[seat]), by: [seat] });
  }
  // Small tables get a few of our own. They come from the far end of the deck: seen long ago.
  const used = Object.values(s.pieces).map(({ item }) => item.id);
  const spare = [...s.deck].reverse().filter((item) => !used.includes(item.id) && !titles.has(plain(item.phrase[lang])));
  const extra = spare.slice(0, Math.max(0, 3 - titles.size)).map((item) => ({ label: tidy(item.phrase[lang]), by: [] }));
  s.ballot = shuffle([{ label: tidy(piece(s).item.phrase[lang]), by: [], real: true }, ...titles.values(), ...extra], rng);
  go(s, "vote");
}

const picture = (s, small = false) => [
  { t: "starter", seat: artist(s), text: L("A work by {who}", "Uma obra de {who}", "Una obra de {who}", { who: s.players[artist(s)].name }) },
  { t: "sketch", strokes: piece(s).strokes, small },
];

export default {
  id: "gallery",
  name: L("Fine Art", "Obra-Prima", "Obra maestra"),
  tagline: L("Draw something absurd. Everyone else makes up a title for it, then hunts for the real one.", "Desenhe uma coisa absurda. O resto inventa um título e depois tenta achar o verdadeiro.", "Dibuja algo absurdo. Los demás inventan un título y luego buscan el verdadero."),
  min: 3,
  max: 8,
  best: [4, 7],
  minutes: 20,
  passes: true,
  vibes: ["loud", "bluff"],
  crowd: ["family", "new"],
  content: "gallery.json",
  how: [
    L("You secretly get something strange to draw. No letters, no numbers.", "Você recebe em segredo uma coisa estranha pra desenhar. Sem letras nem números.", "Recibes en secreto algo raro para dibujar. Sin letras ni números."),
    L("Everyone else sees the drawing and invents a title that could be the real one.", "O resto vê o desenho e inventa um título que pareça o verdadeiro.", "Los demás ven el dibujo e inventan un título que podría ser el verdadero."),
    L("Find the real title: 2 points, and 1 for the artist. Each person who falls for yours is worth 1.", "Achar o título verdadeiro vale 2 pontos, e 1 pra quem desenhou. Cada pessoa que cair no seu vale 1.", "Encontrar el título verdadero vale 2 puntos, y 1 para quien dibujó. Cada persona que elija el tuyo vale 1."),
  ],
  options: [{
    id: "style", label: L("How to play", "Como jogar", "Cómo jugar"), default: (n, room) => (room ? "all" : "one"),
    values: [
      { value: "one", label: L("One artist", "Um artista", "Un artista"), note: L("A different person draws each round. Best on one phone.", "Cada rodada, uma pessoa desenha. Ideal com um celular só.", "En cada ronda dibuja una persona. Ideal con un solo celular.") },
      { value: "all", label: L("Everyone draws", "Todo mundo desenha", "Todos dibujan"), note: L("All at once, then a tour of the gallery. Best with a phone each.", "Todos juntos, e depois um passeio pela galeria. Ideal com um celular por pessoa.", "Todos a la vez, y luego un paseo por la galería. Ideal con un celular por persona.") },
    ],
  }],

  setup({ players, options, deck }) {
    const s = { players, deck, pos: 0, round: 0, style: options.style, scores: players.map(() => 0) };
    newRound(s);
    return s;
  },

  pending: (s) => (s.phase === "draw" ? s.artists.filter((seat) => !s.pieces[seat].strokes) : s.phase === "title" ? missing(s.titles, critics(s)) : s.phase === "vote" ? missing(s.votes, critics(s)) : []),
  aside: (s) => (s.phase === "draw"
    ? [{ t: "title", text: L("Quiet, please. Art is happening.", "Silêncio. Arte em andamento.", "Silencio, por favor. Arte en proceso.") }]
    : [...picture(s), ...(s.phase === "vote" ? [{ t: "chips", items: s.ballot.map(({ label }) => label) }] : [])]),

  view(s, seat) {
    switch (s.phase) {
      case "draw":
        return { blocks: [{ t: "card", label: L("Draw this. No letters or numbers.", "Desenhe isso. Sem letras nem números.", "Dibuja esto. Sin letras ni números."), text: tidyPair(s.pieces[seat].item.phrase) }, { t: "draw", do: "paint", confirm: L("Hang it up", "Pendurar na parede", "Colgarlo en la pared") }] };
      case "title": {
        const again = s.retry[seat];
        return {
          sub: again ? `again${again}` : "",
          blocks: [
            ...picture(s),
            ...(again ? [{ t: "note", text: L("Too close to the real title! Keep that to yourself and invent another.", "Perto demais do título verdadeiro! Guarde segredo e invente outro.", "¡Demasiado cerca del título verdadero! Guarda el secreto e inventa otro.") }] : []),
            { t: "input", do: "title", max: 45, placeholder: L("Your fake title", "Seu título falso", "Tu título falso"), confirm: L("Looks right", "Convence", "Convence") },
          ],
        };
      }
      case "vote":
        return {
          blocks: [
            ...picture(s, true),
            { t: "pick", do: "vote", layout: "list", hint: L("Which is the real title?", "Qual é o título verdadeiro?", "¿Cuál es el título verdadero?"), confirm: L("That's the one", "É esse", "Es ese"), options: s.ballot.map(({ label }, value) => ({ value, label })).filter(({ value }) => !s.ballot[value].by.includes(seat)) },
          ],
        };
      case "result": {
        const voters = (i) => critics(s).filter((other) => s.votes[other] === i);
        const wise = voters(s.ballot.findIndex(({ real }) => real));
        const lies = s.ballot.map((entry, i) => ({ ...entry, voters: voters(i) })).filter(({ real, by, voters: fell }) => !real && (by.length || fell.length));
        const author = ({ by }) => (by.length ? by.map((other) => s.players[other].name).join(" + ") : L("the box", "a caixa", "la caja"));
        const last = s.at === s.artists.length - 1;
        return {
          tone: "color",
          blocks: [
            { t: "fx", kind: wise.length ? "confetti" : "boom" },
            { t: "card", label: L("{who} drew", "{who} desenhou", "{who} dibujó", { who: s.players[artist(s)].name }), text: tidyPair(piece(s).item.phrase), big: true },
            { t: "sketch", strokes: piece(s).strokes, small: true },
            { t: "text", text: wise.length ? L("Recognized by:", "Quem reconheceu:", "Quién lo reconoció:") : L("Nobody saw it. Ahead of its time.", "Ninguém reconheceu. É uma obra à frente do seu tempo.", "Nadie lo reconoció. Es una obra adelantada a su época.") },
            ...(wise.length ? [{ t: "people", items: wise.map((other) => ({ seat: other })) }] : []),
            { t: "bars", items: lies.sort((a, b) => b.voters.length - a.voters.length).map((entry) => ({ label: L("{lie} ({who})", "{lie} ({who})", "{lie} ({who})", { lie: entry.label, who: author(entry) }), voters: entry.voters, count: entry.voters.length })) },
            scoreBlock(s),
            { t: "buttons", items: [{ label: last ? L("Next round", "Próxima rodada", "Siguiente ronda") : L("Next drawing", "Próximo desenho", "Siguiente dibujo"), do: { type: "next" }, kind: "primary" }] },
          ],
        };
      }
    }
  },

  act(s, action, { seat, rng, lang }) {
    switch (action.type) {
      case "paint":
        s.pieces[seat].strokes = action.value;
        if (s.artists.every((one) => s.pieces[one].strokes)) hang(s);
        return;
      case "title":
        if (tooClose(action.value, piece(s).item.phrase)) {
          s.retry[seat] = (s.retry[seat] ?? 0) + 1;
          return;
        }
        s.titles[seat] = action.value;
        if (!missing(s.titles, critics(s)).length) openBallot(s, rng, lang);
        return;
      case "vote":
        s.votes[seat] = action.value;
        if (missing(s.votes, critics(s)).length) return;
        for (const voter of critics(s)) {
          const entry = s.ballot[s.votes[voter]];
          if (entry.real) { addScore(s, voter, 2); addScore(s, artist(s), 1); }
          entry.by.forEach((liar) => addScore(s, liar, 1));
        }
        return go(s, "result");
      case "next":
        s.at += 1;
        return s.at < s.artists.length ? hang(s) : newRound(s);
    }
  },
};
