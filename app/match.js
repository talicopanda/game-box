// "Help us choose": a few questions about the group, and the games that suit the answers.
import { fit } from "./games/index.js";

// What people can answer. `mood` uses the same words as a game's `vibes`.
export const ANSWERS = {
  count: [2, 3, 4, 5, 6, 8],
  who: ["couple", "friends", "family", "new"],
  mood: ["loud", "bluff", "brain", "talk", "team", "any"],
  phones: ["one", "each"],
  time: ["quick", "some", "long"],
};

// The questions still worth asking, given what the app already knows.
export const questions = (known = {}) => Object.keys(ANSWERS).filter((id) => known[id] == null);
export const choices = (id, answers) => ANSWERS[id].filter((value) => value !== "couple" || (answers.count ?? 2) === 2);
// A couple is two people, even if nobody said how many are playing.
export const headcount = ({ count, who }) => count ?? (who === "couple" ? 2 : null);

// How well a game suits the answers, or null if it can't be played or shouldn't be.
// Any answer may be missing. It just doesn't count, one way or the other.
export function score(game, answers) {
  const { who, mood, phones, time } = answers;
  const count = headcount(answers);
  const suits = count == null ? 1 : fit(game, count);
  if (!suits) return null;
  if (phones === "one" && game.phones === true) return null;
  if (who === "family" && !game.crowd.includes("family")) return null;
  let points = suits === 2 ? 3 : 0;
  if (game.vibes.includes(mood)) points += 5;
  if (who === "couple") points += game.vibes.includes("couples") ? 3 : -4;
  if (who === "new") points += game.crowd.includes("new") ? 3 : -4;
  if (phones === "each") points += game.phones ? 3 : game.passes ? 1 : 0;
  if (phones === "one" && game.phones) points -= 1;
  if (time === "quick") points += game.minutes <= 10 ? 2 : game.minutes > 15 ? -2 : 0;
  if (time === "some") points += game.minutes > 10 && game.minutes <= 20 ? 2 : game.minutes > 25 ? -3 : 0;
  if (time === "long") points += game.minutes >= 25 ? 6 : 0;
  return points;
}

// Best first. `luck` is a list of numbers from 0 to 1, one per game, so that equally good games
// take turns at the top on different nights without moving around while people look at them.
export const suggest = (games, answers, luck = []) => games
  .map((game, i) => ({ game, points: score(game, answers), luck: luck[i] ?? 0 }))
  .filter(({ points }) => points != null)
  .sort((a, b) => b.points + b.luck - (a.points + a.luck))
  .map(({ game }) => game);
