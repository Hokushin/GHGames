import { button, el } from "../../dom";
import { sound } from "../../sound";
import { load, save } from "../../storage";
import { recordBest, resultCard, ScoreBar } from "../panel";
import { Board2048, GOAL, SIZE, type Direction, type Tile } from "./logic";

const SLIDE_MS = 110;
const SWIPE_DISTANCE = 26;
const KEYS: Record<string, Direction> = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
};

interface Saved {
  tiles: Tile[];
  score: number;
  /** Whether reaching 2048 has already been celebrated. */
  reached: boolean;
}

export function mount(root: HTMLElement): () => void {
  const scores = new ScoreBar("Score", "Best");
  const cells = Array.from({ length: SIZE * SIZE }, () => el("i"));
  const layer = el("div", "tiles");
  const grid = el("div", "board2048 square", ...cells, layer);
  const stage = el("div", "stage", grid);
  root.append(
    el(
      "div",
      "canvas-game",
      scores.root,
      stage,
      el(
        "div",
        "game-footer",
        el("span", "keys-only", "Arrow keys or WASD, or drag"),
        el("span", "touch-only", "Swipe to slide the tiles"),
        button("Restart", "", () => start(null)),
      ),
    ),
  );

  let board = new Board2048();
  let reached = false;
  let bestBefore = 0;
  let elements = new Map<number, HTMLElement>();
  let result: HTMLElement | null = null;
  let settle: (() => void) | null = null;
  let timer = 0;

  const place = (tile: Tile, element: HTMLElement): void => {
    element.style.translate = `${tile.col * 100}% ${tile.row * 100}%`;
  };
  const dress = (tile: Tile, element: HTMLElement): void => {
    element.dataset.value = String(Math.min(tile.value, 4096));
    element.firstElementChild!.textContent = String(tile.value);
    element.classList.toggle("long", tile.value > 999);
  };
  const add = (tile: Tile, fresh: boolean): void => {
    const element = el("div", fresh ? "tile fresh" : "tile", el("b"));
    place(tile, element);
    dress(tile, element);
    elements.set(tile.id, element);
    layer.append(element);
  };

  const refresh = (): void => {
    scores.set("Score", board.score);
    scores.set("Best", recordBest("2048", board.score));
    save("2048:game", board.over ? null : { tiles: board.tiles, score: board.score, reached });
  };

  const start = (saved: Saved | null): void => {
    clearTimeout(timer);
    settle = null;
    result?.remove();
    result = null;
    bestBefore = load("best:2048", 0);
    board = new Board2048(saved);
    reached = saved?.reached ?? false;
    elements = new Map();
    layer.replaceChildren();
    for (const tile of board.tiles) add(tile, true);
    refresh();
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
  };

  const finish = (): void => {
    if (board.over) {
      const isBest = board.score > bestBefore;
      sound.play(isBest ? "win" : "lose");
      result = resultCard(
        "No moves left!",
        `${isBest ? "New best" : "You scored"}: ${board.score.toLocaleString()}. Highest tile: ${board.highest}.`,
        () => start(null),
      );
      stage.append(result);
    } else if (board.highest >= GOAL && !reached) {
      reached = true;
      refresh();
      sound.play("win");
      result = resultCard("You made 2048!", "Keep going for an even bigger tile, or start over.", () => start(null));
      const onward = button("Keep going", "primary", () => {
        result?.remove();
        result = null;
      });
      result.lastElementChild!.before(onward, " ");
      stage.append(result);
    }
  };

  const slide = (direction: Direction): void => {
    if (result) return;
    settle?.(); // a quick player should not have to wait for the last move to finish
    const move = board.move(direction);
    if (!move) return;
    for (const tile of [...board.tiles, ...move.absorbed]) {
      const element = elements.get(tile.id);
      if (element) place(tile, element);
    }
    sound.play(move.grown.length > 0 ? "merge" : "slide", Math.log2(Math.max(2, move.points)) / 1.4);
    refresh();
    settle = () => {
      clearTimeout(timer);
      settle = null;
      for (const tile of move.absorbed) {
        elements.get(tile.id)?.remove();
        elements.delete(tile.id);
      }
      for (const tile of board.tiles) {
        const element = elements.get(tile.id);
        if (!element) continue;
        element.classList.remove("fresh", "grown");
        if (!move.grown.includes(tile.id)) continue;
        dress(tile, element);
        void element.offsetWidth; // restart the animation
        element.classList.add("grown");
      }
      add(move.spawned, true);
      finish();
    };
    timer = window.setTimeout(settle, SLIDE_MS);
  };

  const onKey = (event: KeyboardEvent): void => {
    const direction = KEYS[event.code];
    if (!direction || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    slide(direction);
  };
  window.addEventListener("keydown", onKey);

  let from: { x: number; y: number } | null = null;
  grid.addEventListener("pointerdown", (event) => {
    grid.setPointerCapture(event.pointerId);
    from = { x: event.clientX, y: event.clientY };
  });
  grid.addEventListener("pointermove", (event) => {
    if (!from) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_DISTANCE) return;
    from = null; // one slide per swipe
    slide(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
  });
  for (const type of ["pointerup", "pointercancel"] as const) grid.addEventListener(type, () => (from = null));

  start(load<Saved | null>("2048:game", null));
  return () => {
    clearTimeout(timer);
    window.removeEventListener("keydown", onKey);
  };
}
