export type Mark = "correct" | "present" | "absent";

export const WORD_LENGTH = 5;
export const MAX_GUESSES = 6;

/** Colors a guess. A repeated letter is only marked as often as the answer contains it. */
export function scoreGuess(guess: string, answer: string): Mark[] {
  const marks: Mark[] = Array.from(guess, (letter, i) => (letter === answer[i] ? "correct" : "absent"));
  const unmatched = Array.from(answer).filter((_, i) => marks[i] !== "correct");
  marks.forEach((mark, i) => {
    if (mark === "correct") return;
    const found = unmatched.indexOf(guess[i]);
    if (found < 0) return;
    marks[i] = "present";
    unmatched.splice(found, 1);
  });
  return marks;
}

const RANK: Record<Mark, number> = { absent: 0, present: 1, correct: 2 };

/** Best mark seen so far for each guessed letter, for coloring the keyboard. */
export function letterMarks(guesses: readonly string[], answer: string): Map<string, Mark> {
  const best = new Map<string, Mark>();
  for (const guess of guesses) {
    scoreGuess(guess, answer).forEach((mark, i) => {
      const known = best.get(guess[i]);
      if (!known || RANK[mark] > RANK[known]) best.set(guess[i], mark);
    });
  }
  return best;
}
