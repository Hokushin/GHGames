import * as THREE from "three";
import {
  clearance,
  ISLAND_RADIUS,
  nearestSlot,
  pathDistance,
  RING_RADIUS,
  slotAngle,
  SLOT_COUNT,
  townDistance,
  WORLD_SIZE,
} from "./layout";
import { noise } from "./random";

const CELLS = 200;
const CELL_SIZE = WORLD_SIZE / CELLS;
const HALF = WORLD_SIZE / 2;
const TEXTURE_SIZE = 1024;
const PLATEAU = 2.4;
const SEA_DEPTH = 5;

const { smoothstep, lerp, clamp } = THREE.MathUtils;

type RGB = readonly [number, number, number];
const SEABED: RGB = [190, 184, 140];
const SAND: RGB = [240, 219, 160];
const GRASS: RGB = [118, 184, 82];
const GRASS_DARK: RGB = [92, 160, 70];
const HILLTOP: RGB = [168, 196, 110];
const PATH: RGB = [222, 196, 148];

function coastRadius(angle: number): number {
  return (
    ISLAND_RADIUS + 4 * Math.sin(3 * angle + 1) + 3 * Math.sin(5 * angle + 2.3) + 1.5 * Math.sin(11 * angle)
  );
}

function shapeHeight(x: number, z: number): number {
  const radius = Math.hypot(x, z);
  const inland = (coastRadius(Math.atan2(x, z)) - radius) / 20;
  if (inland <= 0) return Math.max(-SEA_DEPTH, inland * 4.8);

  const beach = PLATEAU * (1 - (1 - Math.min(inland, 1)) ** 2);
  // One hill between each pair of neighboring towns.
  let hills = noise(x * 0.06 + 40, z * 0.06 + 40) * 1.6;
  for (let slot = 0; slot < SLOT_COUNT; slot++) {
    const angle = slotAngle(slot + 0.5);
    const hillRadius = RING_RADIUS + 10;
    const distance = Math.hypot(x - Math.sin(angle) * hillRadius, z - Math.cos(angle) * hillRadius);
    hills += (5 + 4 * noise(slot * 7.3, 2)) * smoothstep(1 - distance / 19, 0, 1);
  }
  // Towns and paths stay level.
  return beach + hills * smoothstep(clearance(x, z), 0, 11) * smoothstep(inland, 0.1, 0.9);
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export class Terrain {
  readonly mesh: THREE.Mesh;
  /** Top-down picture of the island, also used by the minimap. -Z is up. */
  readonly map: HTMLCanvasElement;
  private readonly heights = new Float32Array((CELLS + 1) ** 2);

  /** @param townGround plaza color per slot */
  constructor(townGround: readonly RGB[], anisotropy: number) {
    const count = CELLS + 1;
    const positions = new Float32Array(count * count * 3);
    const uvs = new Float32Array(count * count * 2);
    const indices: number[] = [];
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        const i = row * count + col;
        const x = col * CELL_SIZE - HALF;
        const z = row * CELL_SIZE - HALF;
        this.heights[i] = shapeHeight(x, z);
        positions.set([x, this.heights[i], z], i * 3);
        uvs.set([col / CELLS, 1 - row / CELLS], i * 2);
        if (row < CELLS && col < CELLS) {
          indices.push(i, i + count, i + 1, i + 1, i + count, i + count + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    this.map = this.paint(townGround);
    const texture = new THREE.CanvasTexture(this.map);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    this.mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture, roughness: 1 }));
    this.mesh.receiveShadow = true;

    // Carries the seabed on to the horizon, so the edge of the terrain does not show through the water.
    const [r, g, b] = SEABED;
    const seabed = new THREE.Mesh(
      new THREE.CircleGeometry(700, 48),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(`rgb(${r}, ${g}, ${b})`), roughness: 1 }),
    );
    seabed.rotation.x = -Math.PI / 2;
    seabed.position.y = -SEA_DEPTH - 0.05;
    this.mesh.add(seabed);
  }

  /** Height of the rendered surface: interpolates the same triangles the mesh draws. */
  heightAt(x: number, z: number): number {
    const gridX = clamp((x + HALF) / CELL_SIZE, 0, CELLS - 0.001);
    const gridZ = clamp((z + HALF) / CELL_SIZE, 0, CELLS - 0.001);
    const col = Math.floor(gridX);
    const row = Math.floor(gridZ);
    const tx = gridX - col;
    const tz = gridZ - row;
    const i = row * (CELLS + 1) + col;
    const h = this.heights;
    const topRight = h[i + 1];
    const bottomLeft = h[i + CELLS + 1];
    if (tx + tz <= 1) return h[i] + (topRight - h[i]) * tx + (bottomLeft - h[i]) * tz;
    const bottomRight = h[i + CELLS + 2];
    return bottomRight + (bottomLeft - bottomRight) * (1 - tx) + (topRight - bottomRight) * (1 - tz);
  }

  private paint(townGround: readonly RGB[]): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = TEXTURE_SIZE;
    const context = canvas.getContext("2d")!;
    const image = context.createImageData(TEXTURE_SIZE, TEXTURE_SIZE);
    for (let row = 0; row < TEXTURE_SIZE; row++) {
      for (let col = 0; col < TEXTURE_SIZE; col++) {
        const x = ((col + 0.5) / TEXTURE_SIZE) * WORLD_SIZE - HALF;
        const z = ((row + 0.5) / TEXTURE_SIZE) * WORLD_SIZE - HALF;
        const [r, g, b] = this.colorAt(x, z, townGround);
        const i = (row * TEXTURE_SIZE + col) * 4;
        image.data[i] = r;
        image.data[i + 1] = g;
        image.data[i + 2] = b;
        image.data[i + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    return canvas;
  }

  private colorAt(x: number, z: number, townGround: readonly RGB[]): RGB {
    const height = this.heightAt(x, z);
    if (height < -0.6) return SEABED;
    const patches = noise(x * 0.12, z * 0.12);
    const speckle = (noise(x * 1.7, z * 1.7) - 0.5) * 10;
    let color = mix(GRASS, GRASS_DARK, smoothstep(patches, 0.35, 0.7));
    color = mix(color, HILLTOP, smoothstep(height, 5, 9));
    color = mix(SAND, color, smoothstep(height + patches * 0.5, 1.45, 1.75));
    const ragged = (patches - 0.5) * 0.8;
    color = mix(PATH, color, smoothstep(pathDistance(x, z) + ragged, -0.2, 0.3));
    color = mix(townGround[nearestSlot(x, z)], color, smoothstep(townDistance(x, z) + ragged, -0.2, 0.3));
    return [color[0] + speckle, color[1] + speckle, color[2] + speckle];
  }
}
