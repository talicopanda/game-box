import bet from "./bet.js";
import campfire from "./campfire.js";
import court from "./court.js";
import date from "./date.js";
import dial from "./dial.js";
import duel from "./duel.js";
import fishbowl from "./fishbowl.js";
import impostor from "./impostor.js";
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
export const GAMES = [impostor, peas, thread, werewolf, tall, likely, meld, loop, dial, wheel, question, duel, fishbowl, court, mind, missions, date, bet, campfire];
export const gameById = (id) => GAMES.find((game) => game.id === id);

// How well a game suits a head count: 2 = at its best, 1 = playable, 0 = not possible.
export const fit = (game, count) => (count < game.min || count > game.max ? 0 : count >= game.best[0] && count <= game.best[1] ? 2 : 1);
