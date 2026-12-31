# Adding a game

A game is one file of pure functions. It describes screens as lists of *blocks* and never draws anything itself. In return it works on one shared phone, in rooms, offline and after a refresh without any extra code.

## Steps

1. Create `app/games/<id>.js`. Start from the example below.
2. Add it to `app/games/index.js`: import it and add it to `GAMES`. The position doesn't matter, because the shelf shuffles. `FAVORITES` is the owner's own list; leave it alone.
3. If it has cards, add `content/<id>.json` and set `content: "<id>.json"`. If the items' translated field isn't called `prompt`, add it to `FIELDS` in `tests/content.test.js`.
4. In `app/ui/art.js`, add colours to `THEMES` and a 200×200 drawing to `ART`. Without both, the shelf crashes. Pick a colour no neighbour uses. Set `pop` if the colour is too dark for buttons on a dark screen.
5. Add a row to the table in `README.md`.
6. Add tests to `tests/games.test.js` for scoring, and for **who must not see what**. Bots already play it at every table size.
7. Follow "Finishing a change" in [AGENTS.md](../AGENTS.md).

## A complete example

"Lowest wins": everyone secretly picks a number, and the lowest number that nobody else picked wins. `tests/docs.test.js` runs this exact code, so it works as written.

```js
import { L, addScore, go, missing, range, scoreBlock } from "../kit.js";

const everyone = (s) => range(s.players.length);

function newRound(s) {
  s.round += 1;
  s.picks = {}; // seat -> number
  s.gains = {}; // points won this round, shown as +1
  go(s, "pick");
}

export default {
  id: "lowest",
  name: L("Lowest Wins", "Menor Ganha", "Gana el menor"),
  tagline: L("Everyone secretly picks a number. The lowest one nobody else picked wins.", "Cada um escolhe um número em segredo. Ganha o menor que ninguém repetiu.", "Cada quien elige un número en secreto. Gana el más bajo que nadie repitió."),
  min: 3, // people it can be played with
  max: 8,
  best: [4, 6], // people it is at its best with
  minutes: 5,
  vibes: ["bluff"], // which shelves it is on: couples, brain, bluff, talk, team, loud
  crowd: ["family", "new"], // also good with children around / people who just met
  how: [
    L("Everyone secretly picks a number.", "Cada um escolhe um número em segredo.", "Cada quien elige un número en secreto."),
    L("The lowest number nobody else picked wins.", "Ganha o menor número que ninguém repetiu.", "Gana el número más bajo que nadie repitió."),
    L("Threaten each other before you choose.", "Antes de escolher, vale ameaçar.", "Antes de elegir, se vale amenazar."),
  ],
  options: [
    { id: "top", label: L("Highest number", "Maior número", "Número más alto"), default: 5, values: [5, 9].map((n) => ({ value: n, label: L(`${n}`, `${n}`, `${n}`) })) },
  ],

  // Returns the first state. It must be plain data.
  setup({ players, options }) {
    const s = { players, scores: players.map(() => 0), round: 0, top: options.top };
    newRound(s);
    return s;
  },

  // Seats that must act in private now. An empty list means a shared screen.
  pending: (s) => (s.phase === "pick" ? missing(s.picks, everyone(s)) : []),

  // One screen. In a private phase, `seat` is the player. On a shared screen it is null
  // on a shared phone, or a seat in a room.
  view(s, seat) {
    if (s.phase === "pick") {
      return {
        blocks: [
          { t: "eyebrow", text: L("Round {n}", "Rodada {n}", "Ronda {n}", { n: s.round }) },
          { t: "title", text: L("{who}, pick a number", "{who}, escolha um número", "{who}, elige un número", { who: s.players[seat].name }) },
          { t: "pick", do: "choose", options: range(s.top).map((i) => ({ value: i + 1, label: L(`${i + 1}`, `${i + 1}`, `${i + 1}`) })), confirm: L("Lock it in", "Confirmar", "Confirmar") },
        ],
      };
    }
    return {
      tone: "color",
      blocks: [
        { t: "fx", kind: s.winner == null ? "boom" : "confetti" },
        { t: "title", big: true, text: s.winner == null ? L("Nobody wins!", "Ninguém ganhou!", "¡No ganó nadie!") : L("{who} wins!", "{who} ganhou!", "¡Ganó {who}!", { who: s.players[s.winner].name }) },
        { t: "answers", items: everyone(s).map((i) => ({ seat: i, text: String(s.picks[i]) })) },
        scoreBlock(s),
        { t: "buttons", items: [{ label: L("Next round", "Próxima rodada", "Siguiente ronda"), do: { type: "next" }, kind: "primary" }] },
      ],
    };
  },

  // Changes `s` directly; the engine passes a private copy. Only actions the current
  // view offers get here, already checked and cleaned. `rng`, `now` and `lang` are also there:
  // act(s, action, { seat, rng, now, lang }).
  act(s, action, { seat }) {
    if (action.type === "next") return newRound(s);
    s.picks[seat] = action.value;
    if (missing(s.picks, everyone(s)).length) return;
    const alone = everyone(s).filter((i) => everyone(s).every((j) => j === i || s.picks[j] !== s.picks[i]));
    s.winner = alone.sort((a, b) => s.picks[a] - s.picks[b])[0] ?? null;
    if (s.winner != null) addScore(s, s.winner, 1);
    go(s, "result");
  },
};
```

