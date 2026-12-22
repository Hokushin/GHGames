import * as THREE from "three";
import { sign } from "../world/labels";
import type { Sculpt } from "../world/sculpt";
import type { TownBuilder } from "./builder";
import { DOOR, GLASS, letterTile, TIMBER } from "./parts";

/** 2048 tile colors: background and number. */
const TILES: Record<number, readonly [string, string]> = {
  2: ["#f4ebdd", "#5d5248"],
  4: ["#f1dcb4", "#5d5248"],
  8: ["#f5b071", "#4a2c10"],
  16: ["#f39455", "#40200a"],
  32: ["#e8623d", "#ffffff"],
  64: ["#cf3f22", "#ffffff"],
  128: ["#f0d068", "#4d3b05"],
  256: ["#edc743", "#4d3b05"],
  512: ["#35a07a", "#ffffff"],
  1024: ["#2f7fd1", "#ffffff"],
  2048: ["#7a3fd0", "#ffffff"],
};

/** A number tile as a flat-fronted building block. The number itself is a sign the caller places. */
function numberSign(value: number, size: number): THREE.Mesh {
  const [background, color] = TILES[value];
  return sign(String(value), size, size, background, color);
}

export function buildNumberTown(town: TownBuilder): void {
  // Each house is a small tile on top of one twice its value
  town.houses(2.9, (sculpt, i, place) => {
    const upper = [2, 8, 32, 4, 16, 64][i];
    const lower = upper * 2;
    sculpt
      .box(TILES[lower][0], [4.2, 3.6, 3.8], 0, 1.8, 0)
      .box(0xb9a88f, [4.6, 0.25, 4.2], 0, 3.7, 0)
      .box(TILES[upper][0], [2.8, 2.6, 2.6], -0.3, 5.1, -0.2)
      .box(0xb9a88f, [3.1, 0.22, 2.9], -0.3, 6.45, -0.2)
      .box(DOOR, [1, 1.9, 0.2], 1.25, 0.95, 1.9)
      .ball(0xffd166, 0.08, 1.58, 0.95, 2.04)
      .box(0xc9c3b6, [1.4, 0.2, 0.7], 1.25, 0.1, 2.3);
    place(numberSign(lower, 2), -0.75, 2.05, 1.93);
    place(numberSign(upper, 1.9), -0.3, 5.1, 1.13);
  });
  // A staircase from 2 up to 2048
  [2, 8, 32, 128, 512, 2048].forEach((value, i) => {
    const [background, color] = TILES[value];
    const size = 1.7 + i * 0.22;
    const x = -6.9 + i * 2.55 + i * i * 0.05;
    const height = 0.4 + i * 0.62;
    const tile = letterTile(String(value), size, background, color);
    tile.position.set(x, height + size / 2, -11);
    town.group.add(tile);
    town.sculpt.box(i % 2 ? 0xcdbfa9 : 0xb9a88f, [size + 0.35, height, 2.2], x, height / 2, -11);
    town.solid(x, -11, 1.4);
  });
}

function flagpole(sculpt: Sculpt, x: number, z: number, height = 2.4): void {
  sculpt
    .add(new THREE.CylinderGeometry(0.06, 0.07, height, 8), 0x4a4f57, x, height / 2, z)
    .add(new THREE.ConeGeometry(0.5, 1.05, 3), 0xe5383b, x + 0.42, height - 0.42, z, { rotation: [0, 0, -Math.PI / 2], scale: [0.85, 1, 0.12] })
    .add(new THREE.CylinderGeometry(0.4, 0.5, 0.25, 10), 0x7d858e, x, 0.1, z);
}

