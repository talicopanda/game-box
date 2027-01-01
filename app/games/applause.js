// Shared "whose was best?" vote. On everyone's phones it's secret. On one phone people vote with
// their hands, and somebody taps the winner, so the phone doesn't have to go around again.
import { L, go, missing } from "../kit.js";

export const voteOption = {
  id: "vote", label: L("How to vote", "Como votar", "Cómo votar"), default: (n, room) => (room ? "secret" : "hands"),
  when: (options) => !options.aloud,
  values: [
    { value: "hands", label: L("By hand", "Com a mão", "Con la mano"), note: L("On three, everyone points or holds up fingers. Best on one phone.", "No três, todo mundo aponta ou mostra com os dedos. Ideal com um celular só.", "A la cuenta de tres, todos señalan o muestran con los dedos. Ideal con un solo celular.") },
    { value: "secret", label: L("In secret", "Em segredo", "En secreto"), note: L("Best with a phone each.", "Ideal com um celular por pessoa.", "Ideal con un celular por persona.") },
  ],
};

// `makers[i]` is who made entry i. Nobody may vote for their own.
export function callVote(s, voters, makers) {
  Object.assign(s, { votes: {}, voters, makers });
  go(s, s.vote === "secret" ? "vote" : "hands");
}

export const isVoting = (s) => s.phase === "vote" || s.phase === "hands";
export const votePending = (s) => (s.phase === "vote" ? missing(s.votes, s.voters) : []);

// On a shared screen with few entries, numbers let people vote with their fingers.
export const voteBlock = (s, seat, options) => (s.phase === "vote"
  ? { t: "pick", do: "vote", layout: "list", options: options.filter(({ value }) => s.makers[value] !== seat), confirm: L("This one", "Esta", "Esta") }
  : { t: "pick", do: "winner", layout: "list", atLeast: 1, options, hint: L("Tap the winner. In a tie, tap them all.", "Toquem em quem ganhou. Em caso de empate, toquem em todos.", "Toquen a quien ganó. Si hay empate, toquen a todos."), confirm: L("Lock it in", "Confirmar", "Confirmar") });

// Fills `s.tally[i] = { points, voters }` and calls `done` once the vote is settled.
export function voteAct(s, action, seat, done) {
  if (action.type === "vote") {
    s.votes[seat] = action.value;
    if (missing(s.votes, s.voters).length) return;
    s.tally = s.makers.map((_maker, i) => {
      const voters = s.voters.filter((voter) => s.votes[voter] === i);
      return { points: voters.length, voters };
    });
    done();
  } else if (action.type === "winner") {
    const points = action.value.length > 1 ? 1 : 2;
    s.tally = s.makers.map((_maker, i) => ({ points: action.value.includes(i) ? points : 0, voters: [] }));
    done();
  }
}

export const winners = (s) => {
  const top = Math.max(...s.tally.map(({ points }) => points));
  return s.tally.flatMap(({ points }, i) => (points === top && top > 0 ? [i] : []));
};
