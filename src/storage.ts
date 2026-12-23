const PREFIX = "island:";

/** Two games were renamed. Moves anything saved under their old keys, so scores and unfinished games carry over. */
const RENAMED_KEYS = [
  ["best:wordle", "best:word-guess"],
  ["wordle:stats", "word-guess:stats"],
  ["wordle:game", "word-guess:game"],
  ["wordle:recent", "word-guess:recent"],
  ["best:block-blast", "best:block-puzzle"],
] as const;

try {
  for (const [from, to] of RENAMED_KEYS) {
    const saved = localStorage.getItem(PREFIX + from);
    if (saved === null) continue;
    if (localStorage.getItem(PREFIX + to) === null) localStorage.setItem(PREFIX + to, saved);
    localStorage.removeItem(PREFIX + from);
  }
} catch {
  // Storage is unavailable, so there is nothing to move.
}

/** Saved data, or `fallback` when there is none or storage is unavailable. */
export function load<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(PREFIX + key);
    return saved === null ? fallback : (JSON.parse(saved) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Private browsing or full storage: the game still works, it just won't remember.
  }
}
