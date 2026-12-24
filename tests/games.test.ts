import assert from "node:assert/strict";
import { test } from "node:test";
import { BlockBoard, SIZE, type Piece } from "../src/games/block-puzzle/logic.ts";
import { Garden, makeSnake, RIVALS, shortest, SIZE as GRID } from "../src/games/classic-snake/logic.ts";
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

test("classic snake: eating an apple makes the snake longer and faster", () => {
  const garden = new Garden({ player: makeSnake(0, { col: 5, row: 5 }, "right", 3), rivals: [], apples: [{ col: 6, row: 5 }] });
  const { pace } = garden;
  assert.equal(garden.step()[0].kind, "ate");
  assert.deepEqual(garden.player.body.map((cell) => cell.col), [6, 5, 4, 3]);
  assert.equal(garden.eaten, 1);
  assert.ok(garden.pace < pace);
  assert.ok(garden.apples.length > 0 && !garden.apples.some((cell) => cell.col === 6 && cell.row === 5), "new apples grow elsewhere");
});

test("classic snake: a golden apple doubles the length, one square per step", () => {
  const golden = { col: 6, row: 5 };
  const garden = new Garden({ player: makeSnake(0, { col: 5, row: 5 }, "right", 7), rivals: [], apples: [], golden });
  const [meal] = garden.step();
  assert.ok(meal.kind === "ate" && meal.golden);
  assert.equal(garden.golden, null);
  assert.equal(garden.score, 7);
  for (let length = 8; length <= 14; length++) {
    assert.equal(garden.player.body.length, length);
    garden.apples = [];
    garden.golden = null;
    garden.step();
  }
  assert.equal(garden.player.body.length, 14, "then it stops growing");

  const rival = makeSnake(1, { col: 5, row: 5 }, "right", 20);
  const race = new Garden({ rivals: [rival], apples: [], golden }, seededRandom(1));
  race.step();
  assert.equal(race.golden, null, "a rival can take it");
  for (let i = 0; i < 12 && rival.alive; i++) race.step();
  assert.ok(rival.body.length > 21 && rival.body.length <= 26, `rivals keep their limit: ${rival.body.length}`);
});

test("classic snake: golden apples are rare, and never more than one", () => {
  const garden = new Garden({ rivals: [], apples: [] }, seededRandom(3));
  let seen = 0;
  const steps = 45000;
  for (let i = 0; i < steps; i++) {
    garden.apples = [];
    garden.player.body.length = 4; // circling the garden without growing
    garden.player.growing = 0;
    garden.step();
    if (garden.golden) seen++;
    garden.golden = null;
  }
  assert.ok(seen > steps / 600 && seen < steps / 340, `seen ${seen}`);
});

test("classic snake: the garden has no walls", () => {
  for (const [heading, head, expected] of [
    ["left", { col: 0, row: 9 }, { col: GRID - 1, row: 9 }],
    ["down", { col: 9, row: GRID - 1 }, { col: 9, row: 0 }],
  ] as const) {
    const garden = new Garden({ player: makeSnake(0, head, heading, 3), rivals: [], apples: [] });
    garden.step();
    assert.deepEqual(garden.player.body[0], expected);
    assert.ok(garden.player.alive);
  }
  assert.equal(shortest(1, GRID - 1), -2);
  assert.equal(shortest(GRID - 1, 1), 2);
});

test("classic snake: quick turns wait their turn, and reversing is ignored", () => {
  const garden = new Garden({ player: makeSnake(0, { col: 5, row: 5 }, "right", 2), rivals: [], apples: [] });
  assert.equal(garden.turn("left"), false);
  assert.equal(garden.turn("up"), true);
  assert.equal(garden.turn("down"), false, "compared with the turn that is waiting");
  assert.equal(garden.turn("left"), true);
  garden.step();
  garden.step();
  assert.deepEqual(garden.player.body[0], { col: 4, row: 4 });
});

test("classic snake: biting itself ends the run, but the moving tail is safe", () => {
  for (const [length, alive] of [[4, true], [5, false]] as const) {
    const garden = new Garden({ player: makeSnake(0, { col: 9, row: 9 }, "right", length), rivals: [], apples: [] });
    for (const turn of ["down", "left", "up"] as const) {
      garden.turn(turn);
      garden.apples = []; // so it cannot grow on the way
      garden.step();
    }
    garden.turn("right");
    garden.apples = [];
    garden.step();
    assert.equal(garden.player.alive, alive, `length ${length}`);
  }
});

test("classic snake: hitting a rival ends the run, and a beaten rival turns into apples", () => {
  // The rival is a wall across the player's path
  const wall = makeSnake(1, { col: 8, row: 2 }, "up", 9);
  const lost = new Garden({ player: makeSnake(0, { col: 7, row: 6 }, "right", 3), rivals: [wall], apples: [] });
  const crash = lost.step().find((event) => event.kind === "crashed");
  assert.ok(crash?.kind === "crashed" && crash.snake === lost.player && crash.into === wall);

  // The rival is boxed in by the player's body, so it has to crash
  const player = makeSnake(0, { col: 20, row: 20 }, "right", 3);
  const at = (col: number, row: number) => ({ col, row });
  player.body = [at(12, 6), at(11, 6), at(10, 6), at(9, 6), at(9, 7), at(9, 8), at(10, 8), at(11, 8), at(11, 9), at(11, 10)];
  const boxed = makeSnake(1, { col: 10, row: 7 }, "left", 5);
  const won = new Garden({ player, rivals: [boxed], apples: [] });
  assert.ok(won.step().some((event) => event.kind === "crashed" && event.snake === boxed));
  assert.ok(won.player.alive && !boxed.alive);
  assert.ok(won.apples.some((cell) => cell.col === 12 && cell.row === 7));
  for (let i = 0; i < 60 && !boxed.alive; i++) won.step();
  assert.ok(boxed.alive, "it comes back later");
});

test("classic snake: rivals live, eat and stay in the garden on their own", () => {
  let crashes = 0;
  let meals = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const garden = new Garden({}, seededRandom(seed));
    assert.equal(garden.snakes.filter((snake) => snake.alive).length, RIVALS + 1);
    for (let i = 0; i < 600 && garden.player.alive; i++) {
      for (const event of garden.step()) {
        if (event.snake === garden.player) continue;
        if (event.kind === "ate") meals++;
        else crashes++;
      }
      const squares = garden.snakes.filter((snake) => snake.alive).flatMap((snake) => snake.body);
      for (const { col, row } of squares) assert.ok(col >= 0 && row >= 0 && col < GRID && row < GRID);
      assert.equal(new Set(squares.map(({ col, row }) => row * GRID + col)).size, squares.length, "no two snakes share a square");
    }
  }
  assert.ok(meals > 50, `meals ${meals}`);
  assert.ok(crashes < meals, `crashes ${crashes}, meals ${meals}`);
});
