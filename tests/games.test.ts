import assert from "node:assert/strict";
import { test } from "node:test";
import { BlockBoard, SIZE, type Piece } from "../src/games/block-puzzle/logic.ts";
import { SIZE as GRID, SnakeBoard } from "../src/games/classic-snake/logic.ts";
import { FruitBox, HEIGHT, LINE_Y, makeFruit, RADII, WIDTH } from "../src/games/fruit-merge/logic.ts";
import { ANSWERS } from "../src/games/word-guess/answers.ts";
import { DICTIONARY } from "../src/games/word-guess/dictionary.ts";
import { letterMarks, scoreGuess } from "../src/games/word-guess/logic.ts";
import { seededRandom } from "../src/world/random.ts";

const marks = (guess: string, answer: string): string =>
  scoreGuess(guess, answer).map((mark) => mark[0]).join("");

test("word guess: marks repeated letters only as often as the answer has them", () => {
  assert.equal(marks("crane", "crane"), "ccccc");
  assert.equal(marks("speed", "erase"), "pappa");
  assert.equal(marks("allow", "lemon"), "apaca");
  assert.equal(marks("eerie", "there"), "papac");
  assert.equal(letterMarks(["eerie"], "there").get("e"), "correct");
});

test("word guess: answers are unique words the game accepts", () => {
  assert.equal(new Set(ANSWERS).size, ANSWERS.length);
  assert.ok(ANSWERS.length > 600);
  assert.deepEqual(ANSWERS.filter((word) => !DICTIONARY.has(word)), []);
});

const run = (box: FruitBox, seconds: number): void => {
  for (let i = 0; i < seconds * 60; i++) box.step(1 / 60);
};

test("fruit: two alike merge into the next size and score", () => {
  const box = new FruitBox();
  box.drop(0, 200);
  run(box, 1);
  box.drop(0, 200);
  run(box, 1.5);
  assert.deepEqual(box.fruits.map((fruit) => fruit.level), [1]);
  assert.equal(box.score, 1);
});

test("fruit: two of the largest clear each other", () => {
  const top = RADII.length - 1;
  const box = new FruitBox([makeFruit(top, 110, 440), makeFruit(top, 290, 440)]);
  run(box, 0.5);
  assert.equal(box.fruits.length, 0);
});

test("fruit: a pile stays in the box and comes to rest", () => {
  const box = new FruitBox();
  [6, 5, 7, 4, 3, 2, 1, 0].forEach((level, i) => {
    box.drop(level, 60 + ((i * 97) % 280));
    run(box, 0.8);
  });
  run(box, 5);
  for (const fruit of box.fruits) {
    const radius = RADII[fruit.level];
    assert.ok(fruit.x > radius - 2 && fruit.x < WIDTH - radius + 2, `x ${fruit.x}`);
    assert.ok(fruit.y < HEIGHT - radius + 2, `y ${fruit.y}`);
    assert.ok(Math.hypot(fruit.vx, fruit.vy) < 15, `still moving at ${Math.hypot(fruit.vx, fruit.vy)}`);
  }
});

test("fruit: random play ends once the box overflows, never before", () => {
  const random = seededRandom(5);
  const box = new FruitBox();
  let drops = 0;
  while (!box.over && drops < 600) {
    box.drop(Math.floor(random() * 5), random() * WIDTH);
    run(box, 0.6);
    drops++;
    for (const fruit of box.fruits) assert.ok(Number.isFinite(fruit.x + fruit.y));
  }
  assert.ok(box.over && drops > 25, `over ${box.over} after ${drops} drops`);
  assert.ok(box.fruits.some((fruit) => fruit.y - RADII[fruit.level] < LINE_Y));
});

const bar = (length: number): Piece => ({ color: 1, cells: Array.from({ length }, (_, c) => [0, c] as const) });

