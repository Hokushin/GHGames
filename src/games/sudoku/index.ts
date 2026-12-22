import { button, el } from "../../dom";
import { sound } from "../../sound";
import { load, save } from "../../storage";
import { Choices, clockText, fastestText, recordBest, recordFastest, resultCard, ScoreBar, Stopwatch } from "../panel";
import { makePuzzle, PEERS, type Grid } from "./logic";

const LEVELS = { easy: ["Easy", 42], medium: ["Medium", 34], hard: ["Hard", 28] } as const;
type Level = keyof typeof LEVELS;

interface Saved {
  level: Level;
  given: Grid;
  solution: Grid;
  entries: Grid;
  /** Penciled digits per cell, as bits. */
  notes: number[];
  mistakes: number;
  seconds: number;
}

function newGame(level: Level): Saved {
  const { given, solution } = makePuzzle(LEVELS[level][1]);
  return { level, given, solution, entries: [...given], notes: new Array<number>(81).fill(0), mistakes: 0, seconds: 0 };
}

export function mount(root: HTMLElement): () => void {
  let game: Saved;
  let selected = 40;
  let penciling = false;
  let result: HTMLElement | null = null;

  const levels = new Choices<Level>("Difficulty", (Object.keys(LEVELS) as Level[]).map((id) => [id, LEVELS[id][0]]), (id) => {
    sound.play("tap");
    start(newGame(id));
  });
  const scores = new ScoreBar("Mistakes", "Time", "Fastest");
  const cells = Array.from({ length: 81 }, (_, i) => {
    const cell = button("", "", () => select(i));
    cell.tabIndex = -1;
    return cell;
  });
  const grid = el("div", "sudoku square", ...cells);
  grid.setAttribute("aria-label", "Sudoku grid");
  const stage = el("div", "stage", grid);
  const keep = (key: HTMLButtonElement): HTMLButtonElement => {
    key.addEventListener("mousedown", (event) => event.preventDefault()); // keeps the keyboard with the grid
    return key;
  };
  const digits = Array.from({ length: 9 }, (_, i) => keep(button(String(i + 1), "", () => enter(i + 1))));
  const pencil = keep(button("Notes: off", "", () => setPenciling(!penciling)));
  root.append(
    el(
      "div",
      "canvas-game",
      levels.root,
      scores.root,
      stage,
      el("div", "digits", ...digits),
      el("div", "game-footer", pencil, keep(button("Erase", "", () => enter(0))), button("New game", "", () => start(newGame(game.level)))),
      el("p", "tip keys-only", "Type 1–9, arrow keys to move, N for notes, Backspace to erase."),
    ),
  );
  const watch = new Stopwatch((seconds) => {
    game.seconds = seconds;
    scores.set("Time", clockText(seconds));
    persist();
  });

  const solved = (): boolean => game.entries.every((digit, i) => digit === game.solution[i]);
  const persist = (): void => save("sudoku:game", solved() ? null : game);

  const setPenciling = (on: boolean): void => {
    penciling = on;
    pencil.textContent = `Notes: ${on ? "on" : "off"}`;
    pencil.setAttribute("aria-pressed", String(on));
  };

  const paint = (): void => {
    const { given, solution, entries, notes } = game;
    const chosen = entries[selected];
    cells.forEach((cell, i) => {
      const digit = entries[i];
      cell.className = [
        given[i] ? "given" : "",
        digit && digit !== solution[i] ? "wrong" : "",
        i === selected ? "selected" : digit && digit === chosen ? "same" : PEERS[selected].includes(i) ? "peer" : "",
      ].join(" ");
      cell.setAttribute("aria-label", `Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}: ${digit || "empty"}`);
      if (digit || !notes[i]) return cell.replaceChildren(digit ? String(digit) : "");
      cell.replaceChildren(
        el("small", "", ...Array.from({ length: 9 }, (_, n) => el("span", "", notes[i] & (1 << (n + 1)) ? String(n + 1) : ""))),
      );
    });
    digits.forEach((key, i) => {
      key.disabled = entries.filter((digit, at) => digit === i + 1 && digit === solution[at]).length === 9;
    });
    scores.set("Mistakes", game.mistakes);
    scores.set("Time", clockText(game.seconds));
    scores.set("Fastest", fastestText(`sudoku-${game.level}`));
  };

  const start = (next: Saved): void => {
    result?.remove();
    result = null;
    game = next;
    levels.show(game.level);
    selected = game.entries.indexOf(0);
    watch.seconds = game.seconds;
    watch.running = true;
    setPenciling(false);
    persist();
    paint();
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
  };

  const select = (index: number): void => {
    selected = index;
    paint();
  };

  const enter = (digit: number): void => {
    const { given, solution, entries, notes } = game;
    if (result || given[selected]) return;
    // A digit that is already right stays put, so a slip of the finger cannot undo it.
    if (entries[selected] === solution[selected]) return;
    if (digit === 0) {
      if (!entries[selected] && !notes[selected]) return;
      entries[selected] = 0;
      notes[selected] = 0;
      sound.play("erase");
    } else if (penciling) {
      if (entries[selected]) return;
      notes[selected] ^= 1 << digit;
      sound.play("type");
    } else {
      if (entries[selected] === digit) return;
      entries[selected] = digit;
      notes[selected] = 0;
      if (digit !== solution[selected]) {
        game.mistakes++;
        sound.play("refuse");
      } else {
        for (const peer of PEERS[selected]) notes[peer] &= ~(1 << digit);
        const all = entries.filter((each, i) => each === digit && each === solution[i]).length === 9;
        sound.play(all ? "clear" : "correct", all ? 1 : 0);
      }
    }
    persist();
    paint();
    if (solved()) finish();
  };

  const finish = (): void => {
    watch.running = false;
    recordBest("sudoku", load("best:sudoku", 0) + 1);
    const fastest = recordFastest(`sudoku-${game.level}`, game.seconds);
    scores.set("Fastest", fastestText(`sudoku-${game.level}`));
    sound.play("win");
    const slips = game.mistakes === 0 ? "No mistakes!" : `${game.mistakes} ${game.mistakes === 1 ? "mistake" : "mistakes"}.`;
    result = resultCard("Solved!", `${fastest ? "New fastest time" : "Your time"}: ${clockText(game.seconds)}. ${slips}`, () =>
      start(newGame(game.level)),
    );
    stage.append(result);
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey || result) return;
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(event.code)?.[1];
    const steps: Record<string, number> = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 };
    if (digit) enter(Number(digit));
    else if (event.key === "Backspace" || event.key === "Delete") enter(0);
    else if (event.code === "KeyN") setPenciling(!penciling);
    else if (event.key in steps) {
      event.preventDefault();
      const next = selected + steps[event.key];
      const wraps = Math.abs(steps[event.key]) === 1 && Math.floor(next / 9) !== Math.floor(selected / 9);
      if (next >= 0 && next < 81 && !wraps) select(next);
    }
  };
  window.addEventListener("keydown", onKey);

  start(load<Saved | null>("sudoku:game", null) ?? newGame("easy"));
  return () => {
    window.removeEventListener("keydown", onKey);
    persist();
    watch.stop();
  };
}