export function buildMineTown(town: TownBuilder): void {
  // Miners' sheds of planks under tin roofs
  town.houses(2.9, (sculpt, i) => {
    const plank = [0x9c7148, 0x8a6240, 0xa97d52][i % 3];
    const roof = [0x5d7484, 0x8b5a4a, 0x66786a][i % 3];
    sculpt.box(0x8d9298, [4.6, 0.5, 4.2], 0, 0.2, 0).box(plank, [4.2, 3, 3.8], 0, 1.7, 0);
    for (let y = 0.7; y < 3.1; y += 0.5) sculpt.box(TIMBER, [4.26, 0.06, 3.86], 0, y, 0);
    // A lean-to roof of two sheets
    for (const side of [-1, 1]) {
      sculpt.box(roof, [2.95, 0.16, 4.5], side * 1.22, 3.75, 0, { rotation: [0, 0, -side * 0.5] });
    }
    sculpt
      .add(new THREE.CylinderGeometry(2.1, 2.1, 3.76, 3, 1), plank, 0, 3.2, 0, { rotation: [Math.PI / 2, Math.PI, 0], scale: [1.15, 1, 0.5] })
      .add(new THREE.CylinderGeometry(0.2, 0.2, 1.6, 10), 0x4a4f57, 1.2, 4.4, -0.9)
      .add(new THREE.ConeGeometry(0.34, 0.3, 10), 0x4a4f57, 1.2, 5.3, -0.9)
      .box(TIMBER, [1.4, 2.2, 0.16], 0, 1.25, 1.9)
      .box(DOOR, [1.05, 1.95, 0.2], 0, 1.15, 1.93)
      .ball(0xffd166, 0.08, 0.35, 1.1, 2.06);
    for (const x of [-1.4, 1.4]) sculpt.box(TIMBER, [0.95, 0.95, 0.14], x, 2, 1.9).box(0xffe9a8, [0.7, 0.7, 0.18], x, 2, 1.92);
    // A barrel by the door
    sculpt
      .add(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 14), 0x8a5a34, -1.6, 0.5, 2.6)
      .add(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 14), 0x4a4f57, -1.6, 0.72, 2.6)
      .add(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 14), 0x4a4f57, -1.6, 0.3, 2.6);
  });

  // The giant mine, with horns all around and a lit fuse
  const { sculpt } = town;
  const center = 3.1;
  sculpt.at(0, 0, -11).add(new THREE.CylinderGeometry(3, 3.4, 0.6, 24), 0x8d9298, 0, 0.3, 0).ball(0x2c333d, 2.7, 0, center, 0);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 22; i++) {
    // Spread evenly over the ball
    const y = 1 - ((i + 0.5) / 22) * 2;
    const angle = i * 2.39996;
    const flat = Math.sqrt(1 - y * y);
    const out = new THREE.Vector3(Math.cos(angle) * flat, y, Math.sin(angle) * flat);
    if (y < -0.75 || y > 0.9) continue;
    const { x: rx, y: ry, z: rz } = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, out));
    sculpt.add(new THREE.CylinderGeometry(0.16, 0.24, 0.6, 10), 0x59636f, out.x * 2.85, center + out.y * 2.85, out.z * 2.85, { rotation: [rx, ry, rz] });
  }
  sculpt
    .add(new THREE.CylinderGeometry(0.5, 0.6, 0.5, 16), 0x59636f, 0, 5.9, 0)
    .add(new THREE.CylinderGeometry(0.08, 0.08, 0.8, 8), 0xd9c08c, 0.12, 6.5, 0, { rotation: [0, 0, -0.3] })
    .add(new THREE.IcosahedronGeometry(0.28), 0xffb02e, 0.26, 7, 0)
    .add(new THREE.IcosahedronGeometry(0.15), 0xfff3b0, 0.26, 7.05, 0.18)
    // A shine, so it reads as round and polished
    .ball(0x7d8896, 0.42, -1.15, center + 1.55, 1.85, { scale: [1, 0.75, 0.35], rotation: [-0.5, -0.5, 0] });
  town.solid(0, -11, 3.3);

  // Rails with a cart of ore
  sculpt.at(6.7, 0, -9.6, -0.5);
  for (let i = 0; i < 7; i++) sculpt.box(TIMBER, [1.5, 0.1, 0.25], 0, 0.06, -2.4 + i * 0.8);
  for (const x of [-0.5, 0.5]) sculpt.box(0x9aa3ad, [0.1, 0.12, 5.6], x, 0.16, 0);
  sculpt.box(0x6b737c, [1.3, 0.9, 1.8], 0, 0.95, 0.3);
  for (const x of [-0.55, 0.55]) for (const z of [-0.2, 0.8]) {
    sculpt.add(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 14), 0x3d444c, x, 0.42, z, { rotation: [0, 0, Math.PI / 2] });
  }
  for (const [x, z, color] of [[-0.3, 0, 0x4cc9f0], [0.25, 0.2, 0xffd166], [0, 0.7, 0xf25f8c], [0.3, 0.8, 0x4cc9f0], [-0.3, 0.6, 0x9d8df1]]) {
    sculpt.add(new THREE.OctahedronGeometry(0.32), color, x, 1.5, z);
  }
  town.solid(6.7, -9.6, 1.5);
  sculpt.at(0, 0, 0);
  for (const [x, z] of [[-6.6, -9.4], [-5, -11.6], [6.8, 10.8], [-6.8, 10.6]]) {
    flagpole(sculpt, x, z);
    town.solid(x, z, 0.5);
  }
}

