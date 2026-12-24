/** Squares along each side of the garden. Its edges join up: leaving on one side enters on the other. */
export const SIZE = 48;
export const RIVALS = 7;
const APPLES = 40;
const START_LENGTH = 4;
/** Chance per step that a golden apple appears, when there is none: about once a minute. */
const GOLDEN_CHANCE = 1 / 450;
/** Rivals stop growing here, so they never fill the garden. */
const RIVAL_LIMIT = 26;
const RIVAL_REST = 30;
const RIVAL_SIGHT = 12;
/** How often a rival moves without looking ahead, which makes it possible to beat. */
const CARELESS = 0.08;
/** How many turns can wait, so a quick corner made of two key presses is not lost. */
const QUEUE_LIMIT = 2;

export type Direction = "up" | "down" | "left" | "right";

export interface Cell {
  readonly col: number;
  readonly row: number;
}

export interface Snake {
  /** Index into the colors. The player is 0. */
  readonly id: number;
  /** Head first. */
  body: Cell[];
  heading: Direction;
  /** The square the tail left in the last step, or null if the snake grew instead. */
  left: Cell | null;
  /** Squares still to grow, one per step. */
  growing: number;
  alive: boolean;
  /** Steps until a beaten rival returns. */
  rest: number;
}

export type SnakeEvent =
  | { kind: "ate"; snake: Snake; at: Cell; golden: boolean }
  /** `into` is the snake that was hit, which can be the same one. */
  | { kind: "crashed"; snake: Snake; into: Snake };

export const MOVES: Record<Direction, readonly [col: number, row: number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};
const DIRECTIONS = Object.keys(MOVES) as Direction[];

const wrap = (value: number): number => ((value % SIZE) + SIZE) % SIZE;
const indexOf = (cell: Cell): number => cell.row * SIZE + cell.col;

/** The shortest way from one coordinate to another, which may lead over the edge. */
export function shortest(from: number, to: number): number {
  return wrap(to - from + SIZE / 2) - SIZE / 2;
}

function beside(cell: Cell, direction: Direction): Cell {
  const [col, row] = MOVES[direction];
  return { col: wrap(cell.col + col), row: wrap(cell.row + row) };
}

function distance(a: Cell, b: Cell): number {
  return Math.abs(shortest(a.col, b.col)) + Math.abs(shortest(a.row, b.row));
}

const sameAxis = (a: Direction, b: Direction): boolean => (MOVES[a][0] === 0) === (MOVES[b][0] === 0);

export function makeSnake(id: number, head: Cell, heading: Direction, length: number): Snake {
  const [col, row] = MOVES[heading];
  const body = Array.from({ length }, (_, i) => ({ col: wrap(head.col - col * i), row: wrap(head.row - row * i) }));
  return { id, body, heading, left: null, growing: 0, alive: true, rest: 0 };
}

export class Garden {
  readonly player: Snake;
  readonly snakes: Snake[];
  apples: Cell[];
  /** Doubles the length of the snake that eats it. There is at most one. */
  golden: Cell | null;
  /** Apples the player ate, golden or not. */
  eaten = 0;
  /** Squares the player has grown, or is about to. */
  score = 0;
  private readonly turns: Direction[] = [];
  private readonly random: () => number;

  constructor(
    { player, rivals, apples, golden }: { player?: Snake; rivals?: Snake[]; apples?: Cell[]; golden?: Cell } = {},
    random: () => number = Math.random,
  ) {
    this.random = random;
    this.player = player ?? makeSnake(0, { col: SIZE / 2, row: SIZE / 2 }, "right", START_LENGTH);
    this.snakes = [this.player, ...(rivals ?? [])];
    this.apples = apples ?? [];
    this.golden = golden ?? null;
    if (!rivals) {
      for (let id = 1; id <= RIVALS; id++) {
        const rival: Snake = { id, body: [], heading: "up", left: null, growing: 0, alive: false, rest: 0 };
        this.snakes.push(rival);
        this.settle(rival, 10);
      }
    }
    if (!apples) this.growApples();
  }

  /** Milliseconds between steps. Gets shorter with every apple, down to a limit. */
  get pace(): number {
    return Math.max(85, 150 - this.eaten * 1.5);
  }

  /** Turns the player at the next free step. Returns whether the turn was possible. */
  turn(direction: Direction): boolean {
    if (sameAxis(direction, this.turns.at(-1) ?? this.player.heading) || this.turns.length >= QUEUE_LIMIT) return false;
    this.turns.push(direction);
    return true;
  }

