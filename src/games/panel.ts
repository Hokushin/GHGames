import { button, el } from "../dom";
import { load, save } from "../storage";

/** A row of named numbers above a game, e.g. score and best. */
export class ScoreBar {
  readonly root = el("div", "scores");
  private readonly values = new Map<string, HTMLElement>();

  constructor(...names: string[]) {
    for (const name of names) {
      const value = el("strong", "", "0");
      this.values.set(name, value);
      this.root.append(el("div", "", el("span", "", name), value));
    }
  }

  set(name: string, value: number | string): void {
    this.values.get(name)!.textContent = typeof value === "number" ? value.toLocaleString() : value;
  }
}

/** Stores `score` if it beats the saved best, and returns the best. */
export function recordBest(gameId: string, score: number): number {
  const best = load(`best:${gameId}`, 0);
  if (score <= best) return best;
  save(`best:${gameId}`, score);
  return score;
}

/** Covers the board with the outcome and a play-again button. Returns the element to remove. */
export function resultCard(title: string, detail: string, again: () => void): HTMLElement {
  const replay = button("Play again", "primary", again);
  const card = el("div", "result", el("h3", "", title), el("p", "", detail), replay);
  card.setAttribute("role", "status");
  setTimeout(() => replay.focus({ preventScroll: true }), 400); // late enough not to swallow a game key
  return card;
}

/** A canvas drawn in fixed logical units that stays sharp on high-density screens. */
export function gameCanvas(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = el("canvas", "board");
  const density = Math.max(2, Math.ceil(window.devicePixelRatio));
  canvas.width = width * density;
  canvas.height = height * density;
  canvas.style.aspectRatio = `${width} / ${height}`;
  const context = canvas.getContext("2d")!;
  context.scale(density, density);
  return { canvas, context };
}

/** Pointer position in a game canvas's logical units. */
export function pointerIn(canvas: HTMLCanvasElement, event: PointerEvent, width: number): { x: number; y: number } {
  const bounds = canvas.getBoundingClientRect();
  const scale = width / bounds.width;
  return { x: (event.clientX - bounds.left) * scale, y: (event.clientY - bounds.top) * scale };
}

/** A row of choices of which one is active. */
export class Choices<T extends string> {
  readonly root = el("div", "look-switch");
  private readonly buttons = new Map<T, HTMLButtonElement>();

  constructor(label: string, options: readonly (readonly [id: T, text: string])[], onPick: (id: T) => void) {
    this.root.setAttribute("role", "group");
    this.root.setAttribute("aria-label", label);
    for (const [id, text] of options) {
      const option = button(text, "", () => onPick(id));
      option.addEventListener("mousedown", (event) => event.preventDefault()); // keeps the keyboard with the board
      this.buttons.set(id, option);
      this.root.append(option);
    }
  }

  show(active: T): void {
    for (const [id, option] of this.buttons) option.setAttribute("aria-pressed", String(id === active));
  }
}

export function clockText(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** Counts seconds of play. Stands still while the page is hidden. */
export class Stopwatch {
  seconds = 0;
  running = false;
  private readonly timer: number;

  constructor(onTick: (seconds: number) => void) {
    this.timer = window.setInterval(() => {
      if (!this.running || document.hidden) return;
      this.seconds++;
      onTick(this.seconds);
    }, 1000);
  }

  stop(): void {
    clearInterval(this.timer);
  }
}

/** Saves `seconds` if it beats the fastest time so far. Returns whether it did. */
export function recordFastest(key: string, seconds: number): boolean {
  const fastest = load<number | null>(`fastest:${key}`, null);
  if (fastest !== null && fastest <= seconds) return false;
  save(`fastest:${key}`, seconds);
  return true;
}

export function fastestText(key: string): string {
  const fastest = load<number | null>(`fastest:${key}`, null);
  return fastest === null ? "–" : clockText(fastest);
}