/** A square roof with upturned corners. */
function pagodaRoof(sculpt: Sculpt, width: number, y: number, color: number): void {
  const trim = new THREE.Color(color).multiplyScalar(0.72).getHex();
  const corner = { rotation: [0, Math.PI / 4, 0] as [number, number, number] };
  sculpt
    .add(new THREE.CylinderGeometry(width * 0.42, width * 0.78, 0.75, 4), color, 0, y + 0.4, 0, corner)
    .add(new THREE.CylinderGeometry(width * 0.78, width * 0.74, 0.16, 4), trim, 0, y, 0, corner);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    sculpt.add(new THREE.ConeGeometry(0.13, 0.6, 6), 0xe9b44c, x * width * 0.55, y + 0.22, z * width * 0.55, { rotation: [z * 0.6, 0, -x * 0.6] });
  }
}

export function buildSudokuTown(town: TownBuilder): void {
  town.houses(2.9, (sculpt, i) => {
    const roof = [0x3f6f8f, 0xc8443c, 0x4d7f5a][i % 3];
    sculpt.box(0xb7b0a2, [4.8, 0.5, 4.4], 0, 0.22, 0).box(0xfaf4e6, [3.9, 2.5, 3.5], 0, 1.7, 0).box(0xfaf4e6, [2.6, 1.5, 2.3], 0, 4.2, 0);
    for (const x of [-1.9, 1.9]) for (const z of [-1.7, 1.7]) sculpt.box(0x9e3a2c, [0.26, 2.6, 0.26], x, 1.7, z);
    pagodaRoof(sculpt, 4.6, 3.1, roof);
    pagodaRoof(sculpt, 3.2, 5.05, roof);
    sculpt.add(new THREE.CylinderGeometry(0.08, 0.12, 1, 8), 0xe9b44c, 0, 6.2, 0).ball(0xe9b44c, 0.2, 0, 6.7, 0);
    // Sliding paper doors
    sculpt.box(0x7a4a2b, [2.3, 2.1, 0.14], 0, 1.5, 1.76).box(0xfffbef, [2.1, 1.9, 0.18], 0, 1.5, 1.76);
    for (const x of [-0.52, 0, 0.52]) sculpt.box(0x7a4a2b, [0.07, 1.9, 0.22], x, 1.5, 1.76);
    for (const y of [1, 1.5, 2]) sculpt.box(0x7a4a2b, [2.1, 0.06, 0.22], 0, y, 1.76);
    // Paper lanterns
    for (const x of [-1.55, 1.55]) {
      sculpt.ball(0xe8503f, 0.27, x, 2.35, 2.25, { scale: [1, 1.2, 1] }).box(0x3d2a1c, [0.24, 0.08, 0.24], x, 2.68, 2.25).box(0x3d2a1c, [0.24, 0.08, 0.24], x, 2.02, 2.25);
    }
  });

  // A stone board of nine boxes, partly filled in
  const { sculpt } = town;
  sculpt.box(0x6e4630, [8.4, 8, 0.8], 0, 4.5, -11).box(0xa79f90, [9.4, 0.9, 2], 0, 0.45, -11);
  const cell = 2.35;
  ["5", "", "3", "", "7", "", "1", "", "9"].forEach((digit, i) => {
    const x = ((i % 3) - 1) * (cell + 0.16);
    const y = 4.5 + (1 - Math.floor(i / 3)) * (cell + 0.16);
    sculpt.box(digit ? 0xfffaf0 : 0xe9dfca, [cell, cell, 0.5], x, y, -10.75);
    if (!digit) return;
    const face = sign(digit, 1.8, 1.8, "#fffaf0", i === 4 ? "#c8443c" : "#2b3440");
    face.position.set(x, y, -10.48);
    town.group.add(face);
  });
  for (let c = -1; c <= 1; c++) town.solid(c * 3, -11, 1.7);

  // Stone lanterns and rounded pines
  for (const [x, z] of [[-6.8, 10.6], [6.8, 10.6]]) {
    sculpt
      .add(new THREE.CylinderGeometry(0.5, 0.65, 0.35, 8), 0x9a9890, x, 0.17, z)
      .add(new THREE.CylinderGeometry(0.2, 0.26, 1.2, 8), 0xa9a79e, x, 0.9, z)
      .box(0xffe39a, [0.62, 0.6, 0.62], x, 1.8, z)
      .add(new THREE.ConeGeometry(0.85, 0.5, 6), 0x9a9890, x, 2.35, z);
    town.solid(x, z, 0.7);
  }
  for (const x of [-6.6, 6.6]) {
    sculpt.add(new THREE.CylinderGeometry(0.14, 0.24, 2.2, 8), 0x7a4f34, x, 1.1, -10.4, { rotation: [0, 0, Math.sign(x) * 0.15] });
    for (const [dx, y, size] of [[0, 2.3, 1.15], [0.8, 1.7, 0.75], [-0.7, 1.9, 0.7]]) {
      sculpt.ball(0x3f8a50, size, x + dx, y, -10.4, { scale: [1, 0.5, 1] });
    }
    town.solid(x, -10.4, 0.9);
  }
}

