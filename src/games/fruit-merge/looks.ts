import { el } from "../../dom";
import { DINOSAURS } from "./dinosaurs";
import { RADII } from "./logic";

export type LookId = "fruit" | "dinosaurs";

export interface Look {
  id: LookId;
  label: string;
  /** What is being dropped, for the game's messages. */
  noun: string;
  /** One per size, smallest first. */
  pieces: readonly Piece[];
}

interface Piece {
  /** Ball colors, light then dark. */
  ball: readonly [string, string];
  /** Draws on top of the ball, in a circle of radius 1 around the origin. */
  draw: (pen: CanvasRenderingContext2D) => void;
}

const SPRITE_SCALE = 2;

const emoji = (symbol: string, light: string, dark: string): Piece => ({
  ball: [light, dark],
  draw(pen) {
    // Text this small needs a normal font size, so scale down instead.
    pen.scale(0.01, 0.01);
    pen.font = '120px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillStyle = "#000000";
    pen.fillText(symbol, 0, 8);
  },
});

export const LOOKS: readonly Look[] = [
  {
    id: "fruit",
    label: "Fruit",
    noun: "fruit",
    pieces: [
      emoji("🍒", "#ff8d9b", "#e23b53"),
      emoji("🍓", "#ff9a8a", "#f0483e"),
      emoji("🍇", "#cfa3ff", "#8e4fd6"),
      emoji("🍋", "#fff3a0", "#f2cc2e"),
      emoji("🍊", "#ffcb85", "#f78f1e"),
      emoji("🍎", "#ff9088", "#d92c2c"),
      emoji("🍐", "#e6f59a", "#a9c934"),
      emoji("🍑", "#ffd3c2", "#f7977f"),
      emoji("🍍", "#ffe794", "#e3a81f"),
      emoji("🍈", "#dcf7b8", "#8ecb5c"),
      emoji("🍉", "#a8eb9b", "#3c9c48"),
    ],
  },
  { id: "dinosaurs", label: "Dinosaurs", noun: "dinosaurs", pieces: DINOSAURS },
];

/** Pre-draws every piece of a look, since drawing them from scratch each frame would be slow. */
export function makeSprites(look: Look): HTMLCanvasElement[] {
  return look.pieces.map(({ ball: [light, dark], draw }, level) => {
    const radius = RADII[level] * SPRITE_SCALE;
    const canvas = el("canvas");
    canvas.width = canvas.height = radius * 2;
    const pen = canvas.getContext("2d")!;
    const shade = pen.createRadialGradient(radius * 0.7, radius * 0.6, radius * 0.1, radius, radius, radius);
    shade.addColorStop(0, light);
    shade.addColorStop(1, dark);
    pen.fillStyle = shade;
    pen.beginPath();
    pen.arc(radius, radius, radius, 0, Math.PI * 2);
    pen.fill();
    pen.translate(radius, radius);
    pen.scale(radius, radius);
    draw(pen);
    return canvas;
  });
}