## The parts of a game

| Part | Needed | What it does |
| --- | --- | --- |
| `setup({ players, options, content, deck, rng, now })` | yes | Returns the first state. `deck` is the content's items, filtered by category and shuffled, unseen cards first. Keep it as `s.deck` with `s.pos = 0` and take cards with `draw(s)`. |
| `pending(s)` | yes | Seats that must act in private. **Order matters:** a shared phone is passed in this order. |
| `view(s, seat)` | yes | `{ blocks, ... }` for one screen. |
| `act(s, action, { seat, rng, now, lang })` | yes | Applies an action to `s`. `lang` is the language of the phone running the game. Only use it for text that must not be translated, like the ballot in `app/games/fibs.js`. |
| `aside(s, seat)` | no | Blocks for people waiting on somebody else. Also shown on the shared screen, so nothing secret. |
| `secret(s, seat)` | no | Blocks a player may look at again through "My card", or `null`. Never called with seat `null`. |
| `finale(s)` | no | Blocks for the end screen. The default is a podium from `s.scores`. |

`crowd` helps "Help us choose" suggest games. Use `"family"` if children of about eight can follow it and nothing in it is awkward with parents around, and `"new"` if strangers can enjoy it: quick to explain, no inside knowledge. Leave it empty (`[]`) when neither fits.

Extra properties of a game:

| Property | Meaning |
| --- | --- |
| `aloud(s, { rng, now })` | Lets people play without typing. See the recipe "Out loud instead of typing". |
| `phones: true` | Impossible on one phone (Defuse It). The game page offers to open a room instead, and people without a phone are left out. Seat `null` must show a harmless message. |
| `phones: "best"` | Works on one phone, but better with one each (Card Table). The game page says so, and explains the difference with `onePhone: L(...)`. |
| `passes: true` | On one phone, it goes from hand to hand (everyone writes, votes or peeks in turn). The game page then offers to link phones instead. A test has bots play every game and fails if this is wrong. |
| `waits(s)` | For games with `phones`: seats the game can't go on without right now. If nobody holds one of them, because the person left or their phone died, the host gets a button to play it. They see its cards only if they press it. |
| `idle(s, seat, rng)` | Instead of `waits`: the action the app takes by itself for such a seat, or `null` when there is nothing to do. Use it when everyone acts at once, or a turn can simply be skipped. It goes straight to `act`, so it can be an action no screen offers, like `pass` in `app/games/last.js`. |

Extra fields a view may return:

| Field | Meaning |
| --- | --- |
| `tone` | `"dark"` (default, playing), `"color"` (reveals and results), `"night"` (Werewolf). |
| `sub` | Set it when one player goes through several steps in the same phase, so each step counts as a new screen. |
| `steady` | Skip the entrance animation. |
| `quick` | Skip the "phone in the middle" pause before this shared screen. |

To end the game yourself, set `s.over = true` and add 1 to `s.step`. The host can always end it from the menu.

Helpers are in `app/kit.js`. **Always change phase with `go(s, "name")`:** it bumps `s.step`, which is how late or doubled taps are recognised and ignored.

