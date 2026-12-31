# How it works

```mermaid
flowchart LR
  G["games/*.js<br>pure rules"] --> E["engine.js<br>views and checks"]
  E --> S["session.js<br>solo, host or guest"]
  S --> U["ui/*.js<br>draws blocks"]
  U -- "action + screen key" --> S
  S <-- "only that player's screen" --> N["net/<br>other phones"]
```

One idea explains most of the code: **one phone holds the whole game, and everybody else only ever gets their own screen.** Playing on one shared phone is the same thing with no other phones.

## A tap, from start to finish

1. A block in `ui/blocks.js` calls `ctx.act({ type, value })`.
2. `ui/play.js` adds the seat and the screen's `key`, then calls `act` in `session.js`.
3. A guest sends it to the host as `act`. A host or shared phone calls `step` in `engine.js`.
4. `step` rebuilds that player's view. It ignores the action if the key is old, or if `authorise` finds that the view doesn't offer it to them.
5. The game's `act` changes a copy of the state. The previous state is kept for undo.
6. `session.js` saves, sends every guest a fresh screen, and `emit()` redraws this phone.

A screen's `key` is `step:seat:sub`, with `all` in place of the seat on shared screens. Changing it restarts animations and clears half-made choices; keeping it (while dragging the dial, for example) doesn't.

## Seats, people and phones

- A **seat** is a player's number in this game, 0 upwards. Games only know seats.
- A **pid** is a phone's long random id in one room. It lets someone rejoin their seat, so it is private: only the host ever gets it. Every room gets a new one, so hosts can't recognise a phone from another evening.
- `mySeats()` in `session.js` lists the seats a phone speaks for. A shared phone has all of them. A host has their own, plus anyone without a phone or whose phone dropped out. A guest has one.
- With several seats, `screen()` returns `handoff` (pass the phone), `middle` (put it down) or `view`.
- Games with `phones` are different: a host keeps their own screen even when looking after somebody whose phone dropped out, because those screens are never passed around. If the game needs the empty seat (`waits`), a banner offers it to the host, who sees its cards only after stepping in. Other games (`idle`) play or skip it by themselves; `keepGoing` in `session.js` does that. Either way, whoever comes back gets their seat.
- Someone who joins mid-game has no seat and watches the shared screen until the next game.

## Addresses

`#/` shelf · `#/couples`, `#/brain`, `#/bluff`, `#/talk`, `#/team`, `#/loud` filtered shelf · `#/g/<id>` game page · `#/play` current game · `#/room` room lobby · `#/join/<CODE>` join

## Saved on the phone

`localStorage`, always through `store` in `app/lib.js`. Every key starts with `gamebox.`

| Key | Holds |
| --- | --- |
| `prefs` | Language and sound |
| `crew` | Names on a shared phone |
| `me` | This phone's name and face in rooms |
| `saves` | Paused one-phone games by game id, for 24 hours |
| `seen` | Card ids already dealt, so evenings don't repeat |
| `options` | Last options per game |
| `room` | A host's room, its game and the game it was opened for, for 6 hours, so it can come back |
| `code` | The last room's code, key and id, for 6 hours, so the next one can have the same code |
| `joined` | The room a guest was in, its id, its host's name and the guest's pid there, for 6 hours. `left` means they walked out, so don't take them back unasked |
| `feedback` | How many games this phone finished, and when it was last asked for an opinion |

`session.js` deletes expired `room`, `code`, `joined` and `saves` entries at startup, because they hold people's names.

Saved games contain raw game state. If you change the shape of a game's state, a game saved before your release may break for up to 24 hours. Prefer adding fields that can be missing.

## Rooms

Codes are four consonants. `openRoom` and `joinRoom` in `net/room.js` hide which transport is used:

- **`net/peer.js`:** WebRTC. The public PeerJS broker introduces the phones, then traffic is direct. Google and Cloudflare STUN servers help phones find the route. There is no TURN server, so strict networks can fail.
- **`net/relay.js`:** a WebSocket to `server/`. Used when `config.json` has `"relay"`: a `wss://` address, or `"self"` for the server that served the page. Hosts and guests try it first and fall back to peer.

| Direction | Messages |
| --- | --- |
| Guest to host | `hello` (pid, name, emoji, color), `act` (action, key), `ping`, `bye` |
| Host to guest | `sync` (everything to draw), `pong`, `who` (which room this is; the guest answers with `hello`), `full`, `removed`, `closed` |

