import { button, el } from "../../dom";
import { sound } from "../../sound";
import { load, save } from "../../storage";
import { recordBest, resultCard, ScoreBar } from "../panel";
import { ANSWERS } from "./answers";
import { DICTIONARY } from "./dictionary";
import { letterMarks, MAX_GUESSES, scoreGuess, WORD_LENGTH } from "./logic";

const KEY_ROWS = ["qwertyuiop", "asdfghjkl", ">zxcvbnm<"];
const REVEAL_STEP_MS = 230;
const PRAISE = ["Genius!", "Magnificent!", "Impressive!", "Splendid!", "Great!", "Phew!"];
const RECENT_LIMIT = 100;

interface Saved {
  answer: string;
  guesses: string[];
}

export function mount(root: HTMLElement): () => void {
  const timers = new Set<number>();
  const later = (run: () => void, ms: number): void => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      run();
    }, ms);
    timers.add(id);
  };

  const scores = new ScoreBar("Played", "Won", "Streak", "Best streak");
  const message = el("div", "word-guess-message");
  message.setAttribute("role", "status");
  const board = el("div", "word-guess-board");
  const keyboard = el("div", "word-guess-keys");
  const stage = el("div", "stage", board);
  root.append(el("div", "word-guess", scores.root, message, stage, keyboard));

  const keys = new Map<string, HTMLButtonElement>();
  for (const row of KEY_ROWS) {
    const line = el("div");
    for (const symbol of row) {
      const key = button(symbol === ">" ? "Enter" : symbol === "<" ? "⌫" : symbol, symbol === ">" || symbol === "<" ? "wide" : "", () =>
        press(symbol === ">" ? "Enter" : symbol === "<" ? "Backspace" : symbol),
      );
      if (symbol === "<") key.setAttribute("aria-label", "Delete letter");
      key.addEventListener("mousedown", (event) => event.preventDefault()); // keep Enter from re-clicking this key
      keys.set(symbol, key);
      line.append(key);
    }
    keyboard.append(line);
  }

  let answer = "";
  let guesses: string[] = [];
  let typed = "";
  let busy = false;
  let finished = false;
  let result: HTMLElement | null = null;

  const showStats = (): void => {
    const stats = load("word-guess:stats", { played: 0, won: 0, streak: 0 });
    scores.set("Played", stats.played);
    scores.set("Won", stats.won);
    scores.set("Streak", stats.streak);
    scores.set("Best streak", load("best:word-guess", 0));
  };

  const say = (text: string): void => {
    message.textContent = text;
  };

  const tileAt = (row: number, col: number): HTMLElement => board.children[row].children[col] as HTMLElement;

  const paintRow = (row: number): void => {
    const marks = scoreGuess(guesses[row], answer);
    marks.forEach((mark, col) => {
      const tile = tileAt(row, col);
      tile.textContent = guesses[row][col];
      tile.dataset.mark = mark;
      tile.setAttribute("aria-label", `${guesses[row][col]} ${mark}`);
    });
  };

  const paintKeys = (): void => {
    const marks = letterMarks(guesses, answer);
    for (const [symbol, key] of keys) {
      const mark = marks.get(symbol);
      if (mark) key.dataset.mark = mark;
      else delete key.dataset.mark;
    }
  };

  const paintTyped = (): void => {
    if (guesses.length >= MAX_GUESSES) return;
    for (let col = 0; col < WORD_LENGTH; col++) {
      const tile = tileAt(guesses.length, col);
      tile.textContent = typed[col] ?? "";
      tile.classList.toggle("filled", col < typed.length);
    }
  };

  const start = (saved: Saved | null): void => {
    result?.remove();
    result = null;
    finished = false;
    busy = false;
    typed = "";
    guesses = saved?.guesses ?? [];
    answer = saved?.answer ?? pickAnswer();
    save("word-guess:game", { answer, guesses });
    board.replaceChildren(
      ...Array.from({ length: MAX_GUESSES }, () => el("div", "", ...Array.from({ length: WORD_LENGTH }, () => el("span")))),
    );
    guesses.forEach((_, row) => paintRow(row));
    paintKeys();
    say("");
    showStats();
  };

  const finish = (won: boolean): void => {
    showStats();
    sound.play(won ? "win" : "lose");
    result = resultCard(
      won ? PRAISE[guesses.length - 1] : "So close!",
      won ? `Solved in ${guesses.length} ${guesses.length === 1 ? "try" : "tries"}.` : `The word was ${answer.toUpperCase()}.`,
      () => start(null),
    );
    stage.append(result);
  };

  const submit = (): void => {
    if (typed.length < WORD_LENGTH || !DICTIONARY.has(typed)) {
      sound.play("refuse");
      say(typed.length < WORD_LENGTH ? "Not enough letters" : "Not in the word list");
      const row = board.children[guesses.length];
      row.classList.remove("shake");
      void (row as HTMLElement).offsetWidth; // restart the animation
      row.classList.add("shake");
      return;
    }
    const row = guesses.length;
    const won = typed === answer;
    guesses = [...guesses, typed];
    typed = "";
    say("");
    finished = won || guesses.length === MAX_GUESSES;
    // Saved before the reveal, so leaving mid-animation cannot lose or repeat a result.
    if (finished) {
      const stats = load("word-guess:stats", { played: 0, won: 0, streak: 0 });
      const streak = won ? stats.streak + 1 : 0;
      save("word-guess:stats", { played: stats.played + 1, won: stats.won + Number(won), streak });
      recordBest("word-guess", streak);
      save("word-guess:game", null);
    } else {
      save("word-guess:game", { answer, guesses });
    }

    busy = true;
    for (let col = 0; col < WORD_LENGTH; col++) {
      const tile = tileAt(row, col);
      tile.style.animationDelay = `${col * REVEAL_STEP_MS}ms`;
      tile.classList.add("flip");
    }
    scoreGuess(guesses[row], answer).forEach((mark, col) =>
      later(() => {
        tileAt(row, col).dataset.mark = mark;
        sound.play(mark, col);
      }, col * REVEAL_STEP_MS + 200),
    );
    later(() => {
      busy = false;
      paintRow(row);
      paintKeys();
      if (finished) finish(won);
    }, WORD_LENGTH * REVEAL_STEP_MS + 250);
  };

  const press = (key: string): void => {
    if (busy || finished) return;
    if (key === "Enter") return submit();
    if (key === "Backspace") typed = typed.slice(0, -1);
    else if (/^[a-z]$/i.test(key) && typed.length < WORD_LENGTH) typed += key.toLowerCase();
    else return;
    sound.play(key === "Backspace" ? "erase" : "type");
    say("");
    paintTyped();
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey || (event.repeat && event.key !== "Backspace")) return;
    // Let Enter work normally on a focused button such as Leave.
    if (event.key === "Enter" && event.target instanceof HTMLButtonElement) return;
    press(event.key);
  };
  window.addEventListener("keydown", onKey);
  start(load<Saved | null>("word-guess:game", null));

  return () => {
    window.removeEventListener("keydown", onKey);
    timers.forEach((id) => clearTimeout(id));
  };
}

/** A random answer that has not come up lately. */
function pickAnswer(): string {
  const recent = load<string[]>("word-guess:recent", []);
  const fresh = ANSWERS.filter((word) => !recent.includes(word));
  const answer = fresh[Math.floor(Math.random() * fresh.length)];
  save("word-guess:recent", [...recent, answer].slice(-RECENT_LIMIT));
  return answer;
}
