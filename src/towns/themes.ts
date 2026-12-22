import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { TOWN_RADIUS } from "../world/layout";
import { sign, textTexture } from "../world/labels";
import type { Sculpt } from "../world/sculpt";
import type { TownBuilder } from "./builder";

const DOOR = 0x7a4a2b;
const GLASS = 0xbfe9ff;

const TIMBER = 0x9b6a43;

function windowWithBox(sculpt: Sculpt, x: number, y: number, z: number, flowers: number): void {
  sculpt
    .box(0xffffff, [1.02, 1.12, 0.12], x, y, z)
    .box(GLASS, [0.8, 0.9, 0.16], x, y, z)
    .box(0xffffff, [0.07, 0.9, 0.2], x, y, z)
    .box(0xffffff, [0.8, 0.07, 0.2], x, y, z)
    .box(TIMBER, [1.1, 0.24, 0.28], x, y - 0.68, z + 0.12);
  for (const offset of [-0.36, -0.12, 0.12, 0.36]) {
    sculpt.ball(0x5aa552, 0.13, x + offset, y - 0.52, z + 0.14).ball(flowers, 0.09, x + offset + 0.03, y - 0.42, z + 0.18);
  }
}

function cottage(sculpt: Sculpt, wall: number, roof: number, flowers: number): void {
  const trim = new THREE.Color(roof).multiplyScalar(0.78).getHex();
  sculpt
    .box(0xb8b2a6, [4.5, 0.5, 4.1], 0, 0.2, 0)
    .box(wall, [4.2, 3, 3.8], 0, 1.6, 0)
    // Two stacked layers make the eaves flare out.
    .add(new THREE.CylinderGeometry(2.75, 3.75, 0.7, 4), trim, 0, 3.3, 0, { rotation: [0, Math.PI / 4, 0] })
    .add(new THREE.ConeGeometry(3.05, 2.4, 4), roof, 0, 4.6, 0, { rotation: [0, Math.PI / 4, 0] })
    .box(0xb0643f, [0.65, 1.5, 0.65], 1.15, 4.7, -0.7)
    .box(0x8d4c2e, [0.8, 0.18, 0.8], 1.15, 5.5, -0.7)
    // Door under a small porch roof
    .box(TIMBER, [1.35, 2.15, 0.14], 0, 1.1, 1.9)
    .box(DOOR, [1.05, 1.95, 0.2], 0, 1.03, 1.93)
    .box(GLASS, [0.45, 0.4, 0.24], 0, 1.55, 1.93)
    .ball(0xffd166, 0.08, 0.35, 0.98, 2.07)
    .box(trim, [1.8, 0.14, 0.85], 0, 2.4, 2.2, { rotation: [0.3, 0, 0] })
    .box(0xc9c3b6, [1.5, 0.2, 0.7], 0, 0.1, 2.35);
  for (const x of [-2.02, 2.02]) for (const z of [-1.82, 1.82]) sculpt.box(TIMBER, [0.24, 2.9, 0.24], x, 1.6, z);
  for (const x of [-1.38, 1.38]) windowWithBox(sculpt, x, 1.85, 1.92, flowers);
  for (const [x, size] of [[-2.1, 0.5], [-1.55, 0.36], [2.15, 0.46]]) {
    sculpt.add(new THREE.IcosahedronGeometry(size, 1), 0x4f9c4c, x, size * 0.65, 2.45);
  }
}

/** Cube with a letter on the front. */
function letterTile(letter: string, size: number, background: string): THREE.Mesh {
  const map = textTexture(letter, { width: 256, height: 256, background, color: "#ffffff", radius: 0 });
  const side = new THREE.MeshStandardMaterial({ color: background });
  const front = new THREE.MeshStandardMaterial({ map });
  const tile = new THREE.Mesh(new RoundedBoxGeometry(size, size, size * 0.6, 3, size * 0.07), [side, side, side, side, front, front]);
  tile.castShadow = true;
  return tile;
}

export function buildWordTown(town: TownBuilder): void {
  const green = "#5fa858";
  const yellow = "#d3ad3c";
  const gray = "#7b8087";
  town.houses(2.9, (sculpt, i) =>
    cottage(sculpt, [0xfaf3e3, 0xe9f1e4, 0xf6ead0][i % 3], [0x5fa858, 0xd9a93a, 0x7f8790][i % 3], [0xff6f91, 0xffffff, 0xffd23f][i % 3]),
  );
  [..."WORDLE"].forEach((letter, i) => {
    const tile = letterTile(letter, 2.3, [green, yellow, green, gray, yellow, green][i]);
    const x = (i - 2.5) * 2.5;
    tile.position.set(x, 1.75, -11);
    town.group.add(tile);
    town.sculpt.box(0xe5e0d5, [2.4, 0.6, 2], x, 0.3, -11);
    town.solid(x, -11, 1.4);
  });
  // Loose tiles lying around the square
  for (const [letter, x, z, turn, color] of [
    ["A", 6.6, 10.6, 0.5, yellow],
    ["Z", -6.8, 10.4, -0.4, green],
  ] as const) {
    const tile = letterTile(letter, 1.3, color);
    tile.position.set(x, 0.65, z);
    tile.rotation.y = turn;
    town.group.add(tile);
    town.solid(x, z, 0.8);
  }
}

