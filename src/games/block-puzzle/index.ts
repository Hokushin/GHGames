import { button, el } from "../../dom";
import { sound } from "../../sound";
import { load, save } from "../../storage";
import { gameCanvas, pointerIn, recordBest, resultCard, ScoreBar } from "../panel";
import { BlockBoard, SIZE, TRAY_SIZE, type Piece } from "./logic";

const WIDTH = 400;
const HEIGHT = 540;
const CELL = 46;
const BOARD = CELL * SIZE;
const LEFT = (WIDTH - BOARD) / 2;
const TOP = 12;
const TRAY_Y = 462;
const TRAY_CELL = 22;
/** How far a dragged piece floats above the mouse, or higher above a finger that would hide it. */
const MOUSE_LIFT = 34;
const TOUCH_LIFT = 66;
const COLORS = ["", "#f25f5c", "#ff9f43", "#f7c948", "#3dbb85", "#33a9e0", "#5b6ee8", "#a463e0"];
const FADE_SECONDS = 0.38;

type Saved = Pick<BlockBoard, "grid" | "tray" | "score" | "streak"> & { bestBefore: number };

interface Drag {
  slot: number;
  piece: Piece;
  x: number;
  y: number;
  lift: number;
}

interface Fade {
  row: number;
  col: number;
  color: string;
  age: number;
}

function extent(piece: Piece): { rows: number; cols: number } {
  return {
    rows: 1 + Math.max(...piece.cells.map(([r]) => r)),
    cols: 1 + Math.max(...piece.cells.map(([, c]) => c)),
  };
}

