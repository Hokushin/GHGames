import type { GameModule } from "../games/types";
import type { TownBuilder } from "./builder";
import { buildBlockTown, buildFruitTown, buildWordTown } from "./themes";

export interface Town {
  /** Position on the ring, 0 to SLOT_COUNT - 1. The player starts facing slot 4. */
  slot: number;
  name: string;
  /** Also the key under which best scores and unfinished games are saved. */
  gameId: string;
  gameTitle: string;
  help: string;
  /** Label and arch colors. */
  color: string;
  textColor: string;
  /** Plaza paving, as RGB bytes. */
  ground: readonly [number, number, number];
  build: (town: TownBuilder) => void;
  loadGame: () => Promise<GameModule>;
}

/** Every slot without an entry here becomes an empty plot. See README.md for how to add a town. */
export const TOWNS: readonly Town[] = [
  {
    slot: 3,
    name: "Fruit Town",
    gameId: "fruit-merge",
    gameTitle: "Fruit Merge",
    help: "Drop fruit or dinosaurs into the box. Two alike merge into a bigger one. Don't let them pile over the line!",
    color: "#ff6b81",
    textColor: "#ffffff",
    ground: [255, 205, 178],
    build: buildFruitTown,
    loadGame: () => import("../games/fruit-merge"),
  },
  {
    slot: 4,
    name: "Wordle Town",
    gameId: "wordle",
    gameTitle: "Wordle",
    help: "Guess the five-letter word in six tries. Green: right spot. Yellow: in the word, wrong spot.",
    color: "#4f9d4a",
    textColor: "#ffffff",
    ground: [205, 214, 200],
    build: buildWordTown,
    loadGame: () => import("../games/wordle"),
  },
  {
    slot: 5,
    name: "Block Town",
    gameId: "block-blast",
    gameTitle: "Block Blast",
    help: "Drag the pieces onto the board. Fill a row or column to clear it. Clear on every move for a combo.",
    color: "#4a6cf7",
    textColor: "#ffffff",
    ground: [186, 196, 232],
    build: buildBlockTown,
    loadGame: () => import("../games/block-blast"),
  },
];
