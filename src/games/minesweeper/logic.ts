export interface Cell {
  mine: boolean;
  open: boolean;
  flag: boolean;
  /** Mines touching this cell. */
  near: number;
}

export type State = "ready" | "playing" | "won" | "lost";

export interface SavedField {
  size: number;
  mines: number;
  cells: Cell[];
  state: State;
}

export class Minefield {
  /** Cells per side. */
  readonly size: number;
  readonly mines: number;
  readonly cells: Cell[];
  state: State;
  private readonly random: () => number;

  constructor(field: Pick<SavedField, "size" | "mines"> & Partial<SavedField>, random: () => number = Math.random) {
    this.size = field.size;
    this.mines = field.mines;
    this.cells =
      field.cells ??
      Array.from({ length: field.size ** 2 }, () => ({ mine: false, open: false, flag: false, near: 0 }));
    this.state = field.state ?? "ready";
    this.random = random;
  }

  get flags(): number {
    return this.cells.filter((cell) => cell.flag).length;
  }

  neighbors(index: number): number[] {
    const row = Math.floor(index / this.size);
    const col = index % this.size;
    const found: number[] = [];
    for (let r = Math.max(0, row - 1); r <= Math.min(this.size - 1, row + 1); r++) {
      for (let c = Math.max(0, col - 1); c <= Math.min(this.size - 1, col + 1); c++) {
        if (r !== row || c !== col) found.push(r * this.size + c);
      }
    }
    return found;
  }

  toggleFlag(index: number): boolean {
    const cell = this.cells[index];
    if (cell.open || this.done) return false;
    cell.flag = !cell.flag;
    return true;
  }

  /**
   * Opens a cell, and everything around it when no mine is near.
   * On an open number whose mines are all flagged, opens the rest of its neighbors.
   * Returns how many cells opened.
   */
  dig(index: number): number {
    if (this.done) return 0;
    const cell = this.cells[index];
    if (cell.flag) return 0;
    if (this.state === "ready") {
      this.layMines(index);
      this.state = "playing";
    }
    let targets = [index];
    if (cell.open) {
      const around = this.neighbors(index);
      if (cell.near === 0 || around.filter((i) => this.cells[i].flag).length !== cell.near) return 0;
      targets = around.filter((i) => !this.cells[i].flag && !this.cells[i].open);
    }
    let opened = 0;
    while (targets.length > 0) {
      const at = targets.pop()!;
      const next = this.cells[at];
      if (next.open || next.flag) continue;
      next.open = true;
      opened++;
      if (next.mine) this.state = "lost";
      else if (next.near === 0) targets.push(...this.neighbors(at));
    }
    if (this.state !== "lost" && this.cells.every((each) => each.open !== each.mine)) this.state = "won";
    return opened;
  }

  private get done(): boolean {
    return this.state === "won" || this.state === "lost";
  }

  /** Mines are laid after the first dig, never on or beside it, so every game opens with some room. */
  private layMines(first: number): void {
    const clear = new Set([first, ...this.neighbors(first)]);
    const spots = this.cells.map((_, i) => i).filter((i) => !clear.has(i));
    for (let laid = 0; laid < this.mines; laid++) {
      const [spot] = spots.splice(Math.floor(this.random() * spots.length), 1);
      this.cells[spot].mine = true;
      for (const i of this.neighbors(spot)) this.cells[i].near++;
    }
  }
}