test("blocks: filling a row clears it, and streaks multiply the reward", () => {
  const board = new BlockBoard({ tray: [bar(4), bar(4), bar(1)] });
  assert.equal(board.place(0, 7, 0)?.points, 4);
  assert.equal(board.place(1, 7, 2), null, "overlap is refused");
  const cleared = board.place(1, 7, 4);
  assert.deepEqual(cleared, { points: 14, rows: [7], cols: [], streak: 1 });
  assert.ok(board.grid.every((cell) => cell === 0));
});

test("blocks: a row and column clear together", () => {
  const grid = new Array<number>(SIZE * SIZE).fill(0);
  for (let i = 1; i < SIZE; i++) grid[i] = grid[i * SIZE] = 2;
  const board = new BlockBoard({ grid, tray: [bar(1), null, null], streak: 1 });
  assert.deepEqual(board.place(0, 0, 0), { points: 1 + 10 * 4 * 2, rows: [0], cols: [0], streak: 2 });
  assert.equal(board.tray.filter(Boolean).length, 3, "an empty tray is refilled");
});

test("blocks: the game ends only when nothing left fits", () => {
  const grid = Array.from({ length: SIZE * SIZE }, (_, i) => (Math.floor(i / SIZE) + i) % 2);
  assert.equal(new BlockBoard({ grid, tray: [bar(2), null, null] }).over, true);
  assert.equal(new BlockBoard({ grid, tray: [bar(2), bar(1), null] }).over, false);
  for (let seed = 0; seed < 50; seed++) {
    assert.equal(new BlockBoard({ grid }, seededRandom(seed)).over, false, "a fresh tray always has a move");
  }
});

test("classic snake: eating grows the snake and speeds it up", () => {
  const board = new SnakeBoard({ body: [{ col: 5, row: 5 }, { col: 4, row: 5 }], heading: "right", food: { col: 6, row: 5 } });
  const pace = board.pace;
  assert.equal(board.step(), "ate");
  assert.deepEqual(board.body, [{ col: 6, row: 5 }, { col: 5, row: 5 }, { col: 4, row: 5 }]);
  assert.ok(board.pace < pace);
  assert.ok(!board.body.some((cell) => cell.col === board.food!.col && cell.row === board.food!.row), "food grows on a free square");
});

test("classic snake: walls and its own body end the run, but the moving tail does not", () => {
  const wall = new SnakeBoard({ body: [{ col: 0, row: 3 }, { col: 1, row: 3 }], heading: "left", food: { col: 9, row: 9 } });
  assert.equal(wall.step(), "crashed");
  assert.equal(wall.body[0].col, 0, "the snake stays on the board");

  const square = [{ col: 5, row: 5 }, { col: 5, row: 6 }, { col: 6, row: 6 }, { col: 6, row: 5 }];
  const chase = new SnakeBoard({ body: square, heading: "up", food: { col: 9, row: 9 } });
  chase.turn("right");
  assert.equal(chase.step(), "moved", "the tail has left that square");
  const bite = new SnakeBoard({ body: [...square, { col: 7, row: 5 }], heading: "up", food: { col: 9, row: 9 } });
  bite.turn("right");
  assert.equal(bite.step(), "crashed");
});

test("classic snake: quick turns wait their turn, and reversing is ignored", () => {
  const board = new SnakeBoard({ body: [{ col: 5, row: 5 }, { col: 4, row: 5 }], heading: "right", food: { col: 9, row: 9 } });
  assert.equal(board.turn("left"), false);
  assert.equal(board.turn("up"), true);
  assert.equal(board.turn("down"), false, "compared with the turn that is waiting");
  assert.equal(board.turn("left"), true);
  board.step();
  board.step();
  assert.deepEqual(board.body[0], { col: 4, row: 4 });
});

test("classic snake: filling the board wins", () => {
  // Back and forth over every row, with only the last square free
  const path = Array.from({ length: GRID * GRID }, (_, i) => {
    const row = Math.floor(i / GRID);
    return { col: row % 2 ? GRID - 1 - (i % GRID) : i % GRID, row };
  });
  const [last, ...body] = path.reverse();
  const board = new SnakeBoard({ body, heading: "left", food: last });
  assert.equal(board.step(), "full");
  assert.equal(board.food, null);
});