- Drawings are the largest messages. The relay refuses anything over 128 KB, so drawings have limits (`INK` in `app/engine.js`), and a test checks the longest game still fits.
- `sync` is the whole screen every time, never a difference, so a lost message fixes itself. Build it only in `frameFor`.
- Guests ping every 4 seconds. After 13 seconds of silence either side treats the other as gone; guests reconnect by themselves.
- Everything from another phone is untrusted, in both directions. `net/room.js` turns each message into plain JSON data on arrival (PeerJS can carry values that JSON can't), limits how fast a guest can send, and drops messages that throw. Then, on the host, `onMessage` in `session.js` checks identity and looks, and `authorise` checks actions. On a guest, `drawable` checks the frame.
- One connection is one player. A connection that sends no valid `hello` within 10 seconds is dropped.
- In `ui/`, only put a value from a block into a `style` after checking that it is a colour or a number.
- Timers use the host's clock. Guests correct for the difference with `clockOffset()`.

### Coming back

Phones lock, switch apps and throw pages away, so every connection must survive that:

- **Waking up.** `onWake` in `net/wake.js` fires when a phone returns from being locked or in another app, or gets its signal back. A guest pings and reconnects unless the host answers within 2.5 seconds. A host makes sure the broker (or the relay) still listens to it, which doesn't disturb anyone already connected.
- **The same host.** The room's `key` is also the PeerJS token, so the broker gives a refreshed host its code back at once. Without it the code stays taken for up to 90 seconds. PeerJS doesn't announce this kind of return, so `accepted` in `net/peer.js` takes a quiet open line as a yes.
- **The same room.** Codes get reused. The host sends the room's random `id` in `who`, and a returning guest says who they are only if it's the room they were in.
- **After a refresh** `rejoin` in `session.js` decides: on `#/play` and `#/room`, hosts and guests go straight back. On the shelf, a host's room comes back within the hour, and otherwise there is a button. `#/join/CODE` skips the form for somebody who was already in that room.
- **Patience.** A returning guest looks for a sleeping host for five minutes (status `reconnecting`), then waits for a tap (`lost`). Waking up starts it again. After eight seconds the screen says whose phone is missing.
- **The same code.** A new room within six hours takes the last one's code, so people can come back with "Join again".
- **One tab.** A Web Lock keeps a room in one tab. Using it in another moves it there, and the first shows how to get it back.

The relay only forwards. Its own messages (`host`, `join`, `ok`, `taken`, `missing`, `full`, `busy`, `open`, `msg`, `close`, `drop`, `end`) are all in `server/server.js`. It keeps a room for two minutes after its host disappears, and only the same secret key can reclaim it. Its limits (per address, per message rate, unread data, wrong codes) are in `LIMITS`.

## Feedback and support

`app/feedback.js` decides when to ask and writes the message; `app/ui/feedback.js` draws it. Both links live in `config.json` and stay hidden while they are `null`:

- `"feedback": { "email": "…", "instagram": "…" }`: either or both. Email opens a `mailto:` link with everything filled in. Instagram can't be opened with a message, so the text is copied and the profile opened. The app itself sends nothing, and can't know whether they did.
- `"support": "https://…"`: a donation page.

The end screen asks after a phone's second finished game, then at most once a week. Ending a game within three minutes asks why instead, even the first time. The donation link is only in the footer, and in the thank-you after a good rating. Messages carry the game, number of players, and whether it ended early, never names or answers from a game. Self-hosted sites (`server/`) don't show either link, because the server writes its own `config.json`.

## Offline

`sw.js` caches every file listed in `FILES` as one version and serves from there. `VERSION` is a hash of those files. A new version installs in the background and waits; people get a "tap to refresh" bar outside games, or get it by closing every tab and coming back. `config.json` always goes to the network. Service workers need `https` or `localhost`.

## What the page may load

`index.html` has a Content-Security-Policy: scripts, styles, images and fonts only from this site, and connections only to this site and PeerJS. So no inline `<script>`, `<style>` or `style="…"` in HTML files (styles set by Preact are fine), and nothing from a CDN. A `relay` in `config.json` must be added to `connect-src`; a test checks. The browser checks fail when the policy blocks something.

## Screens and styling

- [Preact](https://preactjs.com) with [htm](https://github.com/developit/htm), copied into `vendor/`. Import from `app/ui/h.js`.
- There is no state library. Change `session` or `prefs` through their functions, which call `emit()`, and the whole app redraws.
- Colours are CSS variables: `--g` the game's colour, `--g-ink` text on it, `--p` accent on dark screens, `--c` a player's colour. Use them instead of fixed colours.
- `.foot` pins the main button to the bottom, where thumbs are.
- Tap targets are at least 44px. Text fields are at least 16px, or iPhones zoom in.