## Who may do what

In a private phase, only that player's own screen counts. On a shared screen, only the host can act, unless the block or button has:

- `by: seat`: that player can also act.
- `open: true`: anyone can.

You don't check this in `act`. The engine does it from the view.

Values are cleaned for you too: a dial is a whole number from 0 to 100, typed text is trimmed and cut to `max`, a pick is always one of its options, a drawing is within the limits in `INK`, and a hand only plays cards it holds.

In a private phase the engine only calls `view` for seats in `pending`. Everyone else, including seat `null`, gets `aside`. That is why the example can safely use `s.players[seat]` there.

## Recipes

**Let any phone press "Next round".** Add `open: true` to the button:

```js
{ label: L("Next round", "Próxima rodada", "Siguiente ronda"), do: { type: "next" }, kind: "primary", open: true }
```

**Put a game on the couples shelf.** Include `"couples"` in `vibes`. For exactly two people, use `min: 2, max: 2, best: [2, 2]`.

**A secret dial.** A dial sends its value over and over while someone drags it, so never treat that as their answer. Keep a draft, and only fill in what `pending` checks when they confirm:

```js
pending: (s) => (s.phase === "rate" ? missing(s.ratings, everyone(s)) : []),

// in view, for the private phase
blocks: [
  { t: "dial", left: L("No", "Não", "No"), right: L("Yes", "Sim", "Sí"), value: s.drafts[seat] ?? 50, do: "turn" },
  { t: "buttons", items: [{ label: L("Lock it in", "Confirmar", "Confirmar"), do: { type: "lock" }, kind: "primary" }] },
],

// in act
case "turn":
  s.drafts[seat] = action.value; // no go() here, or the dial would restart under their finger
  return;
case "lock":
  s.ratings[seat] = s.drafts[seat] ?? 50;
  if (!missing(s.ratings, everyone(s)).length) go(s, "result");
  return;
```

**Several private steps in a row for one person.** Return a different `sub` for each step. See `app/games/peas.js`.

**A "who is it?" vote.** Reuse `app/games/suspects.js`. See `app/games/impostor.js`. To leave out people everyone knows are innocent, list their seats in `s.cleared`, as `app/games/inside.js` does.

**A "whose was best?" vote.** Reuse `app/games/applause.js`: secret with a phone each, by hand on one phone. See `app/games/laugh.js`.

**Counting taps on one screen.** Change the number without calling `go()`, so the screen's key stays the same and quick taps all land. See `count` in `app/games/auction.js`.

**A timer on a shared screen.** Its `do` follows the same rule as a button: only the host's phone fires it unless you add `by` or `open: true`. Several phones may fire it, and one may be early, so check `now` against `s.endsAt` in `act`. See `timeup` in `app/games/defuse.js`. Or leave out `do` and give somebody a "time's up" button.

**Everyone acts whenever they like, each on their own screen.** Leave `pending` empty, return a different screen per seat, and give each block `by: seat`. See `app/games/cards.js`. Somebody can always leave, so add `waits` or `idle` too; a test removes people in the middle of every game. Anything hidden from someone must not be in their view at all: a face-down card is sent as `id: null`.

**Out loud instead of typing.** Typing is slow at a noisy table, so any game with an `input` should also work by talking, unless writing is the whole point (Broken Telephone). Put `aloudOption(note)` from the kit first in `options`, keep `aloud: options.aloud` in the state, and add `aloud(s)`, which restarts the current question when the host switches from the menu in the middle of a game. It must never touch the score. Copy how a round is shown into `s.said`, because `s.aloud` can change before the round ends. Avoid private screens in this mode unless somebody has a real secret, and score with a `pick` that has `atLeast`. See `app/games/same.js`.

**Fast games where everyone acts at once.** Don't call `go()` between turns: it redraws the screen and drops taps already on their way. Change the state and keep the phase, and make every action name exactly what it does (`{ type: "play", value: 34 }`), so a late tap is refused by itself. See `app/games/quiet.js` and `app/games/last.js`. With `phones: true`, only put a person's own buttons in their view: the host may press anything their screen shows.

