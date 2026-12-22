import assert from "node:assert/strict";
import { test } from "node:test";
import { Minefield } from "../src/games/minesweeper/logic.ts";
import { Arena, ARENA_RADIUS, pointsOf } from "../src/games/snake/logic.ts";
import { countSolutions, makePuzzle, PEERS } from "../src/games/sudoku/logic.ts";
import { Board2048, type Direction, type Tile } from "../src/games/twenty48/logic.ts";
import { seededRandom } from "../src/world/random.ts";

const row = (...values: number[]): Tile[] =>
  values.flatMap((value, col) => (value ? [{ id: col + 1, value, row: 0, col }] : []));
const values = (tiles: Tile[], spawnedId: number): number[] => {
  const line = [0, 0, 0, 0];
  for (const tile of tiles) if (tile.row === 0 && tile.id !== spawnedId) line[tile.col] = tile.value;
  return line;
};

test("2048: each tile merges once per move, starting from the side it slides to", () => {
  for (const [before, direction, after, points] of [
    [[2, 2, 2, 2], "left", [4, 4, 0, 0], 8],
    [[2, 2, 2, 0], "left", [4, 2, 0, 0], 4],
    [[2, 2, 2, 0], "right", [0, 0, 2, 4], 4],
    [[4, 2, 2, 0], "left", [4, 4, 0, 0], 4],
    [[2, 0, 0, 2], "right", [0, 0, 0, 4], 4],
    [[2, 0, 4, 0], "left", [2, 4, 0, 0], 0],
  ] as [number[], Direction, number[], number][]) {
    const board = new Board2048({ tiles: row(...before), score: 0 }, seededRandom(1));
    const move = board.move(direction)!;
    assert.deepEqual(values(board.tiles, move.spawned.id), after, `${before} ${direction}`);
    assert.equal(move.points, points);
  }
});

test("2048: a move that changes nothing is refused", () => {
  const board = new Board2048({ tiles: row(2, 4, 0, 0), score: 0 });
  assert.equal(board.move("left"), null);
  assert.equal(board.tiles.length, 2);
});

test("2048: random play keeps the board legal until no move is left", () => {
  const random = seededRandom(3);
  const board = new Board2048(null, random);
  const directions: Direction[] = ["up", "left", "right", "down"];
  while (!board.over) {
    for (const direction of directions) board.move(direction);
    assert.equal(new Set(board.tiles.map((tile) => tile.row * 4 + tile.col)).size, board.tiles.length, "no overlap");
    assert.ok(board.tiles.every((tile) => tile.row >= 0 && tile.row < 4 && tile.col >= 0 && tile.col < 4));
  }
  assert.ok(directions.every((direction) => board.move(direction) === null));
});

test("minesweeper: the first dig is never on or beside a mine", () => {
  for (let seed = 0; seed < 100; seed++) {
    const field = new Minefield({ size: 9, mines: 10 }, seededRandom(seed));
    const opened = field.dig(seed % 81);
    assert.ok(opened > 1, "opens some room");
    assert.notEqual(field.state, "lost");
    assert.equal(field.cells.filter((cell) => cell.mine).length, 10);
    field.cells.forEach((cell, i) => {
      assert.equal(cell.near, field.neighbors(i).filter((n) => field.cells[n].mine).length);
    });
  }
});

test("minesweeper: opening every safe cell wins, and a mine loses", () => {
  const field = new Minefield({ size: 9, mines: 10 }, seededRandom(4));
  field.dig(40);
  field.cells.forEach((cell, i) => !cell.mine && field.dig(i));
  assert.equal(field.state, "won");

  const unlucky = new Minefield({ size: 9, mines: 10 }, seededRandom(4));
  unlucky.dig(40);
  const mine = unlucky.cells.findIndex((cell) => cell.mine);
  unlucky.toggleFlag(mine);
  assert.equal(unlucky.dig(mine), 0, "a flag protects its cell");
  unlucky.toggleFlag(mine);
  unlucky.dig(mine);
  assert.equal(unlucky.state, "lost");
});

