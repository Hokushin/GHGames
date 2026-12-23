export const SIZE = 8;
export const TRAY_SIZE = 3;
export const COLOR_COUNT = 7;

export interface Piece {
  /** Filled cells as [row, column], starting at row 0 and column 0. */
  cells: readonly (readonly [number, number])[];
  /** 1 to COLOR_COUNT */
  color: number;
}

export interface Placement {
  points: number;
  rows: number[];
  cols: number[];
  /** Moves in a row that cleared something, including this one. */
  streak: number;
}

/** Every piece shape in every direction it can appear, one string per shape. */
const SHAPES = [
  "#", "##", "#/#", "###", "#/#/#", "####", "#/#/#/#", "#####", "#/#/#/#/#",
  "##/##", "###/###", "##/##/##", "###/###/###",
  "##/#.", "##/.#", "#./##", ".#/##",
  "###/#../#..", "###/..#/..#", "#../#../###", "..#/..#/###",
  "###/.#.", ".#./###", "#./##/#.", ".#/##/.#",
  "##./.##", ".##/##.", "#./##/.#", ".#/##/#.",
  "#./#./##", ".#/.#/##", "##/#./#.", "##/.#/.#", "###/#..", "###/..#", "#../###", "..#/###",
].map((shape) =>
  shape.split("/").flatMap((row, r) => [...row].flatMap((cell, c) => (cell === "#" ? [[r, c] as const] : []))),
);

export class BlockBoard {
  /** SIZE × SIZE cells, row by row; 0 is empty, otherwise a color. */
  grid: number[];
  tray: (Piece | null)[];
  score: number;
  streak: number;
  private readonly random: () => number;

  constructor(saved: Partial<Pick<BlockBoard, "grid" | "tray" | "score" | "streak">> = {}, random: () => number = Math.random) {
    this.random = random;
    this.grid = saved.grid ?? new Array<number>(SIZE * SIZE).fill(0);
    this.score = saved.score ?? 0;
    this.streak = saved.streak ?? 0;
    this.tray = saved.tray ?? this.deal();
  }

  fits(piece: Piece, row: number, col: number): boolean {
    return piece.cells.every(([r, c]) => {
      const y = row + r;
      const x = col + c;
      return y >= 0 && y < SIZE && x >= 0 && x < SIZE && this.grid[y * SIZE + x] === 0;
    });
  }

  fitsAnywhere(piece: Piece): boolean {
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) if (this.fits(piece, row, col)) return true;
    }
    return false;
  }

  /** Rows and columns that placing the piece there would complete. */
  completes(piece: Piece, row: number, col: number): { rows: number[]; cols: number[] } {
    const filled = new Set(piece.cells.map(([r, c]) => (row + r) * SIZE + col + c));
    const full = (index: number): boolean => this.grid[index] !== 0 || filled.has(index);
    const lines = Array.from({ length: SIZE }, (_, i) => i);
    return {
      rows: lines.filter((r) => lines.every((c) => full(r * SIZE + c))),
      cols: lines.filter((c) => lines.every((r) => full(r * SIZE + c))),
    };
  }

  /** Puts a tray piece on the board, or returns null if it does not fit there. */
  place(slot: number, row: number, col: number): Placement | null {
    const piece = this.tray[slot];
    if (!piece || !this.fits(piece, row, col)) return null;
    const { rows, cols } = this.completes(piece, row, col);
    for (const [r, c] of piece.cells) this.grid[(row + r) * SIZE + col + c] = piece.color;
    for (const r of rows) for (let c = 0; c < SIZE; c++) this.grid[r * SIZE + c] = 0;
    for (const c of cols) for (let r = 0; r < SIZE; r++) this.grid[r * SIZE + c] = 0;

    const lines = rows.length + cols.length;
    this.streak = lines > 0 ? this.streak + 1 : 0;
    // Clearing several lines at once, or on consecutive moves, multiplies the reward.
    const points = piece.cells.length + 10 * lines * lines * Math.max(1, this.streak);
    this.score += points;
    this.tray[slot] = null;
    if (this.tray.every((left) => left === null)) this.tray = this.deal();
    return { points, rows, cols, streak: this.streak };
  }

  get over(): boolean {
    return !this.tray.some((piece) => piece && this.fitsAnywhere(piece));
  }

  /** Three random pieces, at least one of which fits somewhere. */
  private deal(): Piece[] {
    const draw = (shapes: typeof SHAPES): Piece => ({
      cells: shapes[Math.floor(this.random() * shapes.length)],
      color: 1 + Math.floor(this.random() * COLOR_COUNT),
    });
    const tray = Array.from({ length: TRAY_SIZE }, () => draw(SHAPES));
    if (!tray.some((piece) => this.fitsAnywhere(piece))) {
      tray[0] = draw(SHAPES.filter((cells) => this.fitsAnywhere({ cells, color: 1 })));
    }
    return tray;
  }
}
