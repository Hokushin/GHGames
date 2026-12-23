import * as THREE from "three";
import type { Sculpt } from "../world/sculpt";
import type { TownBuilder } from "./builder";
import { DOOR } from "./parts";

const APPLE = ["...##.", "..#...", ".####.", "######", "######", ".####."];
const HEART = [".#.#.", "#####", "#####", ".###.", "..#.."];
const CAT = ["#...#", "##.##", "#####", "#.#.#", "#####"];
const SMILE = [".#.#.", ".#.#.", ".....", "#...#", ".###."];

/** Draws a pixel picture out of cubes, centered on a point and facing +Z. */
function pixels(sculpt: Sculpt, picture: readonly string[], color: number, size: number, x: number, y: number, z: number, depth = 0.12): void {
  picture.forEach((line, r) =>
    [...line].forEach((mark, c) => {
      if (mark !== "#") return;
      const across = x + (c - (line.length - 1) / 2) * size;
      const up = y + ((picture.length - 1) / 2 - r) * size;
      sculpt.box(color, [size * 0.94, size * 0.94, depth], across, up, z);
    }),
  );
}

function arcadeCabinet(sculpt: Sculpt, body: number, glow: number, picture: readonly string[]): void {
  const dark = 0x262a3d;
  sculpt
    .box(0x9a93a8, [4.4, 0.4, 4.2], 0, 0.18, 0)
    .box(dark, [3.4, 5.6, 3], 0, 3, -0.2)
    .box(dark, [3.4, 1.1, 1.1], 0, 2.75, 1.7)
    // Marquee
    .box(glow, [3.4, 1, 0.5], 0, 6.1, 1.5)
    .box(dark, [3.4, 0.5, 2.2], 0, 5.95, 0.5)
    // Screen
    .box(0x10131f, [3, 2.2, 0.2], 0, 4.5, 1.32);
  // Side panels, stepped like the outline of a real cabinet
  for (const x of [-1.9, 1.9]) {
    sculpt.box(body, [0.4, 6.8, 3.4], x, 3.5, -0.2).box(body, [0.4, 1.5, 1.5], x, 2.75, 1.75).box(body, [0.4, 1.4, 1], x, 6.2, 1.5);
  }
  pixels(sculpt, picture, glow, 0.36, 0, 4.5, 1.45);
  for (const x of [-1.1, -0.6, 0, 0.6, 1.1]) sculpt.box(0xffffff, [0.24, 0.24, 0.12], x, 6.1, 1.78);
  // Joystick and buttons
  sculpt
    .add(new THREE.CylinderGeometry(0.07, 0.07, 0.55, 8), 0xc9ced6, -0.9, 3.5, 1.75)
    .ball(0xf0424f, 0.24, -0.9, 3.85, 1.75);
  for (const [x, z, color] of [[0.2, 1.8, 0xffd23f], [0.75, 1.65, 0x4cc9f0], [1.25, 1.8, 0xf25fc0]]) {
    sculpt.add(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 14), color, x, 3.36, z);
  }
  sculpt.box(DOOR, [1.1, 1.9, 0.2], 0, 1.15, 1.32).ball(0xffd166, 0.08, 0.36, 1.1, 1.46);
}

export function buildRetroTown(town: TownBuilder): void {
  town.houses(2.8, (sculpt, i) =>
    arcadeCabinet(
      sculpt,
      [0x7b4fd6, 0xe0527e, 0x2f9fd0, 0x2f9fd0, 0xe0527e, 0x7b4fd6][i],
      [0xffd23f, 0x6fe3ff, 0xff8fc7, 0x9cf27c, 0xffd23f, 0x6fe3ff][i],
      [SMILE, HEART, CAT, CAT, SMILE, HEART][i],
    ),
  );

  // A giant handheld with a game of Snake on its screen. The screen sits high enough to show above the portal.
  const { sculpt } = town;
  sculpt.at(0, 0, -11.2);
  sculpt
    .box(0xa79fb8, [10, 0.7, 3], 0, 0.35, 0)
    .box(0xe8e3d6, [8.4, 12, 1.4], 0, 6.6, 0)
    .box(0x4b4a63, [7.2, 6.2, 0.3], 0, 8.9, 0.68)
    .box(0xb7cf6a, [6, 5.2, 0.2], 0, 8.9, 0.82)
    .box(0xf0424f, [0.26, 0.26, 0.2], -3.3, 8.9, 0.8)
    .box(0x3a3950, [2, 0.65, 0.4], -2.3, 3.9, 0.75)
    .box(0x3a3950, [0.65, 2, 0.4], -2.3, 3.9, 0.75);
  for (const [x, y] of [[1.5, 3.5], [3, 4.2]]) {
    sculpt.add(new THREE.CylinderGeometry(0.58, 0.58, 0.4, 24), 0xc23a78, x, y, 0.8, { rotation: [Math.PI / 2, 0, 0] });
  }
  const snake = [
    "............",
    ".########...",
    "........#...",
    "...######...",
    "...#........",
    "...#######..",
    "............",
  ];
  pixels(sculpt, snake, 0x24331a, 0.46, 0, 8.75, 0.95, 0.16);
  pixels(sculpt, APPLE, 0xd8343f, 0.17, 2.2, 10.5, 0.95, 0.16);
  for (const x of [-3, 0, 3]) town.solid(x, -11.2, 1.8);

  // A block snake crawling out toward an apple, on either side of the entrance
  sculpt.at(0, 0, 0);
  [[-7.6, 8.4], [-7.6, 9.4], [-6.6, 9.4], [-6.6, 10.4]].forEach(([x, z], i) => {
    const size = i === 3 ? 1.08 : 0.94;
    sculpt.box(i % 2 ? 0x57b94f : 0x46a344, [size, size, size], x, size / 2, z);
    town.solid(x, z, 0.65);
  });
  for (const x of [-0.24, 0.24]) sculpt.box(0xffffff, [0.24, 0.24, 0.1], -6.6 + x, 0.75, 10.95).box(0x1c2230, [0.12, 0.14, 0.1], -6.6 + x, 0.75, 10.99);
  pixels(sculpt, APPLE.slice(2), 0xe5383b, 0.3, 6.7, 0.6, 10.4, 0.9);
  sculpt.box(0x6f4a2a, [0.28, 0.3, 0.3], 6.7, 1.3, 10.4).box(0x58b04f, [0.55, 0.28, 0.3], 7.1, 1.55, 10.4);
  town.solid(6.7, 10.4, 0.95);
}
