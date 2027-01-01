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
| The app's text is plain, the cards are not | The owner found the jokes and slang in rules, buttons and status lines tiring. Humor belongs in `content/`. See [VOICE.md](VOICE.md). |
| Room screens don't name services or protocols | The owner asked for practical connection tips. Keep the brief privacy notice; technical details are in the README. |
| Secret cards hide their far side with `visibility` | Chrome flattens 3D inside buttons, which once showed the impostor's colours on a closed card. `npm run cards` checks it. |
| Difficulty ratings are a judgement | They came from the author, not from play. Change a `level` freely when real groups disagree; ids stay the same. |
| Fibs refuses lies close to the truth | Otherwise the ballot shows the answer twice. |
| The Fibs ballot is in one language, the host's | Typed lies can't be translated, so a truth that changes with the language button gives itself away. The reveal is in everyone's language again. |
| Rooms come back by themselves, and keep their code for the evening | People lock their phones and switch apps all the time, and opening a new room each time ruined evenings. Codes can be reused by strangers, so a returning phone checks the room's id before saying who it is. |
| No way to lock a room or ban someone, and codes stay four letters | The owner's choice: it's a game among friends, and short codes are easy to shout. |
| Empty seats: the host plays them in Liar's Dice, Cat in the Bag, Two Faces, Card Table and Defuse It | Those turns are real decisions, and a bot would be bluffing. The host has to press a button first, so nothing is shown by accident. |
| Empty seats play by themselves in Last Card, Pass the Plate, Pig, Not a Word and Trading Floor | Nobody can play two hands at once, or the turn can just be skipped. In Last Card it is skipped without drawing: a seat that only draws ends up with the whole pile. |
| Couples Court became Petty Court | It works for groups too. The couples cases are still in it. |
| Card Table doesn't enforce rules | A real table doesn't either, and house rules differ. A new card game is just a deal and three lines in `DEALS` in `app/games/cards.js`. |
| Defuse It writes a new manual for every bomb | With a fixed manual, people learn it and the talking stops. Tests solve 150 bombs using only the manual. |
| In Murder Night only the murderer may lie | Otherwise no clue can be trusted, and the case can't be solved by thinking. |
| Same Brain lets the table merge answers | "Soda" and "coke" may or may not be the same. People should argue about it, not the code. |
| The Interrogation has evidence that depends on the verdict | At first every fact fitted both versions, so detectives could only read faces. Real players said the files weren't enough to solve the case. |
| In Charades, the word is a card that turns face down | The actor needs both hands, so the phone lies on the table where everybody can see it. |
| "Help us choose" changes the shelf instead of opening a new page | The picker, going back and the box covers all keep working. Only head count, phones and family rule a game out; everything else moves it up or down, so there is always something to play. Tune the points in `app/match.js`. |
| The shelf has a new order on every visit | With a fixed one, the same few games were always seen first. It is shuffled inside each section, and holds still while people browse, so coming back from a game's page lands in the same place. |
| Favorites come first on the shelf | The owner's picks (`FAVORITES` in `app/games/index.js`). With a head count, only those that work for it. Filters and suggestions ignore them. |
| Four games take after Jackbox, with other names and all new prompts | Their rules are fun and free to reuse; their names, texts and art aren't. Two more, about guessing the title of a drawing and pitching an invention, were removed because the owner didn't enjoy them. |
| Game pages offer to link phones | People didn't find rooms by themselves. The offer is one tap, never a popup, and hidden offline. The room remembers the game (`session.next`), so nobody has to look for it again. |
| iPhones keep their vertical bounce | Turning it off left short pages stuck past their own end after a swipe, and the next tap was lost. It only shows with a real finger in real Safari, where the bar shrinks during a swipe: the browser checks can't catch it. The price is that pulling down hard from the top refreshes the page, like on any site, and games and rooms come back from that. |
| The page only accepts up and down swipes | People felt it wobble sideways although nothing is wider than the screen. `touch-action` and `overflow-x` on `html` rule it out; pinching still zooms. Rows that scroll sideways, like the filters, are not affected. |
| `swap(path, work)` runs `work` with the change of screen | Ending a game first would blank the old screen before the transition could photograph it. |
| The drawing pad and dial cancel touches themselves | iPhones ignore `touch-action: none` on an `<svg>`, so a vertical line scrolled the page away. `useStill` in `app/ui/h.js` fixes it; use it for anything new that is dragged on an `<svg>`. |
| In Pig, nothing on screen shows that somebody touched their nose | Noticing is the game. People who already did keep passing cards by themselves, so it doesn't freeze and give them away. |
| Stop! shouts by default on one phone, and types in a room | Passing a phone around to fill in five answers would take forever. With typing switched off by choice, one phone just shows the letter for people with paper. |
| Two Faces, Trading Floor and the other known games have their own names, animals and art | Rules are free to use; names, characters and artwork aren't, and the site is public. |
| In Minefield, clues are spoken, not typed | Typing slowed real games down. The clue-giver only taps the number. |
| With 2 or 3 people, Minefield is played against a clock | Two teams need four people. After every turn the clock opens one of its own words, so there is still a race. |
| In No Echo, one writer checks the clues, and guesses are spoken | A shared screen can't show the clues before they are checked, because the guesser may be looking at it. |
| Same Brain has a black sheep | The person with the only unmatched answer holds it and can't win until someone else gets it. The owner once asked for this as a new game, so its description now says so. |
| Drawings are lists of points, not images | Small enough to send, sharp on any screen, and they can be replayed. |
| Spanish is Latin American, and "ustedes" | It reads naturally from Mexico to Argentina. One neutral Spanish is easier to keep good than several. |
| Shelf descriptions explain the game | People choose from the shelf without opening each box. A test keeps them between 60 and 120 characters. |
| Copy sits inline, not in translation files | You see all three languages where you change the text, so none is forgotten. |
| Games with typing can also be played out loud | From real play: passing a phone around to type was slower than just saying it. The switch is in the menu too, because groups decide this halfway through. |
| Spoken rounds don't record what was said | The app would have to ask, which is the slow part. The table taps who scored. |
| Cold Case deals clues in a fixed order | Cases are written so that clues that belong together end up with different people. Shuffling would let one person solve it alone. |
| In Double Life every topic belongs to two spies | One topic narrows it to two people and two topics settle it, so there is always something to bluff about. |
| In The Interrogation the innocent hide something too | Otherwise an innocent suspect would simply tell everything, and silence would prove guilt. |
| In Who's the Mole? the loyal also get two choices | Everyone on a mission taps the same number of times, so nobody gives themselves away. |
| Feedback goes by email or Instagram, not through a form service | FormSubmit, the free service without an account, went offline the day before we needed it. This way nobody new sees people's messages, and there is nothing to break or pay for. |
| Feedback is asked for quietly | At most one small card a week, after a game, never during one. Money is only mentioned after somebody says they had fun. Keep it that way. |
| Games inspired by published ones get their own name, theme and cards | Rules are free to use; names, art and text aren't, and this site is public. Don't mention the originals on the site. |
| Last Card enforces its rules, Card Table doesn't | Last Card is one game with one set of rules. Card Table is a deck. |
| Two different taps within 0.3 seconds count as one | A double tap must not play the next card. Repeating the same action, like counting, still works. |
| `best` as well as `min` and `max` | "Playable with 3" isn't "good with 3". The shelf sorts by it. |