**Drawing.** Use `draw` to draw and `sketch` to show it. See `app/games/telephone.js`, or `app/games/artist.js` for one drawing that everybody adds to.

**Teams.** See `app/games/duel.js` (two teams) or `app/games/fishbowl.js` (turns against the clock).

## Options

- **Choice:** `{ id, label, default, values: [{ value, label, note? }] }`. `values` can be `(count) => [...]`. Hidden when only one value is possible. Add `layout: "wrap"` when there are more than about four, or the labels are long.
- **Switch:** `{ id, type: "toggle", label, note?, default }`.
- **Card categories:** `{ id: "categories", type: "categories", label, default: null }`, where `null` means all of them.
- **Difficulty:** `{ id: "levels", type: "levels", label, default: null }`. Items need a `level` of 1, 2 or 3. Show it with `levelName(s.item)` from the kit.

`default` can be `(count, isRoom) => value`. `when: (options) => boolean` hides an option.

## Blocks

Text is `L(english, portuguese, spanish)`, or a plain string such as something a player typed. To fill in `{placeholders}`, pass the values last: `L("Round {n}", "Rodada {n}", "Ronda {n}", { n: 2 })`. A value can itself be an `L()`. Only `title`, `text`, `note` and a secret's `sub` understand `**bold**`. Seats are numbers; the screen turns them into names and faces.