function fruit(sculpt: Sculpt, color: number, radius: number, x: number, z: number, y = radius * 0.92): void {
  sculpt
    .ball(color, radius, x, y, z, { scale: [1, 0.94, 1] })
    .add(new THREE.CylinderGeometry(radius * 0.05, radius * 0.08, radius * 0.5, 6), 0x6f4a2a, x, y + radius * 1.1, z, {
      rotation: [0, 0, 0.2],
    })
    .ball(0x58b04f, radius * 0.34, x + radius * 0.32, y + radius * 1.12, z, {
      scale: [1, 0.18, 0.5],
      rotation: [0, 0, 0.35],
    });
}

export function buildFruitTown(town: TownBuilder): void {
  const colors = [0xf2545b, 0xffa62b, 0x9b5de5, 0xffd23f, 0x8ac926, 0xff8fab];
  town.houses(2.8, (sculpt, i) => {
    fruit(sculpt, colors[i], 2.6, 0, 0);
    // Round-topped door in a pale frame
    sculpt
      .box(0xfff3dc, [1.5, 1.7, 0.5], 0, 0.85, 2.3)
      .add(new THREE.CylinderGeometry(0.75, 0.75, 0.5, 20), 0xfff3dc, 0, 1.7, 2.3, { rotation: [Math.PI / 2, 0, 0] })
      .box(DOOR, [1.1, 1.7, 0.5], 0, 0.85, 2.38)
      .add(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 20), DOOR, 0, 1.7, 2.38, { rotation: [Math.PI / 2, 0, 0] })
      .ball(0xffd166, 0.09, 0.35, 0.95, 2.68)
      .box(0xcdbfa8, [1.6, 0.18, 0.8], 0, 0.09, 2.9);
    for (const x of [-1.25, 1.25]) {
      const facing = { rotation: [Math.PI / 2 - 0.12, 0, -Math.sign(x) * 0.55] as [number, number, number] };
      sculpt
        .add(new THREE.CylinderGeometry(0.56, 0.6, 0.3, 24), 0xfff3dc, x, 2.85, 2.05, facing)
        .add(new THREE.CylinderGeometry(0.42, 0.42, 0.36, 24), GLASS, x, 2.85, 2.06, facing);
    }
  });

  // Giant watermelon slice, standing on its rind, with fruit piled around it
  const slice = (radius: number, depth: number): THREE.CylinderGeometry =>
    new THREE.CylinderGeometry(radius, radius, depth, 28, 1, false, 0, Math.PI);
  const flip = { rotation: [Math.PI / 2, -Math.PI / 2, 0] as [number, number, number] };
  town.sculpt
    .at(0, 5.2, -11)
    .add(slice(5, 1.2), 0x3f9b46, 0, 0, 0, flip)
    .add(slice(4.6, 1.26), 0xe9f7cf, 0, 0, 0, flip)
    .add(slice(4.25, 1.32), 0xff5263, 0, 0, 0, flip);
  for (let i = 0; i < 9; i++) {
    const angle = Math.PI * (1.15 + (i % 5) * 0.175);
    const distance = i < 5 ? 3.3 : 1.9;
    for (const z of [-0.67, 0.67]) {
      town.sculpt.ball(0x2b2024, 0.17, Math.cos(angle) * distance, Math.sin(angle) * distance, z, { scale: [0.8, 1.3, 0.3] });
    }
  }
  town.sculpt.at(0, 0, 0);
  fruit(town.sculpt, 0xf2545b, 1.2, -5.6, -10);
  fruit(town.sculpt, 0xffa62b, 1.4, 5.7, -10.2);
  fruit(town.sculpt, 0x9b5de5, 0.8, -4, -8.6);
  fruit(town.sculpt, 0xffd23f, 0.7, 4, -8.7);
  town.solid(-1.5, -11, 1.6);
  town.solid(1.5, -11, 1.6);
  town.solid(-5.6, -10, 1.3);
  town.solid(5.7, -10.2, 1.5);
  town.solid(-4, -8.6, 0.8);
  town.solid(4, -8.7, 0.7);
}

const BLOCK_COLORS = [0xf94144, 0xf8961e, 0xf9c74f, 0x43aa8b, 0x4d96ff, 0x9d4edd];