export function mount(root: HTMLElement): () => void {
  const { canvas, context } = gameCanvas(WIDTH, HEIGHT);
  const scores = new ScoreBar("Score", "Best", "Combo");
  const stage = el("div", "stage", canvas);
  root.append(
    el(
      "div",
      "canvas-game",
      scores.root,
      stage,
      el("div", "game-footer", el("span", "", "Drag a piece onto the board"), button("Restart", "", () => start(null))),
    ),
  );

  let board = new BlockBoard();
  let drag: Drag | null = null;
  let fades: Fade[] = [];
  let cheer = { text: "", age: 9 };
  let result: HTMLElement | null = null;
  /** Best score before this game began; the saved best keeps up with the current score. */
  let bestBefore = 0;

  const refresh = (): void => {
    scores.set("Score", board.score);
    scores.set("Best", recordBest("block-puzzle", board.score));
    scores.set("Combo", board.streak > 1 ? `×${board.streak}` : "–");
    const { grid, tray, score, streak } = board;
    save("blocks:game", board.over ? null : { grid, tray, score, streak, bestBefore });
  };

  const start = (saved: Saved | null): void => {
    result?.remove();
    result = null;
    drag = null;
    fades = [];
    board = new BlockBoard(saved ?? {});
    bestBefore = saved?.bestBefore ?? load("best:block-puzzle", 0);
    refresh();
  };

  /** Board cell under the dragged piece's top-left corner. */
  const targetOf = ({ piece, x, y, lift }: Drag): { row: number; col: number } => {
    const { rows, cols } = extent(piece);
    return {
      row: Math.round((y - lift - rows * CELL - TOP) / CELL),
      col: Math.round((x - (cols * CELL) / 2 - LEFT) / CELL),
    };
  };

  const release = (): void => {
    if (!drag) return;
    const { slot, piece } = drag;
    const { row, col } = targetOf(drag);
    drag = null;
    const before = [...board.grid];
    const placed = board.place(slot, row, col);
    if (!placed) return sound.play("refuse");
    sound.play("place");
    for (const [r, c] of piece.cells) before[(row + r) * SIZE + col + c] = piece.color;
    before.forEach((color, i) => {
      const r = Math.floor(i / SIZE);
      const c = i % SIZE;
      if (placed.rows.includes(r) || placed.cols.includes(c)) fades.push({ row: r, col: c, color: COLORS[color], age: 0 });
    });
    if (placed.rows.length + placed.cols.length > 0) {
      sound.play("clear", placed.streak - 1);
      cheer = { text: placed.streak > 1 ? `Combo ×${placed.streak}  +${placed.points}` : `+${placed.points}`, age: 0 };
    }
    refresh();
    if (board.over) {
      sound.play(board.score > bestBefore ? "win" : "lose");
      const detail = board.score > bestBefore ? `New best: ${board.score.toLocaleString()}!` : `You scored ${board.score.toLocaleString()}.`;
      result = resultCard("No more room!", detail, () => start(null));
      stage.append(result);
    }
  };

  const drawCell = (x: number, y: number, size: number, color: string): void => {
    const gap = size * 0.04;
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x + gap, y + gap, size - gap * 2, size - gap * 2, size * 0.16);
    context.fill();
    context.fillStyle = "rgba(255, 255, 255, 0.28)";
    context.beginPath();
    context.roundRect(x + size * 0.18, y + size * 0.16, size * 0.64, size * 0.6, size * 0.1);
    context.fill();
  };

  const drawPiece = (piece: Piece, x: number, y: number, size: number): void => {
    for (const [r, c] of piece.cells) drawCell(x + c * size, y + r * size, size, COLORS[piece.color]);
  };

  const draw = (): void => {
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = "#232a4d";
    context.beginPath();
    context.roundRect(LEFT - 6, TOP - 6, BOARD + 12, BOARD + 12, 12);
    context.fill();

    const target = drag && targetOf(drag);
    const valid = drag && target && board.fits(drag.piece, target.row, target.col);
    const lines = valid ? board.completes(drag!.piece, target!.row, target!.col) : { rows: [], cols: [] };
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        const x = LEFT + col * CELL;
        const y = TOP + row * CELL;
        context.fillStyle = "#303a68";
        context.beginPath();
        context.roundRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3, 6);
        context.fill();
        const color = board.grid[row * SIZE + col];
        const completing = lines.rows.includes(row) || lines.cols.includes(col);
        // Lines about to clear take on the color of the piece that clears them.
        if (color) drawCell(x, y, CELL, COLORS[completing ? drag!.piece.color : color]);
      }
    }
    if (valid) {
      context.globalAlpha = 0.5;
      drawPiece(drag!.piece, LEFT + target!.col * CELL, TOP + target!.row * CELL, CELL);
      context.globalAlpha = 1;
    }
    for (const fade of fades) {
      const t = fade.age / FADE_SECONDS;
      const size = CELL * (1 - t);
      context.globalAlpha = 1 - t * 0.6;
      drawCell(LEFT + fade.col * CELL + (CELL - size) / 2, TOP + fade.row * CELL + (CELL - size) / 2, size, fade.color);
    }
    context.globalAlpha = 1;

    board.tray.forEach((piece, slot) => {
      if (!piece || drag?.slot === slot) return;
      const { rows, cols } = extent(piece);
      context.globalAlpha = board.fitsAnywhere(piece) ? 1 : 0.35;
      drawPiece(piece, (WIDTH / TRAY_SIZE) * (slot + 0.5) - (cols * TRAY_CELL) / 2, TRAY_Y - (rows * TRAY_CELL) / 2, TRAY_CELL);
      context.globalAlpha = 1;
    });
    if (drag) {
      const { rows, cols } = extent(drag.piece);
      drawPiece(drag.piece, drag.x - (cols * CELL) / 2, drag.y - drag.lift - rows * CELL, CELL);
    }
    if (cheer.age < 1) {
      context.globalAlpha = 1 - cheer.age ** 3;
      context.font = '800 34px "Segoe UI", system-ui, sans-serif';
      context.textAlign = "center";
      context.lineWidth = 7;
      context.lineJoin = "round";
      context.strokeStyle = "#232a4d";
      context.fillStyle = "#ffffff";
      const y = TOP + BOARD / 2 - cheer.age * 34;
      context.strokeText(cheer.text, WIDTH / 2, y);
      context.fillText(cheer.text, WIDTH / 2, y);
      context.globalAlpha = 1;
    }
  };

  canvas.addEventListener("pointerdown", (event) => {
    const { x, y } = pointerIn(canvas, event, WIDTH);
    if (event.button !== 0 || drag || result || y < TOP + BOARD + 10) return;
    const slot = Math.min(TRAY_SIZE - 1, Math.max(0, Math.floor((x / WIDTH) * TRAY_SIZE)));
    const piece = board.tray[slot];
    if (!piece) return;
    canvas.setPointerCapture(event.pointerId);
    sound.play("pick");
    drag = { slot, piece, x, y, lift: event.pointerType === "touch" ? TOUCH_LIFT : MOUSE_LIFT };
  });
  canvas.addEventListener("pointermove", (event) => {
    if (drag) Object.assign(drag, pointerIn(canvas, event, WIDTH));
  });
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", () => (drag = null));

  let last = performance.now();
  let request = 0;
  const loop = (now: number): void => {
    request = requestAnimationFrame(loop);
    const delta = Math.min((now - last) / 1000, 0.1);
    last = now;
    cheer.age += delta;
    for (const fade of fades) fade.age += delta;
    fades = fades.filter((fade) => fade.age < FADE_SECONDS);
    draw();
  };
  start(load<Saved | null>("blocks:game", null));
  request = requestAnimationFrame(loop);

  return () => cancelAnimationFrame(request);
}