export function buildSnakeTown(town: TownBuilder): void {
  // Round huts with grass roofs
  town.houses(2.8, (sculpt, i) => {
    const wall = [0xe7c795, 0xdcb67f, 0xf0d6aa][i % 3];
    const band = [0x12877a, 0xe8772e, 0xb0439b][i % 3];
    const smooth = { smooth: true };
    sculpt
      .add(new THREE.CylinderGeometry(2.4, 2.5, 0.4, 28), 0xa9a18f, 0, 0.18, 0)
      .add(new THREE.CylinderGeometry(2.05, 2.15, 2.8, 28), wall, 0, 1.6, 0, smooth)
      .add(new THREE.CylinderGeometry(2.1, 2.1, 0.3, 28), band, 0, 2.35, 0, smooth)
      .add(new THREE.CylinderGeometry(1.7, 3.1, 1.1, 14), 0xb98f45, 0, 3.3, 0)
      .add(new THREE.ConeGeometry(2.1, 2, 14), 0xcda455, 0, 4.7, 0)
      .add(new THREE.CylinderGeometry(0.3, 0.45, 0.35, 10), 0x8f6b2f, 0, 5.65, 0)
      .box(DOOR, [1.1, 1.5, 0.5], 0, 0.95, 2)
      .add(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 18), DOOR, 0, 1.7, 2, { rotation: [Math.PI / 2, 0, 0] });
    for (const side of [-1, 1]) {
      sculpt.add(new THREE.CylinderGeometry(0.36, 0.36, 0.4, 16), GLASS, side * 1.3, 1.6, 1.62, { rotation: [Math.PI / 2, 0, -side * 0.68] });
    }
  });

  // A giant snake, coiled up with its head raised over the portal
  const points = Array.from({ length: 9 }, (_, i) => {
    const angle = i * 0.98 + 0.6;
    const reach = 5.4 - i * 0.16;
    return new THREE.Vector3(Math.cos(angle) * reach, 0.95 + i * 0.1, Math.sin(angle) * reach * 0.42);
  });
  points.push(new THREE.Vector3(1.6, 2.6, 0.6), new THREE.Vector3(0.4, 5, -0.4), new THREE.Vector3(0, 7.1, 0.4));
  const path = new THREE.CatmullRomCurve3(points);
  const { sculpt } = town;
  sculpt.at(0, 0, -11.2);
  const links = 74;
  const point = new THREE.Vector3();
  for (let i = 0; i <= links; i++) {
    const t = i / links;
    path.getPointAt(t, point);
    const thick = 0.3 + 0.72 * Math.sin(Math.min(1, t * 2.4) * (Math.PI / 2)) - 0.12 * t;
    const color = i % 8 < 3 ? 0xf7d154 : 0x1fa08f;
    sculpt.add(new THREE.SphereGeometry(thick, 14, 10), color, point.x, point.y, point.z, { smooth: true });
  }
  sculpt
    .ball(0x1fa08f, 1.25, 0, 7.5, 1, { scale: [1, 0.78, 1.25] })
    .ball(0xf6ecc8, 1.02, 0, 7.12, 1.2, { scale: [1, 0.55, 1.22] })
    .box(0xe5383b, [0.16, 0.06, 1], 0, 7.1, 2.7)
    .box(0xe5383b, [0.09, 0.06, 0.45], -0.12, 7.1, 3.3, { rotation: [0, -0.45, 0] })
    .box(0xe5383b, [0.09, 0.06, 0.45], 0.12, 7.1, 3.3, { rotation: [0, 0.45, 0] });
  for (const side of [-1, 1]) {
    sculpt
      .ball(0xffffff, 0.4, side * 0.72, 8.05, 1.55)
      .ball(0x1c2230, 0.24, side * 0.8, 8.1, 1.83)
      .ball(0xffffff, 0.08, side * 0.86, 8.2, 2.04)
      .ball(0x0d5f55, 0.07, side * 0.24, 7.65, 2.52);
  }
  for (const x of [-4, -1.3, 1.3, 4]) town.solid(x, -11.2, 2);

  // Glowing food, as in the arena
  sculpt.at(0, 0, 0);
  for (const [x, z, color, size] of [[-6.4, 10.4, 0xff5d73, 0.5], [6.6, 10.2, 0xffb627, 0.55], [7.4, 8.8, 0x4d8dff, 0.35], [-7.4, 9, 0xa35bf0, 0.38]]) {
    sculpt.ball(color, size, x, size * 0.9, z);
    town.solid(x, z, size);
  }
}
