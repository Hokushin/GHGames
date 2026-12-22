/** What a town's game module exports. */
export interface GameModule {
  /** Builds the game inside `root` and returns a function that stops it and removes its listeners. */
  mount(root: HTMLElement): () => void;
}
