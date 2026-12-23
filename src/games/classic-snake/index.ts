import { button, el } from "../../dom";
import { sound } from "../../sound";
import { load } from "../../storage";
import { gameCanvas, recordBest, resultCard, ScoreBar } from "../panel";
import { SIZE, SnakeBoard, type Cell, type Direction } from "./logic";

const CELL = 24;
const EDGE = 8;
const WIDTH = SIZE * CELL + EDGE * 2;
const SWIPE_DISTANCE = 18;
const KEYS: Record<string, Direction> = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
};

// Two shades of an old green screen, and a faint one for the grid
const SCREEN = "#b7cf6a";
const GRID = "#aec660";
const INK = "#24331a";

const APPLE = [
  "...##.",
  "..#...",
  ".####.",
  "######",
  "######",
  ".####.",
];

export function mount(root: HTMLElement): () => void {
  const { canvas, context } = gameCanvas(WIDTH, WIDTH);
  canvas.className = "lcd square";
  const scores = new ScoreBar("Score", "Best");
  const pauseButton = button("Pause", "", () => togglePause());
  const stage = el("div", "stage", canvas);
  root.append(
    el(
      "div",
      "canvas-game",
      scores.root,
      stage,
      el(
        "div",
        "game-footer",
        el("span", "keys-only", "Arrow keys or WASD. Space pauses."),
        el("span", "touch-only", "Swipe on the screen to turn"),
        el("div", "footer-buttons", pauseButton, button("Restart", "", () => start())),
      ),
    ),
  );

  let board = new SnakeBoard();
  /** "ready" waits for the first turn. */
  let mode: "ready" | "running" | "paused" | "over" = "ready";
  let bestBefore = 0;
  let result: HTMLElement | null = null;
  let timer = 0;

  const square = ({ col, row }: Cell, inset: number): void => {
    context.fillRect(EDGE + col * CELL + inset, EDGE + row * CELL + inset, CELL - inset * 2, CELL - inset * 2);
  };

  const caption = (title: string, detail: string): void => {
    context.fillStyle = INK;
    context.fillRect(EDGE, WIDTH * 0.2, WIDTH - EDGE * 2, 74);
    context.fillStyle = SCREEN;
    context.textAlign = "center";
    context.font = '800 26px "Courier New", monospace';
    context.fillText(title, WIDTH / 2, WIDTH * 0.2 + 34);
    context.font = '700 15px "Courier New", monospace';
    context.fillText(detail, WIDTH / 2, WIDTH * 0.2 + 58);
  };

  const draw = (): void => {
    context.fillStyle = INK;
    context.fillRect(0, 0, WIDTH, WIDTH);
    context.fillStyle = SCREEN;
    context.fillRect(EDGE, EDGE, WIDTH - EDGE * 2, WIDTH - EDGE * 2);
    context.fillStyle = GRID;
    for (let row = 0; row < SIZE; row++) for (let col = 0; col < SIZE; col++) square({ col, row }, 1.5);

    context.fillStyle = INK;
    const { body, food } = board;
    body.forEach((cell, i) => {
      square(cell, i === 0 ? 0.5 : 2);
      const next = body[i + 1];
      if (!next) return;
      // Fill the gap to the next piece, so the body reads as one line even where it lies beside itself
      square({ col: (cell.col + next.col) / 2, row: (cell.row + next.row) / 2 }, 2);
    });
    const [head] = body;
    const x = EDGE + (head.col + 0.5) * CELL;
    const y = EDGE + (head.row + 0.5) * CELL;
    context.fillStyle = SCREEN;
    const upright = board.heading === "up" || board.heading === "down";
    const forward = board.heading === "up" || board.heading === "left" ? -3 : 3;
    for (const side of [-5, 5]) context.fillRect(x + (upright ? side : forward) - 2.5, y + (upright ? forward : side) - 2.5, 5, 5);

    context.fillStyle = INK;
    if (food) {
      const pixel = 3;
      const inset = (CELL - APPLE.length * pixel) / 2;
      APPLE.forEach((line, r) =>
        [...line].forEach((mark, c) => {
          if (mark === "#") context.fillRect(EDGE + food.col * CELL + inset + c * pixel, EDGE + food.row * CELL + inset + r * pixel, pixel, pixel);
        }),
      );
    }

    const touch = document.body.classList.contains("touch");
    if (mode === "ready") caption("READY?", touch ? "Swipe to start" : "Press an arrow key");
    if (mode === "paused") caption("PAUSED", touch ? "Swipe to go on" : "Space to go on");
  };

  const setMode = (next: typeof mode): void => {
    mode = next;
    clearTimeout(timer);
    if (mode === "running") timer = window.setTimeout(advance, board.pace);
    pauseButton.textContent = mode === "paused" ? "Resume" : "Pause";
    pauseButton.disabled = mode === "ready" || mode === "over";
    draw();
  };

  const showScore = (): void => {
    scores.set("Score", board.eaten);
    scores.set("Best", recordBest("classic-snake", board.eaten));
  };

  const start = (): void => {
    result?.remove();
    result = null;
    bestBefore = load("best:classic-snake", 0);
    board = new SnakeBoard();
    showScore();
    setMode("ready");
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
  };

  const advance = (): void => {
    const outcome = board.step();
    if (outcome === "ate") sound.play("munch", board.eaten % 6);
    if (outcome === "ate" || outcome === "full") showScore();
    if (outcome === "moved" || outcome === "ate") return setMode("running");
    setMode("over");
    const isBest = board.eaten > bestBefore;
    sound.play(isBest || outcome === "full" ? "win" : "lose");
    const apples = `${board.eaten} ${board.eaten === 1 ? "apple" : "apples"}`;
    result = resultCard(outcome === "full" ? "You filled the board!" : "Game over!", `${isBest ? "New best" : "You ate"}: ${apples}.`, start);
    stage.append(result);
  };

  const togglePause = (): void => {
    if (mode === "running") setMode("paused");
    else if (mode === "paused") setMode("running");
    pauseButton.blur();
  };

  const turn = (direction: Direction): void => {
    if (mode === "over") return;
    board.turn(direction);
    if (mode !== "running") setMode("running");
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "Space" && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      if (!event.repeat) togglePause();
      return;
    }
    const direction = KEYS[event.code];
    if (!direction) return;
    event.preventDefault();
    if (!event.repeat) turn(direction);
  };
  const onAway = (): void => {
    if (mode === "running") setMode("paused");
  };
  window.addEventListener("keydown", onKey);
  window.addEventListener("blur", onAway);
  document.addEventListener("visibilitychange", onAway);

  let from: { x: number; y: number } | null = null;
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    from = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!from) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_DISTANCE) return;
    from = { x: event.clientX, y: event.clientY }; // one long drag can make several turns
    turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
  });
  for (const type of ["pointerup", "pointercancel"] as const) canvas.addEventListener(type, () => (from = null));

  start();
  return () => {
    clearTimeout(timer);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("blur", onAway);
    document.removeEventListener("visibilitychange", onAway);
  };
}
