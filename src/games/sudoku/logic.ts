/** 81 cells, row by row; 0 is empty. */
export type Grid = number[];

const ALL = 0b1111111110;

const row = (index: number): number => Math.floor(index / 9);
const col = (index: number): number => index % 9;
const box = (index: number): number => Math.floor(row(index) / 3) * 3 + Math.floor(col(index) / 3);

/** Every cell that shares a row, column or box with each cell. */
export const PEERS: readonly (readonly number[])[] = Array.from({ length: 81 }, (_, a) =>
  Array.from({ length: 81 }, (_, b) => b).filter((b) => b !== a && (row(a) === row(b) || col(a) === col(b) || box(a) === box(b))),
);

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/**
 * Finds solutions, stopping after `limit`. Fills the cell with the fewest options first, which keeps it fast.
 * With `random`, tries digits in random order. `found` receives each solution.
 */
function solve(grid: Grid, limit: number, found: (solution: Grid) => void, random?: () => number): number {
  let best = -1;
  let bestOptions = 0;
  let fewest = 10;
  for (let i = 0; i < 81; i++) {
    if (grid[i]) continue;
    let options = ALL;
    for (const peer of PEERS[i]) options &= ~(1 << grid[peer]);
    let count = 0;
    for (let bits = options; bits; bits &= bits - 1) count++;
    if (count < fewest) {
      best = i;
      bestOptions = options;
      fewest = count;
      if (count <= 1) break;
    }
  }
  if (best < 0) {
    found([...grid]);
    return 1;
  }
  let digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => bestOptions & (1 << digit));
  if (random) digits = shuffled(digits, random);
  let total = 0;
  for (const digit of digits) {
    grid[best] = digit;
    total += solve(grid, limit - total, found, random);
    if (total >= limit) break;
  }
  grid[best] = 0;
  return total;
}

export function countSolutions(puzzle: Grid, limit = 2): number {
  return solve([...puzzle], limit, () => {});
}

export interface Puzzle {
  given: Grid;
  solution: Grid;
}

/** Makes a puzzle with exactly one solution and about `clues` digits showing. */
export function makePuzzle(clues: number, random: () => number = Math.random): Puzzle {
  let solution: Grid = [];
  solve(new Array<number>(81).fill(0), 1, (filled) => (solution = filled), random);
  const given = [...solution];
  let showing = 81;
  for (const index of shuffled(Array.from({ length: 81 }, (_, i) => i), random)) {
    if (showing <= clues) break;
    given[index] = 0;
    if (countSolutions(given) === 1) showing--;
    else given[index] = solution[index];
  }
  return { given, solution };
}
