export const SIZE = 16;

export type Direction = "up" | "down" | "left" | "right";

export interface Cell {
  readonly col: number;
  readonly row: number;
}

const MOVES: Record<Direction, readonly [col: number, row: number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

/** How many turns can wait, so a quick corner made of two key presses is not lost. */
const QUEUE_LIMIT = 2;

const same = (a: Cell, b: Cell): boolean => a.col === b.col && a.row === b.row;

export class SnakeBoard {
  /** Head first. */
  body: Cell[];
  heading: Direction;
  /** Null once the snake fills the board. */
  food: Cell | null;
  eaten = 0;
  state: "playing" | "crashed" | "full" = "playing";
  private readonly turns: Direction[] = [];
  private readonly random: () => number;

  constructor(
    { body, heading = "up", food }: { body?: Cell[]; heading?: Direction; food?: Cell } = {},
    random: () => number = Math.random,
  ) {
    this.random = random;
    const middle = SIZE / 2;
    this.body = body ?? [0, 1, 2].map((i) => ({ col: middle, row: middle + i }));
    this.heading = heading;
    this.food = food ?? this.growFood();
  }

  /** Milliseconds between steps. Gets shorter with every bite, down to a limit. */
  get pace(): number {
    return Math.max(80, 170 - this.eaten * 2.5);
  }

  /** Turns at the next free step. Returns whether the turn was possible. */
  turn(direction: Direction): boolean {
    const [col, row] = MOVES[direction];
    const [lastCol, lastRow] = MOVES[this.turns.at(-1) ?? this.heading];
    const alongSameLine = (col === 0) === (lastCol === 0) && (row === 0) === (lastRow === 0);
    if (alongSameLine || this.turns.length >= QUEUE_LIMIT) return false;
    this.turns.push(direction);
    return true;
  }

  /** Moves one square. */
  step(): "moved" | "ate" | "crashed" | "full" {
    if (this.state !== "playing") return this.state;
    this.heading = this.turns.shift() ?? this.heading;
    const [col, row] = MOVES[this.heading];
    const head = { col: this.body[0].col + col, row: this.body[0].row + row };
    const eats = this.food !== null && same(head, this.food);
    // The tail moves out of the way, unless the snake is growing.
    const obstacles = eats ? this.body : this.body.slice(0, -1);
    const outside = head.col < 0 || head.row < 0 || head.col >= SIZE || head.row >= SIZE;
    if (outside || obstacles.some((cell) => same(cell, head))) return (this.state = "crashed");
    this.body = [head, ...obstacles];
    if (!eats) return "moved";
    this.eaten++;
    this.food = this.growFood();
    return this.food ? "ate" : (this.state = "full");
  }

  private growFood(): Cell | null {
    const free: Cell[] = [];
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        if (!this.body.some((cell) => same(cell, { col, row }))) free.push({ col, row });
      }
    }
    return free[Math.floor(this.random() * free.length)] ?? null;
  }
}
