import type { GameModule } from "../games/types";
import type { TownBuilder } from "./builder";
import { buildMineTown, buildNumberTown, buildSnakeTown, buildSudokuTown } from "./more-themes";
import { buildRetroTown } from "./retro-theme";
import { buildBlockTown, buildFruitTown, buildWordTown } from "./themes";

export interface Town {
  /** Position on the ring, 0 to SLOT_COUNT - 1. The player starts facing slot 4. */
  slot: number;
  name: string;
  /** Also the key under which best scores and unfinished games are saved. */
  gameId: string;
  gameTitle: string;
  help: string;
  /** Symbol on the minimap. */
  badge: string;
  /** What the saved best counts, shown at the portal. "Best" unless given. */
  bestLabel?: string;
  /** Gives the game a wider window. */
  wide?: boolean;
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
    badge: "🍓",
    color: "#ff6b81",
    textColor: "#ffffff",
    ground: [255, 205, 178],
    build: buildFruitTown,
    loadGame: () => import("../games/fruit-merge"),
  },
  {
    slot: 4,
    name: "Word Town",
    gameId: "word-guess",
    gameTitle: "Word Guess",
    help: "Guess the five-letter word in six tries. Green: right spot. Yellow: in the word, wrong spot.",
    badge: "🔤",
    bestLabel: "Best streak",
    color: "#4f9d4a",
    textColor: "#ffffff",
    ground: [205, 214, 200],
    build: buildWordTown,
    loadGame: () => import("../games/word-guess"),
  },
  {
    slot: 5,
    name: "Block Town",
    gameId: "block-puzzle",
    gameTitle: "Block Puzzle",
    help: "Drag the pieces onto the board. Fill a row or column to clear it. Clear on every move for a combo.",
    badge: "🧱",
    color: "#4a6cf7",
    textColor: "#ffffff",
    ground: [186, 196, 232],
    build: buildBlockTown,
    loadGame: () => import("../games/block-puzzle"),
  },
  {
    slot: 2,
    name: "2048 Town",
    gameId: "2048",
    gameTitle: "2048",
    help: "Slide the tiles. Two of the same number merge into one. Can you make 2048?",
    badge: "🔢",
    color: "#e8a33d",
    textColor: "#3d2a08",
    ground: [240, 222, 190],
    build: buildNumberTown,
    loadGame: () => import("../games/twenty48"),
  },
  {
    slot: 6,
    name: "Mine Town",
    gameId: "minesweeper",
    gameTitle: "Minesweeper",
    help: "Open every safe square. A number tells how many of the squares touching it hide a mine.",
    badge: "💣",
    bestLabel: "Wins",
    color: "#54626f",
    textColor: "#ffffff",
    ground: [204, 196, 184],
    build: buildMineTown,
    loadGame: () => import("../games/minesweeper"),
  },
  {
    slot: 1,
    name: "Sudoku Town",
    gameId: "sudoku",
    gameTitle: "Sudoku",
    help: "Fill in 1 to 9 so that no row, column or 3×3 box has the same number twice.",
    badge: "✏️",
    bestLabel: "Solved",
    color: "#c8443c",
    textColor: "#fff6e6",
    ground: [226, 220, 208],
    build: buildSudokuTown,
    loadGame: () => import("../games/sudoku"),
  },
  {
    slot: 7,
    name: "Snake Town",
    gameId: "snake",
    gameTitle: "Snake Arena",
    help: "Eat to grow. Make the others run into you, and don't run into them or the edge!",
    badge: "🐍",
    bestLabel: "Longest",
    wide: true,
    color: "#12877a",
    textColor: "#ffffff",
    ground: [190, 214, 170],
    build: buildSnakeTown,
    loadGame: () => import("../games/snake"),
  },
  {
    slot: 0,
    name: "Retro Town",
    gameId: "classic-snake",
    gameTitle: "Classic Snake",
    help: "Eat apples to grow. The garden has no walls, but don't run into another snake or your own tail!",
    badge: "🕹️",
    wide: true,
    color: "#7b4fd6",
    textColor: "#ffffff",
    ground: [214, 204, 232],
    build: buildRetroTown,
    loadGame: () => import("../games/classic-snake"),
  },
];
