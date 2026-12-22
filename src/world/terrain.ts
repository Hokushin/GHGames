import * as THREE from "three";
import {
  clearance,
  HUB_RADIUS,
  ISLAND_RADIUS,
  nearestSlot,
  pathDistance,
  RING_RADIUS,
  slotCenter,
  slotAngle,
  SLOT_COUNT,
  townDistance,
  WORLD_SIZE,
} from "./layout";
import { ON_PHONE } from "./quality";
import { noise } from "./random";

const CELLS = 200;
const CELL_SIZE = WORLD_SIZE / CELLS;
const HALF = WORLD_SIZE / 2;
const TEXTURE_SIZE = ON_PHONE ? 1024 : 2048;
/** Nothing but seabed beyond this distance from the center. */
const SHORE_LIMIT = ISLAND_RADIUS + 12;
const PLATEAU = 2.4;
const SEA_DEPTH = 5;

const { smoothstep, lerp, clamp } = THREE.MathUtils;

type RGB = readonly [number, number, number];
const SEABED: RGB = [190, 184, 140];
const SAND: RGB = [240, 219, 160];
const GRASS: RGB = [118, 184, 82];
const GRASS_DARK: RGB = [92, 160, 70];
const HILLTOP: RGB = [168, 196, 110];
const PATH: RGB = [226, 200, 152];
const WET_SAND: RGB = [205, 178, 122];
const HUB: RGB = [226, 212, 186];

export interface TownGround {
  color: RGB;
  /** Paved like a town square, rather than bare earth. */
  paved: boolean;
}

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
  /** Ground heights for shaders. Multiply world x or z by the scale and add a half to look one up. */
  readonly heightMap: THREE.DataTexture;
  readonly heightMapScale = CELLS / (CELLS + 1) / WORLD_SIZE;
  private readonly heights = new Float32Array((CELLS + 1) ** 2);

  /** @param townGround ground per slot */
  constructor(private readonly townGround: readonly TownGround[], anisotropy: number) {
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

    this.heightMap = new THREE.DataTexture(
      Uint16Array.from(this.heights, (height) => THREE.DataUtils.toHalfFloat(height)),
      count,
      count,
      THREE.RedFormat,
      THREE.HalfFloatType,
    );
    this.heightMap.magFilter = this.heightMap.minFilter = THREE.LinearFilter;
    this.heightMap.needsUpdate = true;

    this.map = this.paint();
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

  private paint(): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = TEXTURE_SIZE;
    const context = canvas.getContext("2d")!;
    const image = context.createImageData(TEXTURE_SIZE, TEXTURE_SIZE);
    const { data } = image;
    for (let row = 0; row < TEXTURE_SIZE; row++) {
      for (let col = 0; col < TEXTURE_SIZE; col++) {
        const x = ((col + 0.5) / TEXTURE_SIZE) * WORLD_SIZE - HALF;
        const z = ((row + 0.5) / TEXTURE_SIZE) * WORLD_SIZE - HALF;
        const color = x * x + z * z > SHORE_LIMIT ** 2 ? SEABED : this.colorAt(x, z);
        const i = (row * TEXTURE_SIZE + col) * 4;
        data[i] = color[0];
        data[i + 1] = color[1];
        data[i + 2] = color[2];
        data[i + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    return canvas;
  }

  /** Ground color as RGB bytes. */
  colorAt(x: number, z: number): RGB {
    const height = this.heightAt(x, z);
    if (height < -0.6) return SEABED;
    const patches = noise(x * 0.12, z * 0.12);
    const fine = noise(x * 1.7, z * 1.7) * 0.6 + noise(x * 5.1, z * 5.1) * 0.4;
    const speckle = (fine - 0.5) * 16;
    let color = mix(GRASS, GRASS_DARK, smoothstep(patches + (fine - 0.5) * 0.35, 0.35, 0.7));
    if (height > 5) color = mix(color, HILLTOP, smoothstep(height, 5, 9));
    if (height < 2) {
      const sand = mix(WET_SAND, SAND, smoothstep(height + (fine - 0.5) * 0.15, 0.1, 0.4));
      color = mix(sand, color, smoothstep(height + patches * 0.5 + (fine - 0.5) * 0.3, 1.5, 1.7));
    }
    const nearPath = pathDistance(x, z);
    const nearTown = townDistance(x, z);
    // Most of the island is open ground, so leaving early here halves the time it takes to paint.
    if (Math.min(nearPath, nearTown) > 1.7) return [color[0] + speckle, color[1] + speckle, color[2] + speckle];

    const ragged = (patches - 0.5) * 0.8 + (fine - 0.5) * 0.5;
    const toPath = nearPath + ragged;
    const fromHub = Math.hypot(x, z);
    const path = fromHub < HUB_RADIUS - 0.4 ? paving(HUB, x, z) : PATH;
    // Grass darkens slightly where it meets a path or square, which makes the edge read clearly.
    const slot = nearestSlot(x, z);
    const toTown = nearTown + ragged * 0.4;
    const rim = 1 - 0.13 * (1 - smoothstep(Math.min(toPath, toTown), 0.1, 0.9));
    color = [color[0] * rim, color[1] * rim, color[2] * rim];
    color = mix(path, color, smoothstep(toPath, -0.1, 0.15));

    const { color: ground, paved } = this.townGround[slot];
    const center = slotCenter(slot);
    const square = paved ? paving(ground, x - center.x, z - center.z) : ground;
    color = mix(square, color, smoothstep(toTown, -0.08, 0.08));
    return [color[0] + speckle, color[1] + speckle, color[2] + speckle];
  }
}

/** Rings of paving stones around the center of a square. */
function paving(color: RGB, x: number, z: number): RGB {
  const width = 1.9;
  const radius = Math.hypot(x, z);
  const ring = Math.floor(radius / width);
  const stones = Math.max(1, Math.round((ring + 0.5) * 5));
  const around = (Math.atan2(x, z) / (Math.PI * 2) + 0.5) * stones + (ring % 2) * 0.5;
  const alongRing = (Math.abs((around % 1) - 0.5) * 2 * Math.PI * Math.max(radius, 0.5)) / stones;
  const acrossRing = Math.abs((radius / width) % 1 - 0.5) * width;
  const toJoint = Math.min(width / 2 - acrossRing, (Math.PI * Math.max(radius, 0.5)) / stones - alongRing);
  const tint = 0.95 + noise(ring * 7.7, (Math.floor(around) % stones) * 3.3) * 0.1;
  const joint = 0.84 + 0.16 * smoothstep(toJoint, 0.03, 0.14);
  return [color[0] * tint * joint, color[1] * tint * joint, color[2] * tint * joint];
}
