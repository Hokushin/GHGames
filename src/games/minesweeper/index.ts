import { button, el } from "../../dom";
import { sound } from "../../sound";
import { load, save } from "../../storage";
import { Choices, clockText, fastestText, recordBest, recordFastest, resultCard, ScoreBar, Stopwatch } from "../panel";
import { Minefield, type SavedField } from "./logic";

const LEVELS = {
  easy: { label: "Easy", size: 8, mines: 9 },
  medium: { label: "Medium", size: 10, mines: 17 },
  hard: { label: "Hard", size: 12, mines: 29 },
} as const;
type Level = keyof typeof LEVELS;
const HOLD_MS = 330;

interface Saved {
  level: Level;
  field: SavedField;
  seconds: number;
}

export function mount(root: HTMLElement): () => void {
  let level: Level = "easy";
  let field = new Minefield(LEVELS.easy);
  let flagging = false;
  let result: HTMLElement | null = null;
  let holdTimer = 0;

  const levels = new Choices<Level>("Difficulty", (Object.keys(LEVELS) as Level[]).map((id) => [id, LEVELS[id].label]), (id) => {
    sound.play("tap");
    level = id;
    start(null);
  });
  const scores = new ScoreBar("Mines left", "Time", "Fastest");
  const grid = el("div", "mines square");
  grid.setAttribute("aria-label", "Minefield");
  const stage = el("div", "stage", grid);
  const flagMode = button("Flag mode: off", "", () => setFlagging(!flagging));
  flagMode.addEventListener("mousedown", (event) => event.preventDefault());
  root.append(
    el(
      "div",
      "canvas-game",
      levels.root,
      scores.root,
      stage,
      el("div", "game-footer", flagMode, button("New game", "", () => start(null))),
      el("p", "tip keys-only", "Right-click or F to flag. Arrow keys and Enter work too."),
      el("p", "tip touch-only", "Tap to dig. Press and hold to flag."),
    ),
  );
  const watch = new Stopwatch((seconds) => {
    scores.set("Time", clockText(seconds));
    persist();
  });

  const setFlagging = (on: boolean): void => {
    flagging = on;
    flagMode.textContent = `Flag mode: ${on ? "on" : "off"}`;
    flagMode.setAttribute("aria-pressed", String(on));
  };

  const persist = (): void => {
    const { size, mines, cells, state } = field;
    save("mines:game", state === "playing" ? { level, field: { size, mines, cells, state }, seconds: watch.seconds } : null);
  };

  const cellAt = (index: number): HTMLButtonElement => grid.children[index] as HTMLButtonElement;

  const paint = (): void => {
    const over = field.state === "lost" || field.state === "won";
    field.cells.forEach((cell, i) => {
      const element = cellAt(i);
      const mine = over && cell.mine;
      const wrong = over && cell.flag && !cell.mine;
      element.dataset.look = cell.open ? (cell.mine ? "blast" : "open") : cell.flag ? "flag" : mine ? "mine" : "";
      element.dataset.near = cell.open && !cell.mine && cell.near > 0 ? String(cell.near) : "";
      element.textContent = wrong ? "✕" : cell.flag ? "🚩" : mine || (cell.open && cell.mine) ? "💣" : cell.open && cell.near ? String(cell.near) : "";
      element.setAttribute(
        "aria-label",
        `Row ${Math.floor(i / field.size) + 1}, column ${(i % field.size) + 1}: ${cell.flag ? "flag" : cell.open ? cell.near || "empty" : "hidden"}`,
      );
    });
    scores.set("Mines left", field.mines - field.flags);
    scores.set("Time", clockText(watch.seconds));
    scores.set("Fastest", fastestText(`mines-${level}`));
  };

  const start = (saved: Saved | null): void => {
    result?.remove();
    result = null;
    if (saved) level = saved.level;
    save("mines:level", level);
    levels.show(level);
    field = new Minefield(saved?.field ?? LEVELS[level]);
    watch.seconds = saved?.seconds ?? 0;
    watch.running = field.state === "playing";
    setFlagging(false);
    grid.style.setProperty("--size", String(field.size));
    grid.replaceChildren(
      ...field.cells.map((_, i) => {
        const cell = el("button");
        cell.type = "button";
        cell.tabIndex = i === 0 ? 0 : -1; // arrow keys move between cells
        return cell;
      }),
    );
    persist();
    paint();
  };

  const flag = (index: number): void => {
    if (!field.toggleFlag(index)) return;
    sound.play(field.cells[index].flag ? "flag" : "erase");
    persist();
    paint();
  };

  const dig = (index: number): void => {
    const opened = field.dig(index);
    if (opened === 0) return;
    watch.running = field.state === "playing";
    persist();
    paint();
    if (field.state === "playing") return sound.play(opened > 4 ? "sweep" : "dig");
    const won = field.state === "won";
    sound.play(won ? "win" : "boom");
    if (won) recordBest("minesweeper", load("best:minesweeper", 0) + 1);
    const fastest = won && recordFastest(`mines-${level}`, watch.seconds);
    scores.set("Fastest", fastestText(`mines-${level}`));
    result = resultCard(
      won ? "Field cleared!" : "Boom!",
      won ? `${fastest ? "New fastest time" : "Your time"}: ${clockText(watch.seconds)}.` : "That one was a mine.",
      () => start(null),
    );
    // Shown after a moment, so the player sees what happened on the board.
    window.setTimeout(() => result && stage.append(result), won ? 300 : 900);
  };

  const act = (index: number): void => {
    // Flag mode never blocks opening around a number that is already showing.
    if (flagging && !field.cells[index].open) flag(index);
    else dig(index);
  };

  const indexOf = (target: EventTarget | null): number => Array.prototype.indexOf.call(grid.children, target);

  let held = false;
  grid.addEventListener("pointerdown", (event) => {
    const index = indexOf(event.target);
    held = false;
    clearTimeout(holdTimer);
    if (index < 0 || event.pointerType === "mouse") return;
    holdTimer = window.setTimeout(() => {
      held = true;
      flag(index);
      navigator.vibrate?.(25);
    }, HOLD_MS);
  });
  for (const type of ["pointerup", "pointercancel", "pointerleave"] as const) {
    grid.addEventListener(type, () => clearTimeout(holdTimer));
  }
  grid.addEventListener("click", (event) => {
    const index = indexOf(event.target);
    if (index >= 0 && !held) act(index);
    held = false;
  });
  grid.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    const index = indexOf(event.target);
    // Phones also send this for a long press, which has been handled above.
    if (index >= 0 && (event as PointerEvent).pointerType !== "touch") flag(index);
  });
  grid.addEventListener("keydown", (event) => {
    const index = indexOf(event.target);
    if (index < 0) return;
    if (event.code === "KeyF") return flag(index);
    const { size } = field;
    const col = index % size;
    const steps: Record<string, number> = {
      ArrowUp: index >= size ? -size : 0,
      ArrowDown: index < size * (size - 1) ? size : 0,
      ArrowLeft: col > 0 ? -1 : 0,
      ArrowRight: col < size - 1 ? 1 : 0,
    };
    if (!(event.key in steps)) return;
    event.preventDefault();
    const next = cellAt(index + steps[event.key]);
    cellAt(index).tabIndex = -1;
    next.tabIndex = 0;
    next.focus();
  });

  level = load<Level>("mines:level", "easy");
  start(load<Saved | null>("mines:game", null));
  return () => {
    clearTimeout(holdTimer);
    persist();
    watch.stop();
  };
}
