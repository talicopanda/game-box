// Shared "who is it?" ending for the bluffing games: either everyone points at once
// and the table records it, or a secret ballot decides. Ties go back to the table.
import { L, go, leaders, missing, names, range, seatOptions, tally } from "../kit.js";

const everyone = (state) => range(state.players.length);
// A game can list seats in `state.cleared` when the table knows they are innocent.
const suspects = (state) => everyone(state).filter((seat) => !state.cleared?.includes(seat));

export const voteButtons = () => ({
  t: "buttons",
  items: [
    { label: L("3, 2, 1… point!", "3, 2, 1… apontem!", "3, 2, 1… ¡señalen!"), do: { type: "point" }, kind: "primary" },
    { label: L("Secret ballot", "Voto secreto", "Voto secreto"), do: { type: "ballot" }, kind: "quiet" },
  ],
});

export const isVoting = (state) => state.phase === "vote" || state.phase === "accuse";
export const votePending = (state) => (state.phase === "vote" ? missing(state.votes, everyone(state)) : []);

export function voteView(state, seat, title) {
  if (state.phase === "vote") {
    return {
      blocks: [
        { t: "eyebrow", text: L("Secret ballot", "Voto secreto", "Voto secreto") },
        { t: "title", text: title },
        { t: "pick", do: "vote", options: seatOptions(state, suspects(state).filter((other) => other !== seat)), confirm: L("Cast my vote", "Votar", "Votar") },
      ],
    };
  }
  const tie = state.candidates.length < suspects(state).length;
  return {
    blocks: [
      { t: "eyebrow", text: tie ? L("It's a tie", "Houve empate", "Hay empate") : L("On three, everyone points", "No três, todos apontam", "A la cuenta de tres, todos señalan") },
      {
        t: "title",
        text: tie
          ? L("{who} are tied. Discuss it, then decide together.", "{who} empataram. Discutam e decidam juntos.", "{who} empataron. Discutan y decidan entre todos.", { who: names(state, state.candidates) })
          : state.need > 1
            ? L("Who got pointed at the most? Pick {n}.", "Para quem mais pessoas apontaram? Escolham {n}.", "¿A quiénes señalaron más? Elijan {n}.", { n: state.need })
            : L("Who got pointed at the most?", "Para quem mais pessoas apontaram?", "¿A quién señalaron más?"),
      },
      { t: "pick", do: "accuse", many: state.need > 1 ? state.need : undefined, options: seatOptions(state, state.candidates), confirm: L("Lock it in", "Confirmar", "Confirmar") },
    ],
  };
}

// Handles the voting actions and calls `done` once state.accused is settled.
export function voteAct(state, action, seat, { count, done }) {
  switch (action.type) {
    case "point":
      Object.assign(state, { votes: null, sure: [], need: count, candidates: suspects(state) });
      return go(state, "accuse");
    case "ballot":
      state.votes = {};
      return go(state, "vote");
    case "vote": {
      state.votes[seat] = action.value;
      if (missing(state.votes, everyone(state)).length) return;
      const counts = tally(Object.values(state.votes));
      const sure = [];
      while (sure.length < count) {
        const top = leaders(counts);
        if (!top.length) break;
        if (top.length > count - sure.length) {
          Object.assign(state, { sure, need: count - sure.length, candidates: top.sort((a, b) => a - b) });
          return go(state, "accuse");
        }
        sure.push(...top);
        top.forEach((key) => counts.delete(key));
      }
      state.accused = sure;
      return done();
    }
    case "accuse":
      state.accused = [...state.sure, ...[action.value].flat()];
      return done();
  }
}

export function ballotBlocks(state) {
  if (!state.votes) return [];
  const by = new Map();
  for (const [voter, target] of Object.entries(state.votes)) by.set(target, [...(by.get(target) ?? []), Number(voter)]);
  const items = [...by].map(([seat, voters]) => ({ seat, voters, count: voters.length })).sort((a, b) => b.count - a.count);
  return [{ t: "bars", items }];
}
