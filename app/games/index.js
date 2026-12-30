import auction from "./auction.js";
import ballpark from "./ballpark.js";
import bet from "./bet.js";
import campfire from "./campfire.js";
import court from "./court.js";
import date from "./date.js";
import dead from "./dead.js";
import dial from "./dial.js";
import duel from "./duel.js";
import fibs from "./fibs.js";
import fishbowl from "./fishbowl.js";
import impostor from "./impostor.js";
import inside from "./inside.js";
import likely from "./likely.js";
import loop from "./loop.js";
import meld from "./meld.js";
import mind from "./mind.js";
import missions from "./missions.js";
import peas from "./peas.js";
import question from "./question.js";
import tall from "./tall.js";
import thread from "./thread.js";
import werewolf from "./werewolf.js";
import wheel from "./wheel.js";

// Shelf order.
export const GAMES = [impostor, dead, peas, thread, werewolf, auction, tall, likely, fibs, meld, loop, dial, ballpark, wheel, question, inside, duel, fishbowl, court, mind, missions, date, bet, campfire];
export const gameById = (id) => GAMES.find((game) => game.id === id);

// How well a game suits a head count: 2 = at its best, 1 = playable, 0 = not possible.
export const fit = (game, count) => (count < game.min || count > game.max ? 0 : count >= game.best[0] && count <= game.best[1] ? 2 : 1);
