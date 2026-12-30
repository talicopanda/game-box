import agenda from "./agenda.js";
import alibi from "./alibi.js";
import artist from "./artist.js";
import auction from "./auction.js";
import bag from "./bag.js";
import ballpark from "./ballpark.js";
import bet from "./bet.js";
import campfire from "./campfire.js";
import cards from "./cards.js";
import cold from "./cold.js";
import court from "./court.js";
import date from "./date.js";
import dead from "./dead.js";
import defuse from "./defuse.js";
import dial from "./dial.js";
import dice from "./dice.js";
import double from "./double.js";
import duel from "./duel.js";
import fibs from "./fibs.js";
import fishbowl from "./fishbowl.js";
import impostor from "./impostor.js";
import inside from "./inside.js";
import interrogation from "./interrogation.js";
import last from "./last.js";
import likely from "./likely.js";
import loop from "./loop.js";
import meld from "./meld.js";
import mind from "./mind.js";
import missions from "./missions.js";
import mole from "./mole.js";
import murder from "./murder.js";
import peas from "./peas.js";
import plate from "./plate.js";
import question from "./question.js";
import quiet from "./quiet.js";
import regift from "./regift.js";
import same from "./same.js";
import tall from "./tall.js";
import telephone from "./telephone.js";
import thread from "./thread.js";
import werewolf from "./werewolf.js";
import wheel from "./wheel.js";

// Shelf order.
export const GAMES = [impostor, last, dead, cold, regift, peas, quiet, mole, artist, alibi, werewolf, defuse, bag, auction, telephone, double, plate, thread, agenda, tall, dice, same, likely, interrogation, fibs, murder, meld, loop, dial, ballpark, wheel, question, inside, duel, fishbowl, court, mind, missions, date, bet, cards, campfire];
export const gameById = (id) => GAMES.find((game) => game.id === id);

// How well a game suits a head count: 2 = at its best, 1 = playable, 0 = not possible.
export const fit = (game, count) => (count < game.min || count > game.max ? 0 : count >= game.best[0] && count <= game.best[1] ? 2 : 1);
