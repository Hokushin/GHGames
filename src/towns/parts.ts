import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { textTexture } from "../world/labels";
import type { Sculpt } from "../world/sculpt";

/** Building pieces shared by several towns. */
export const DOOR = 0x7a4a2b;
export const GLASS = 0xbfe9ff;
export const TIMBER = 0x9b6a43;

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

export function cottage(sculpt: Sculpt, wall: number, roof: number, flowers: number): void {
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

/** Cube with a letter or number on the front and back. */
export function letterTile(letter: string, size: number, background: string, color = "#ffffff"): THREE.Mesh {
  const map = textTexture(letter, { width: 256, height: 256, background, color, radius: 0 });
  const side = new THREE.MeshStandardMaterial({ color: background });
  const front = new THREE.MeshStandardMaterial({ map });
  const tile = new THREE.Mesh(new RoundedBoxGeometry(size, size, size * 0.6, 3, size * 0.07), [side, side, side, side, front, front]);
  tile.castShadow = true;
  return tile;
}