function block(sculpt: Sculpt, color: number, size: number, x: number, y: number, z: number): void {
  const inner = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.3);
  const panel = size * 0.6;
  sculpt.add(new RoundedBoxGeometry(size, size, size, 2, size * 0.1), color, x, y, z, { smooth: true });
  // A raised square on each face
  for (const [w, h, d] of [[panel, panel, size * 1.05], [size * 1.05, panel, panel], [panel, size * 1.05, panel]]) {
    sculpt.add(new RoundedBoxGeometry(w, h, d, 1, size * 0.03), inner, x, y, z, { smooth: true });
  }
}

export function buildBlockTown(town: TownBuilder): void {
  town.houses(2.9, (sculpt, i) => {
    const color = (offset: number): number => BLOCK_COLORS[(i + offset) % BLOCK_COLORS.length];
    for (const [n, x, y, z] of [
      [0, -1, 1, 1], [0, 1, 1, 1], [0, -1, 1, -1], [0, 1, 1, -1],
      [1, -1, 3, 1], [1, -1, 3, -1], [1, 1, 3, -1], [2, -1, 5, -1],
    ]) {
      block(sculpt, color(n), 1.95, x, y, z);
    }
    sculpt.box(DOOR, [1.1, 1.7, 0.2], 0, 0.85, 2.02).box(GLASS, [0.9, 0.9, 0.2], -1, 3, 2.02);
  });
  // A half-finished board standing at the back
  const rows = ["..Y.....", "R.YY..B.", "RRYGGBBB", "RPPPPOOB", "GG.OOYYR"];
  const palette: Record<string, number> = { R: 0, O: 1, Y: 2, G: 3, B: 4, P: 5 };
  rows.forEach((row, r) =>
    [...row].forEach((cell, c) => {
      if (cell !== ".") block(town.sculpt, BLOCK_COLORS[palette[cell]], 1.55, (c - 3.5) * 1.6, 0.8 + (rows.length - 1 - r) * 1.6, -11);
    }),
  );
  for (let c = 0; c < 5; c++) town.solid((c - 2) * 2.8, -11, 1.4);
}

/** A fenced building site for a town that does not exist yet. */
export function buildEmptyPlot(town: TownBuilder): void {
  const { sculpt } = town;
  const posts = 22;
  for (let i = 0; i < posts; i++) {
    const angle = ((i + 0.5) / posts) * Math.PI * 2;
    if (Math.cos(angle) > 0.93) continue; // leave the entrance open
    const radius = TOWN_RADIUS - 1.5;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    sculpt.at(x, 0, z, angle).box(0xc58f5c, [0.3, 1.4, 0.3], 0, 0.7, 0);
    sculpt.box(0xd9a874, [3.2, 0.18, 0.12], 0, 1.1, 0).box(0xd9a874, [3.2, 0.18, 0.12], 0, 0.6, 0);
    town.solid(x, z, 0.5);
  }
  sculpt.at(-6, 0, -6, 0.4);
  for (let i = 0; i < 5; i++) sculpt.box(i % 2 ? 0xd9a874 : 0xc9955f, [4, 0.25, 0.8], (i % 2) * 0.2, 0.13 + i * 0.26, 0);
  town.solid(-6, -6, 1.7);
  sculpt.at(6, 0, -5, -0.3);
  for (const [x, y] of [[-0.8, 0.35], [0, 0.35], [0.8, 0.35], [-0.4, 1], [0.4, 1]]) {
    sculpt.box(0xb9603f, [0.75, 0.6, 1.4], x, y, 0);
  }
  town.solid(6, -5, 1.4);
  sculpt.at(0, 0, 0);
  for (const [x, z] of [[-3, 5], [3, 5], [7, 3], [-7, 2]]) {
    sculpt
      .add(new THREE.ConeGeometry(0.35, 1, 10), 0xff7b2e, x, 0.55, z)
      .add(new THREE.CylinderGeometry(0.2, 0.26, 0.18, 10), 0xffffff, x, 0.55, z)
      .box(0xe0651c, [0.85, 0.08, 0.85], x, 0.05, z);
  }
  sculpt.box(0x9a6c45, [0.3, 3, 0.3], -2.2, 1.5, -1.2).box(0x9a6c45, [0.3, 3, 0.3], 2.2, 1.5, -1.2);
  sculpt.box(0x9a6c45, [6.3, 2.1, 0.2], 0, 3, -1);
  const board = sign("New town coming soon", 6, 1.8, "#fff4d6", "#7a4a2b");
  board.position.set(0, 3, -0.88);
  town.group.add(board);
  town.solid(-2.2, -1.2, 0.5);
  town.solid(2.2, -1.2, 0.5);
}