## Known limits

- **iPhone to iPhone, phone to phone, is unproven.** Chrome to Chrome works, and so did a one-off test between Playwright's WebKit and Chrome. WebKit to WebKit failed on the development Mac, possibly because its firewall blocks browsers it doesn't know. **Try it on two real iPhones before relying on it.** The relay avoids the question.
- Rooms can fail on guest Wi-Fi that isolates devices, or across mobile networks. The fix is the relay (see the README), not more retries.
- If the host's phone locks or leaves the page, the room pauses until it comes back. Browsers stop pages in the background, so only the relay running the game itself could change that.
- The host's phone holds every secret in memory. A determined host could cheat.
- **Nobody has played the murder cases with real people yet.** Their clues were checked by rereading, not at a table.
- In Card Table, "Take all" puts won cards under the discards, so reshuffling brings them back. Nobody can look through the cards they won.
- In Defuse It, if the host plays for the person with the bomb, they see both the bomb and their own pages. It's less of a game, but it can be finished.
- When somebody leaves Liar's Dice, Cat in the Bag or Two Faces and the host plays for them, the host knows two hands.
- On an iPhone SE, a few confirm buttons need a small scroll.
- In a room where people type in different languages, Fibs is easier: the truth is always in the host's language, so a lie in another one stands out.
- `gamebox.scopinho.com` has no DNS record. The site is `games.scopinho.com`.

## Ideas not started

- More murder cases, and more kinds of bomb parts.
- A spectator mode for a TV. Someone without a seat already gets the shared screen.
- Players adding their own cards.
- More games that link phones, competitive or not. The owner passed on Mission Control, The Heist, One Big Picture, Ghost Story, Orchestra, Lost Signal and Kitchen Rush, so don't suggest those again.
- More couples questions in `campfire.json` (category `us`) and more cards in `wheel.json`, the smallest deck.
