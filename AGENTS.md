# Start here

Instructions for AI agents (and people) changing this repository. Read this page first, then only the guide your task needs.

**What this is:** Game Box, a static website of 55 social games in English, Portuguese and Spanish, live at `games.scopinho.com`. Plain HTML, CSS and ES modules. No build step, no framework install, no backend.

| Your task | Read |
| --- | --- |
| Add or edit cards, prompts, words | [Editing content](#editing-content) below |
| Add a game, or change a game's rules | [docs/ADDING-A-GAME.md](docs/ADDING-A-GAME.md) |
| Write or change any text | [docs/VOICE.md](docs/VOICE.md) |
| Screens, rooms, saving, offline, the server | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| "Why is it like this?", known gaps, ideas | [docs/DECISIONS.md](docs/DECISIONS.md) |
| Host the optional server | [README.md](README.md#rooms-and-the-optional-server) |

`docs/PRD.md` is the original brief for an older two-player site. It is history, not a description of the code.

## Rules that must not break

1. **Never leak a secret.** A player's screen comes only from `view`, `aside` and `secret` in the game file. Seat `null` is the shared screen that everyone can see, so it must never contain anything private.
2. **Games are pure.** Files in `app/games/` never touch the DOM, storage, network, `Math.random()` or `Date.now()`. Use the `rng` and `now` they are given. State must survive `JSON.stringify`.
3. **All copy is in three languages:** American English, Brazilian Portuguese and Latin American Spanish. Use `L("English", "Português", "Español")` in games and `_("English", "Português", "Español")` in `app/ui/`. Never leave one out. Read [docs/VOICE.md](docs/VOICE.md) before writing any text.
4. **Never rename an `id`** of a game or a card. They are stored on people's phones.
5. **Run `npm run stamp` last,** after every change under `app/`, `content/`, `icons/`, `vendor/` or to `index.html`. Skip it and returning visitors keep the old version forever.
6. **Leave `CNAME` and `/couples/index.html` alone.** The first is the live domain; `couples.scopinho.com` forwards to the second.
7. **`main` is production.** GitHub Pages publishes it directly, so merging is releasing. Don't merge or push to `main` unless the owner asks.

## Commands

```sh
npm start        # http://localhost:8080/?nosw   (?nosw turns off the offline cache; always use it while developing)
npm test         # rules, secrecy, content, docs. Seconds, no install needed.
npm run stamp    # rewrites VERSION and FILES in sw.js. Never edit those by hand.
```

Browser checks, for anything visual. First time: `cd tools/browser && npm run setup`.

```sh
cd tools/browser
npm run play -- --games impostor    # plays it on a fake iPhone; look at the images in tools/browser/shots/
npm run play -- --aloud             # the games that can be played out loud, without typing
npm run touch                       # dragging, undo, refresh, offline
npm run feedback                    # the feedback card, the email and Instagram links, and the donation link
npm run cards                       # secret cards look alike until opened, in both engines
npm run rooms                       # real multi-phone room; needs Google Chrome and internet
npm run rooms -- --relay            # same, through server/ (run npm install there first)
npm run rejoin -- --relay           # locked phones, refreshes, a second tab, reopening. Without --relay it needs Chrome and internet
npm run phones                      # the games that need or love a phone each, on four phones
npm run decks                       # the card and dice games, on four phones
npm run party                       # the write and vote games, on four phones
npm run link                        # from a game's page to a room and into that game
npm run quiz                        # "Help us choose"
```

Playwright's own browsers can make macOS ask "accept incoming network connections?" if they are used for phone-to-phone rooms. `npm run rooms` uses installed Chrome to avoid that. Don't change it.

On a Mac laptop, a run that freezes or times out at random usually means the machine is falling asleep. Prefix the command with `caffeinate -u -d -i`.

## Finishing a change

1. `npm test` passes.
2. If a screen changed: `npm run play -- --games <id>` reports no problems, **and you looked at the screenshots**. Repeat with `--lang es --device "iPhone SE"` (and `--lang pt`); they are longer than English and that phone is the smallest.
3. If `app/session.js` or `app/net/` changed: `npm run rooms` and `npm run rejoin`, each with and without `-- --relay`. If that, a game with `phones`, a drawing or a card changed: `npm run phones` and `npm run decks`.
4. If you added or renamed a game, block, file or storage key: update the guide that lists it.
5. `npm run stamp`, then `npm test` again, then commit.

## Map

```
index.html              loads app/main.js
app/main.js             address (#/...) -> screen; restores games and rooms after a refresh; starts sw.js
app/engine.js           runs any game: start, viewFor, step, authorise. The contract is at the top.
app/kit.js              small pure helpers for games: L, go, draw, missing, addScore...
app/session.js          what this phone is doing: solo, host or guest. Saves, seats, room messages.
app/feedback.js         when to ask for feedback, and what the message says (screens in app/ui/feedback.js)
app/match.js            "Help us choose": the questions, and how games are scored against the answers (screens in app/ui/match.js)
app/lib.js              storage, language, sound, wake lock, avatars
app/styles.css          all styling
app/games/<id>.js       one game each; index.js lists them; suspects.js is a shared "who is it?" vote, applause.js a shared "whose was best?" vote
app/net/room.js         room codes, heartbeats, reconnecting, cleaning what arrives
app/net/peer.js         phone to phone (WebRTC through PeerJS)
app/net/wake.js         notices when a phone was locked or away
app/net/relay.js        through the optional server
app/ui/blocks.js        draws the blocks that games return
app/ui/draw.js          drawing pad and finished drawings
app/ui/bomb.js          the bomb and manual in Defuse It
app/ui/cards.js         playing cards: the table and your hand
app/ui/deck.js          cards with a picture or number, dice, turns, the ring of gifts, trading, bingo, the Stop form, the Minefield board
app/ui/move.js          going from one screen to the next, and the picker's path
app/ui/play.js          in-game screen: handing over the phone, menu, peeking
app/ui/home.js setup.js crew.js room.js sheet.js    the other screens
app/ui/art.js           box covers and each game's colours
content/<name>.json     the cards
server/                 optional relay for a home machine
tools/stamp.js          the offline stamp
tools/browser/          browser checks
tests/                  node --test (rooms.test.js pretends to be the other phone)
vendor/                 third-party code, copied in. Don't edit.
```

## Editing content

Edit `content/<name>.json`. Copy the shape of the neighbouring items.

- Every text is `{ "en": "...", "pt": "...", "es": "..." }`. Follow [docs/VOICE.md](docs/VOICE.md): each language is written for its own speakers, not translated word for word.
- New items get the next free number: if the last is `likely_070`, use `likely_071`. Never reuse or renumber ids: phones remember which cards they have seen.
- `category` must exist in the file's `categories`, and a test requires at least five items in each category.
- `duel` and `inside` use `impostor.json`, `meld` uses `fishbowl.json`, `field` and `echo` share `field.json`, and `artist` and `telephone` share `sketch.json`. Editing one changes every game that uses it.
- `campfire.json`: cards in `wild` and `debate` must work as a joke first. Their `deeper` line opens the same question up, never a new topic, and only shows when somebody asks for it.
- `half.json`: exactly one `____` in each language, and it must end in a yes or no question. `hands.json`: somebody who hasn't read the order must be able to fake it, and `fingers` answers go from 0 to 10. `twist.json`: `who` ends in a verb, because a colon and the question follow it.
- `field.json`: one short word (10 letters at most) that is unique in all three languages. Words with two meanings are the best ones.
- `murder.json` is different: each item is a whole case. The first four of its seven characters must be enough to solve it, because small tables only get those. `culprit` is the murderer's position in `cast`, so 0 to 3. Every clue must agree with every other, so reread the whole case after any edit. Keep names, and the Portuguese and Spanish wording, free of gender: anyone may get any part. A new case also needs a line in the `story` option in `app/games/murder.js`.
- `cold.json` is logic. `culprit` is a position in `suspects`. `proof` lists, for every innocent, the clues that together rule them out, and a test checks its shape but **not whether it's true**. Solve the case from the clues alone after any edit. Clues are dealt in turns, so keep their order: pairs that belong together must land in different hands.
- `interrogation.json`: everything in `file`, `truth` and `scene` must fit both versions. `traces.guilty` and `traces.innocent` are the opposite: each must be true in its own version, not fit the other, and come from something that version's text mentions, so the suspect could see it coming. The first is a hint, the second is strong. `scene` is what only the culprit would know. `real` says who did it when the suspect is innocent, and must fit `crime` and `scene`.
- `agenda.json`: every secret goal must fit every plan. `double.json`: topics must be clearly different from each other.
- `fibs.json` and `ballpark.json` must be **true**. Check each new fact against a reliable source, and avoid numbers that change. In `fibs.json`, `truth` and `decoys` must fit the gap in all three languages.
- `dead.json`, `auction.json` and `mime.json` items need a `level`: 1 easy, 2 medium, 3 hard. Every category needs at least three of each.
  - Charades: 1 = one gesture is enough; 2 = needs two or three; 3 = needs a little scene.
  - Dead Ends: 1 = one good question away; 2 = needs a wrong assumption to fall; 3 = two things to work out, or a detail that's easy to dismiss.
  - Going Once: 1 = anyone can name ten in 30 seconds; 2 = about six; 3 = three or four is impressive.
- `dead.json` stories must be original: don't copy riddles from published card games. Eerie rather than gory. The `true` category is for real events only: check names, dates and numbers.
- Good prompts start conversations: specific, a bit cheeky, no right answer. Avoid anything cruel, sexual or needing local knowledge.
- For couples: warm and funny, never cringe.

## Common mistakes

| You see | Cause |
| --- | --- |
| Your change doesn't show up while developing | Offline cache. Open the site with `?nosw`. |
| Pushed to `main`, but phones still show the old version | `npm run stamp` was skipped: run it, commit and push again. If it was stamped, wait for GitHub Pages (a few minutes), reopen the site and tap the refresh bar. |
| Test "sw.js is stamped" fails | Run `npm run stamp`. |
| A button does nothing | The action isn't offered by the current view, the player isn't allowed to press it, or `act` changed nothing. See `authorise` in `app/engine.js`. |
| Double taps skip a screen | You changed `s.phase` directly. Use `go(s, "phase")`. |
| A player is skipped or locked in too early | A dial or other live control filled in what `pending` checks. See the secret dial recipe in the game guide. |
| Someone is stuck waiting | `pending` still returns their seat. Bots in `tests/games.test.js` catch this. |
| A game stops when somebody leaves | It has `phones` but no `waits` or `idle`. See the game guide. `tests/rooms.test.js` catches this. |
| "Refused to…" in the console, or a room or form that never connects | The Content-Security-Policy in `index.html` doesn't list that address. |
| A block doesn't appear | Its `t` isn't in `VIEWS` in `app/ui/blocks.js`. |
| A whole screen looks blank | A `.foot` background escaped its box. `.foot` must stay `position: sticky` or `relative`. |
