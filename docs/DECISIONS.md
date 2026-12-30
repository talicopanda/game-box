# Decisions, limits and ideas

Add an entry when you decide something a later agent might undo by accident.

## Decisions

| Decision | Why |
| --- | --- |
| No build step | The owner can edit and publish straight from GitHub. Nothing to rot. |
| The host's phone runs the room | No server to pay for or keep alive. The site stays static. |
| The server only relays | One copy of the rules, and every game works with or without it. |
| Games return blocks, not HTML | Same screens on every phone, each in its own language, and tests can prove nothing leaks. |
| Whole screens are sent, not differences | Simpler, and reconnecting needs no special case. |
| On shared screens only the host moves on | Stops accidental skips. `by` and `open` are the exceptions. |
| At night in Werewolf everyone picks someone | Otherwise passing the phone reveals who has a power. |
| Common Thread counts the fewest misplaced cards | One card in the wrong place shouldn't cost several lives. |
| Bet and Petty Court keep no score | From the original brief: the argument is the point. |
| In Going Once, the challenger counts | They want the bidder to fail, so they won't be generous. The host can also press the buttons. |
| Secret cards hide their far side with `visibility` | Chrome flattens 3D inside buttons, which once showed the impostor's colours on a closed card. `npm run cards` checks it. |
| Difficulty ratings are a judgement | They came from the author, not from play. Change a `level` freely when real groups disagree; ids stay the same. |
| Fibs refuses lies close to the truth | Otherwise the ballot shows the answer twice. |
| Couples Court became Petty Court | It works for groups too. The couples cases are still in it. |
| `best` as well as `min` and `max` | "Playable with 3" isn't "good with 3". The shelf sorts by it. |

## Known limits

- **iPhone to iPhone, phone to phone, is unproven.** Chrome to Chrome works, and so did a one-off test between Playwright's WebKit and Chrome. WebKit to WebKit failed on the development Mac, possibly because its firewall blocks browsers it doesn't know. **Try it on two real iPhones before relying on it.** The relay avoids the question.
- Rooms can fail on guest Wi-Fi that isolates devices, or across mobile networks. The fix is the relay (see the README), not more retries.
- If the host's phone locks or leaves the page, the room pauses until it comes back.
- The host's phone holds every secret in memory. A determined host could cheat.
- On an iPhone SE, a few confirm buttons need a small scroll.
- In a room where people use different languages, Fibs is easier: typed lies stay in the writer's language, while the truth is translated.
- `gamebox.scopinho.com` has no DNS record. The site is `games.scopinho.com`.

## Ideas not started

- A spectator mode for a TV. Someone without a seat already gets the shared screen.
- Players adding their own cards.
- More couples questions in `campfire.json` (category `us`) and more cards in `wheel.json`, the smallest deck.