test("minesweeper: digging a satisfied number opens its other neighbors", () => {
  const field = new Minefield({ size: 9, mines: 10 }, seededRandom(8));
  field.dig(40);
  const index = field.cells.findIndex(
    (cell, i) => cell.open && cell.near > 0 && field.neighbors(i).some((n) => !field.cells[n].open && !field.cells[n].mine),
  );
  assert.equal(field.dig(index), 0, "not before its mines are flagged");
  for (const n of field.neighbors(index)) if (field.cells[n].mine) field.toggleFlag(n);
  assert.ok(field.dig(index) > 0);
  assert.notEqual(field.state, "lost");
});

test("sudoku: puzzles have one solution, which fits the clues and the rules", () => {
  for (const [seed, clues] of [[1, 42], [2, 34], [3, 28], [4, 28]]) {
    const { given, solution } = makePuzzle(clues, seededRandom(seed));
    assert.equal(countSolutions(given), 1);
    given.forEach((digit, i) => assert.ok(digit === 0 || digit === solution[i]));
    solution.forEach((digit, i) => {
      assert.ok(digit >= 1 && digit <= 9);
      assert.ok(PEERS[i].every((peer) => solution[peer] !== digit));
    });
    const showing = given.filter(Boolean).length;
    assert.ok(showing >= clues && showing <= clues + 3, `${showing} clues for ${clues}`);
  }
});

test("snake: eating grows, and the edge ends the run", () => {
  const arena = new Arena(seededRandom(1));
  const { player } = arena;
  const start = player.mass;
  arena.food.push({ ...player.body[0], mass: 5, color: 0 });
  assert.ok(arena.step(1 / 60).some((event) => event.kind === "ate"));
  assert.ok(player.mass >= start + 5);

  let died = false;
  for (let i = 0; i < 60 * 40 && !died; i++) {
    arena.snakes.length = 1; // alone, so only the edge can stop it
    player.aim = Math.atan2(player.body[0].y, player.body[0].x);
    died = arena.step(1 / 60).some((event) => event.kind === "died" && event.by === null);
  }
  assert.ok(died);
  assert.equal(player.alive, false);
});

test("snake: running into a rival's side turns the runner into food", () => {
  const arena = new Arena(seededRandom(2));
  arena.snakes.length = 2;
  const [player, rival] = arena.snakes;
  rival.safe = player.safe = 0;
  rival.wait = 99;
  rival.aim = rival.heading = 0;
  rival.body = Array.from({ length: 40 }, (_, i) => ({ x: 100 - i * 7, y: 0 }));
  rival.mass = 60;
  player.body = Array.from({ length: 15 }, (_, i) => ({ x: 0, y: -60 - i * 7 }));
  player.aim = player.heading = Math.PI / 2;
  const before = arena.food.length;
  let by: string | null = null;
  for (let i = 0; i < 60 && player.alive; i++) {
    for (const event of arena.step(1 / 60)) if (event.kind === "died") by = event.by;
  }
  assert.equal(by, rival.name);
  assert.ok(rival.alive);
  assert.ok(arena.food.length > before);
});

test("snake: rivals survive, grow and stay in the arena on their own", () => {
  const arena = new Arena(seededRandom(6));
  let deaths = 0;
  let seconds = 0;
  for (; seconds < 90; seconds++) {
    const alive = arena.snakes.filter((snake) => snake.alive);
    for (let i = 0; i < 60; i++) {
      arena.player.safe = 1; // leave the player out of it
      arena.player.aim = Math.atan2(-arena.player.body[0].y, -arena.player.body[0].x) + 1;
      arena.step(1 / 60);
    }
    deaths += alive.filter((snake) => !snake.alive).length;
    for (const snake of arena.snakes) {
      if (!snake.alive) continue;
      assert.ok(Math.hypot(snake.body[0].x, snake.body[0].y) < ARENA_RADIUS);
      assert.ok(snake.body.length <= pointsOf(snake.mass));
    }
  }
  assert.ok(deaths > 0 && deaths < 60, `${deaths} rival deaths in ${seconds} s`);
  assert.ok(arena.ranking[0].mass > 100, `biggest has ${arena.ranking[0].mass}`);
  console.log(`rival deaths ${deaths}, masses ${arena.ranking.map((snake) => Math.round(snake.mass))}, food ${arena.food.length}`);
});