| `t` | Fields | Use |
| --- | --- | --- |
| `eyebrow` | `text` | Small line above a title. |
| `title` | `text`, `big` | Heading. |
| `text` | `text` | Paragraph. |
| `note` | `text` | Highlighted aside. |
| `card` | `text`, `label`, `sub`, `big`, `fill`, `tone: "bad"` | A card from the box. |
| `secret` | `text`, `label`, `sub`, `tone: "bad"`, `huge`, `icon` | Face-down card, tap to flip. Pair it with a button that has `peek: true`. |
| `buttons` | `items: [{ label, do: { type, value? }, kind, by, open, peek }]`, `row` | `row: "even"` puts them side by side. `kind` is `primary`, `quiet`, `good`, `bad` or `plain`. `peek` keeps it disabled until the secret card is flipped. |
| `pick` | `do`, `options: [{ value, seat or label, note, sub, kind }]`, `confirm`, `many`, `atLeast`, `instant`, `layout`, `hint`, `by`, `open` | Choose. `many` asks for exactly that number, `atLeast` for that number or more (both send a list). `instant` skips the confirm button. `note` is large text under the name, `sub` is small. `layout` is `list`, `sides`, `duo`, `trio` or `tabs` (with `instant`, and `kind` `now` or `done`). |
| `input` | `do`, `max`, `placeholder`, `confirm`, `lines`, `mode: "number"`, `hints` | Typing. With `lines`, the value and `placeholder` are arrays. |
| `dial` | `left`, `right`, `value`, `target`, `do`, `open`, `reveal` | Half-circle gauge, 0 to 100. Leave out `target` until everyone may see it. |
| `order` | `do`, `items: [{ id, seat, note }]`, `low`, `high`, `open` | Drag into order. The value is the list of ids. |
| `form` | `do`, `by`, `fields`, `values`, `max`, `hurry` | Several lines of typing that save themselves, so somebody else can end the round. Lines may be empty. Never `go()` when they arrive. |
| `timer` | `endsAt`, `total`, `do`, `by`, `open`, `quiet` | Countdown. `quiet` leaves out the ticking. `endsAt` is `now + ms`. `do` fires at zero, from phones allowed to act. |
| `scores` | `items: [{ seat, score, delta }]` | Use `scoreBlock(s)`. |
| `podium` | `items: [{ seat, score }]` | Final ranking. |
| `answers` | `items: [{ seat, text }]` | What each person said. |
| `bars` | `items: [{ seat or label, count, voters }]` | Vote results. |
| `people` | `items: [{ seat, note, out, mark }]` | Everyone at the table. |
| `order-line` | `seats` | Turn order; the first is highlighted. |
| `pair` | `a`, `b`, `link`, `noteA`, `noteB`, `versus` | Two people facing each other. |
| `sides` | `a`, `b`: `{ label, seats, kind }` | Two camps. |
| `split` | `label`, `a`, `b`, `la`, `lb` | One bar divided in two. |
| `teams` | `items: [{ name, seats, score, tint, win }]` | Team boards. `tint` is 0 to 2. |
| `crown` | `seats`, `plain` | Large faces, crowned unless `plain`. |
| `starter` | `seat`, `text` | One face with a line of text. |
| `chips` | `items`, `big` | A list of words. |
| `path` | `items` | A list of steps. |
| `scale` | `title`, `low`, `high` | Theme from 1 to 100. |
| `numbers` | `items: [{ seat, note, n, bad }]` | Numbered cards; `n: null` is face down. |
| `hearts` | `n`, `of`, `text` | Lives left. |
| `matches` | `items: [{ a, b, picks, fooled }]` | Two people's either-or answers. |
| `embers` | `level`, `text` | Campfire's mood line. |
| `fx` | `kind` | `confetti`, `boom`, `win` (a small chime) or `none`. Plays once. |
| `rules` | `title`, `items`, `open` | A list that folds away. |
| `turn` | `seat` | Whose turn it is. Their phone says "Your turn" and buzzes. |
| `tiles` | `items: [{ value, big, name, note, corner, color, on, dim }]`, `label`, `size: "s"`, `"m"` (five in a row, for a hand), `"w"` (three in a row, for long names) or `"l"`, `do`, `values`, `by`, `faded`, `pulse`, `focus` | Cards. With `do`, a tap sends the `value` at once. Leave out `do` when `values` is empty. `faded` dims what can't be played; `pulse` makes phones nod when the first card changes; `focus` scrolls to it when it appears. |
| `dice` | `items: [{ seat or label, faces, times }]`, `big`, `mark`, `wild` | Rows of dice. `mark` lights up one number. |
| `bid` | `do`, `by`, `values: ["3x5"]`, `confirm` | Liar's Dice: choose a count and a number. |
| `stock` | `do`, `by`, `values: ["0:2"]`, `items: [{ value, big, name, count, most, on }]` | Trading Floor: what you have, and how many you offer. |
| `grid` | `do`, `by`, `size: 5` or `3`, `values: ["0:1"]`, `items: [{ value, big or text, on }]` | A bingo card. A tap on anything not in `values` does nothing. |
| `field` | `do`, `by`, `values`, `items: [{ value, text, kind, open, aim }]` | Minefield: the board of words. Leave out `kind` for a closed word unless that person may know it. |
| `ring` | `items: [{ seat, gifts: [{ key, dir, emoji, name, out }], marks }]`, `from`, `to` | Regifted: everyone in a circle. Leave out `emoji` and `name` for a wrapped gift. |
| `draw` | `do`, `confirm`, `by`, `open`, `one`, `ink`, `base` | Drawing pad. The value is a list of strokes. With `one`, a single line in the player's colour (`ink`) on top of `base`. |
| `sketch` | `strokes`, `players`, `small`, `replay` | A finished drawing. `players` when the colours are player colours. |
| `table` | `do`, `values`, `cards`, `seats`, `pile`, `discards`, `discard`, `open` | Card Table's shared table. |
| `hand` | `do`, `by`, `cards`, `moves`, `give` | Your cards. The value is `{ move, cards, to }`. |
| `wires` | `items: [{ color, name, cut }]`, `do`, `values`, `by` | Defuse It: wires to cut. |
| `glyphs` | `rows`, `lit`, `do`, `values`, `by` | Defuse It: signs. Without `do`, the manual's page. |
| `switches` | `items`, `label`, `do`, `values`, `by` | Defuse It: switches. Without `do`, the manual's page. |
| `big-button` | `color`, `number`, `do`, `values`, `by` | Defuse It: one big button. |
| `maze` | `size`, `star`, `at`, `goal`, `open`, `label`, `do`, `values`, `by` | Defuse It: arrows and a dot. Here `open` draws the walls, so only the manual may have it. |

**A new block** needs an entry in `VIEWS` in `app/ui/blocks.js`, styles in `app/styles.css`, its name in `BLOCKS` in `tests/games.test.js`, and a row here. If it sends actions, give it a `values` list of everything it may send, and the engine checks it for you. Only a value that can't be listed, like a drawing, needs its own check in `authorise` in `app/engine.js`. Existing blocks never need that.
