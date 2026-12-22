export const SIZE = 4;
export const GOAL = 2048;

export type Direction = "up" | "down" | "left" | "right";

export interface Tile {
  /** Stays the same while a tile slides, so the screen can animate it. */
  id: number;
  value: number;
  row: number;
  col: number;
}

export interface Move {
  points: number;
  /** Tiles that slid into another and are gone, at the place they ended up. */
  absorbed: Tile[];
  /** Ids of tiles that doubled. */
  grown: number[];
  spawned: Tile;
}

const STEPS: Record<Direction, readonly [row: number, col: number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

export class Board2048 {
  tiles: Tile[];
  score: number;
  private nextId: number;
  private readonly random: () => number;

  constructor(saved: { tiles: Tile[]; score: number } | null = null, random: () => number = Math.random) {
    this.random = random;
    this.tiles = saved?.tiles ?? [];
    this.score = saved?.score ?? 0;
    this.nextId = 1 + Math.max(0, ...this.tiles.map((tile) => tile.id));
    while (this.tiles.length < 2) this.spawn();
  }

  /** Slides everything one way. Returns null, changing nothing, when no tile can move. */
  move(direction: Direction): Move | null {
    const [stepRow, stepCol] = STEPS[direction];
    const forward = stepRow + stepCol > 0;
    const absorbed: Tile[] = [];
    const grown: number[] = [];
    let points = 0;
    let moved = false;

    for (let line = 0; line < SIZE; line++) {
      // Tiles of this line, starting from the side they slide toward
      const tiles = this.tiles
        .filter((tile) => (stepRow ? tile.col : tile.row) === line)
        .sort((a, b) => (stepRow ? a.row - b.row : a.col - b.col) * (forward ? -1 : 1));
      let place = forward ? SIZE - 1 : 0;
      let last: Tile | null = null;
      for (const tile of tiles) {
        const before = stepRow ? tile.row : tile.col;
        const merges: boolean = last !== null && last.value === tile.value && !grown.includes(last.id);
        if (merges) place += forward ? 1 : -1; // share the spot of the tile ahead
        if (stepRow) tile.row = place;
        else tile.col = place;
        if (place !== before) moved = true;
        place += forward ? -1 : 1;
        if (merges && last) {
          last.value *= 2;
          points += last.value;
          grown.push(last.id);
          absorbed.push(tile);
        } else {
          last = tile;
        }
      }
    }
    if (!moved) return null;
    this.tiles = this.tiles.filter((tile) => !absorbed.includes(tile));
    this.score += points;
    return { points, absorbed, grown, spawned: this.spawn() };
  }

  get highest(): number {
    return Math.max(...this.tiles.map((tile) => tile.value));
  }

  get over(): boolean {
    if (this.tiles.length < SIZE * SIZE) return false;
    return !this.tiles.some((a) =>
      this.tiles.some((b) => a.value === b.value && Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1),
    );
  }

  private spawn(): Tile {
    const empty: [number, number][] = [];
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        if (!this.tiles.some((tile) => tile.row === row && tile.col === col)) empty.push([row, col]);
      }
    }
    const [row, col] = empty[Math.floor(this.random() * empty.length)];
    const tile = { id: this.nextId++, value: this.random() < 0.9 ? 2 : 4, row, col };
    this.tiles.push(tile);
    return tile;
  }
}
