const PREFIX = "island:";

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