  /** Moves every snake one square, all at the same moment. */
  step(): SnakeEvent[] {
    const events: SnakeEvent[] = [];
    if (!this.player.alive) return events;
    this.player.heading = this.turns.shift() ?? this.player.heading;
    const taken = this.takenSquares();
    for (const snake of this.snakes) {
      if (snake !== this.player && snake.alive) snake.heading = this.choose(snake, taken);
    }

    const moving = this.snakes.filter((snake) => snake.alive);
    const next = moving.map((snake) => {
      const head = beside(snake.body[0], snake.heading);
      const apple = this.apples.findIndex((cell) => indexOf(cell) === indexOf(head));
      const golden = this.golden !== null && indexOf(this.golden) === indexOf(head);
      const length = snake.body.length + snake.growing;
      let gain = golden ? length : apple >= 0 ? 1 : 0;
      if (snake !== this.player) gain = Math.min(gain, Math.max(0, RIVAL_LIMIT - length));
      const growing = snake.growing + gain;
      const [rest, left] = growing > 0 ? [snake.body, null] : [snake.body.slice(0, -1), snake.body.at(-1)!];
      return { snake, head, apple, golden, gain, growing: Math.max(0, growing - 1), rest, left };
    });

    // Tails have moved on by now, so following one closely is safe.
    const bodies = new Map<number, Snake>();
    for (const { snake, rest } of next) for (const cell of rest) bodies.set(indexOf(cell), snake);
    const crashes = new Map<Snake, Snake>();
    for (const { snake, head } of next) {
      const into = bodies.get(indexOf(head)) ?? next.find((other) => other.snake !== snake && indexOf(other.head) === indexOf(head))?.snake;
      if (into) crashes.set(snake, into);
    }

    const bitten = new Set<Cell>();
    for (const { snake, head, apple, golden, gain, growing, rest, left } of next) {
      if (crashes.has(snake)) continue;
      snake.body = [head, ...rest];
      snake.left = left;
      snake.growing = growing;
      if (golden) this.golden = null;
      else if (apple >= 0) bitten.add(this.apples[apple]);
      else continue;
      if (snake === this.player) {
        this.eaten++;
        this.score += gain;
      }
      events.push({ kind: "ate", snake, at: head, golden });
    }
    this.apples = this.apples.filter((cell) => !bitten.has(cell));
    for (const [snake, into] of crashes) {
      snake.alive = false;
      snake.rest = RIVAL_REST;
      events.push({ kind: "crashed", snake, into });
    }
    for (const [snake] of crashes) if (snake !== this.player) this.dropApples(snake);

    for (const snake of this.snakes) {
      if (snake === this.player || snake.alive || crashes.has(snake)) continue;
      if (--snake.rest <= 0) this.settle(snake, 17);
    }
    this.growApples();
    if (!this.golden && this.random() < GOLDEN_CHANCE) this.golden = this.freeCell();
    return events;
  }

  private takenSquares(): Uint8Array {
    const taken = new Uint8Array(SIZE * SIZE);
    for (const snake of this.snakes) if (snake.alive) for (const cell of snake.body) taken[indexOf(cell)] = 1;
    return taken;
  }

  /** Where a rival goes next: toward a nearby apple, but not into a dead end or another snake's path. */
  private choose(snake: Snake, taken: Uint8Array): Direction {
    const [head] = snake.body;
    const careless = this.random() < CARELESS;
    const near = [...this.apples, ...(this.golden ? [this.golden] : [])].filter((apple) => distance(head, apple) <= RIVAL_SIGHT);
    let best = snake.heading;
    let bestScore = -Infinity;
    for (const direction of DIRECTIONS) {
      if (direction !== snake.heading && sameAxis(direction, snake.heading)) continue;
      const cell = beside(head, direction);
      if (taken[indexOf(cell)]) continue;
      let score = this.random() + (direction === snake.heading ? 1 : 0);
      if (near.length > 0) score -= 2 * Math.min(...near.map((apple) => distance(cell, apple)));
      if (!careless) {
        const wanted = snake.body.length + 12;
        const room = this.room(cell, taken, wanted);
        if (room < wanted) score -= 1000 - room;
        if (this.snakes.some((other) => other !== snake && other.alive && distance(other.body[0], cell) === 1)) score -= 60;
      }
      if (score > bestScore) [best, bestScore] = [direction, score];
    }
    return best;
  }

  /** Counts the free squares reachable from a square, up to `limit`. */
  private room(start: Cell, taken: Uint8Array, limit: number): number {
    const seen = new Set([indexOf(start)]);
    const queue = [start];
    for (let i = 0; i < queue.length && queue.length < limit; i++) {
      for (const direction of DIRECTIONS) {
        const cell = beside(queue[i], direction);
        const index = indexOf(cell);
        if (taken[index] || seen.has(index)) continue;
        seen.add(index);
        queue.push(cell);
      }
    }
    return Math.min(queue.length, limit);
  }

  /** Puts a rival on free ground at least `away` squares from the player. Tries again next step if it finds none. */
  private settle(rival: Snake, away: number): void {
    const taken = this.takenSquares();
    for (let attempt = 0; attempt < 40; attempt++) {
      const head = this.randomCell();
      const heading = DIRECTIONS[Math.floor(this.random() * DIRECTIONS.length)];
      const { body } = makeSnake(rival.id, head, heading, 5 + Math.floor(this.random() * 6));
      if ([beside(head, heading), ...body].some((cell) => taken[indexOf(cell)] || distance(cell, this.player.body[0]) < away)) continue;
      Object.assign(rival, { body, heading, left: null, growing: 0, alive: true, rest: 0 });
      return;
    }
  }

  /** A beaten snake leaves an apple on every other square. */
  private dropApples(snake: Snake): void {
    const taken = this.usedSquares();
    snake.body.forEach((cell, i) => {
      if (i % 2 === 0 && !taken[indexOf(cell)]) this.apples.push(cell);
    });
  }

  private growApples(): void {
    while (this.apples.length < APPLES) {
      const cell = this.freeCell();
      if (!cell) return;
      this.apples.push(cell);
    }
  }

  /** Squares with a snake or an apple. */
  private usedSquares(): Uint8Array {
    const used = this.takenSquares();
    for (const apple of this.apples) used[indexOf(apple)] = 1;
    if (this.golden) used[indexOf(this.golden)] = 1;
    return used;
  }

  /** A random square with nothing on it, or null if a few tries find none. */
  private freeCell(): Cell | null {
    const used = this.usedSquares();
    for (let attempt = 0; attempt < 40; attempt++) {
      const cell = this.randomCell();
      if (!used[indexOf(cell)]) return cell;
    }
    return null;
  }

  private randomCell(): Cell {
    return { col: Math.floor(this.random() * SIZE), row: Math.floor(this.random() * SIZE) };
  }
}
