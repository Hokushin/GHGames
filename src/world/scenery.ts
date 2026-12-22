import * as THREE from "three";
import type { Colliders } from "./colliders";
import { growGrass } from "./grass";
import { clearance, HUB_RADIUS, WORLD_SIZE } from "./layout";
import { edgingStones, lamps, lighthouse } from "./props";
import { ON_PHONE } from "./quality";
import { noise, seededRandom } from "./random";
import { Sculpt } from "./sculpt";
import type { Terrain } from "./terrain";
import { Water } from "./water";
import { Wildlife } from "./wildlife";
import { blow } from "./wind";

/** Roughened ball of leaves, the same every time. */
function leaves(radius: number, seed: number, detail = 2): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(radius, detail);
  const { position } = geometry.attributes;
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const bump = noise(point.x * 1.9 + seed, point.y * 1.9 + point.z * 2.3 + seed);
    point.multiplyScalar(0.86 + bump * 0.3);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  return geometry;
}

function roundTree(dark: number, middle: number, light: number): Sculpt {
  return new Sculpt()
    .add(new THREE.CylinderGeometry(0.2, 0.38, 2.2, 8), 0x8a5a3b, 0, 1.05, 0)
    .add(new THREE.CylinderGeometry(0.09, 0.14, 1.1, 6), 0x8a5a3b, 0.45, 2, 0.1, { rotation: [0, 0, -0.8] })
    .add(leaves(1.35, 1), dark, -0.35, 2.9, -0.15)
    .add(leaves(1.15, 5), middle, 0.65, 3.1, 0.35)
    .add(leaves(1.05, 9), light, 0.05, 3.95, 0.05);
}

function pineTree(): Sculpt {
  const pine = new Sculpt().add(new THREE.CylinderGeometry(0.17, 0.3, 1.4, 8), 0x7a4f34, 0, 0.65, 0);
  const tiers = [[1.65, 1.7, 1.75, 0x2c7549], [1.35, 1.55, 2.7, 0x338254], [1.02, 1.4, 3.6, 0x3c9060], [0.65, 1.25, 4.45, 0x4aa06d]];
  tiers.forEach(([radius, height, y, color], i) =>
    pine.add(new THREE.ConeGeometry(radius, height, 9), color, 0, y, 0, { rotation: [0, i * 0.5, 0.03 * (i % 2 ? 1 : -1)] }),
  );
  return pine;
}

/** A palm leaf along +X: arches up, then droops, with both halves folded down from the middle rib. */
function frond(length: number, droop: number): THREE.BufferGeometry {
  const widths = [0.06, 0.26, 0.36, 0.34, 0.24, 0];
  const rib = widths.map((_, i) => {
    const t = i / (widths.length - 1);
    return [t * length * (1 - t * 0.15), 0.9 * t - (0.9 + droop) * t * t] as const;
  });
  const positions: number[] = [];
  for (let i = 0; i + 1 < rib.length; i++) {
    const [x0, y0] = rib[i];
    const [x1, y1] = rib[i + 1];
    for (const side of [-1, 1]) {
      const edge0 = [x0, y0 - widths[i] * 0.35, side * widths[i]];
      const edge1 = [x1, y1 - widths[i + 1] * 0.35, side * widths[i + 1]];
      const faces = [[x0, y0, 0], edge0, [x1, y1, 0], [x1, y1, 0], edge0, edge1];
      // Top and underside, since the material only draws front faces
      positions.push(...faces.flat(), ...faces.reverse().flat());
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(positions.length), 3)); // worked out by Sculpt
  return geometry;
}

function palmTree(): Sculpt {
  const palm = new Sculpt();
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    palm.add(new THREE.CylinderGeometry(0.17, 0.24, 0.62, 8), i % 2 ? 0xb08556 : 0x9a6c45, t * t * 0.85, 0.28 + i * 0.54, 0, {
      rotation: [0, 0, -t * 0.42],
    });
  }
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    palm.add(frond(2.5 + (i % 3) * 0.2, 1.1 + (i % 2) * 0.45), i % 2 ? 0x5cba62 : 0x44a254, 0.9, 4.3, 0, { rotation: [0, -angle, 0] });
  }
  for (const [x, z] of [[1.1, 0.18], [0.78, -0.2], [0.75, 0.2]]) palm.ball(0x7a4c2c, 0.17, x, 4.05, z);
  return palm;
}

function rock(): Sculpt {
  return new Sculpt()
    .add(leaves(0.85, 3, 1), 0x9da0a3, 0, 0.28, 0, { scale: [1.1, 0.75, 0.95] })
    .add(leaves(0.5, 7, 1), 0x888c90, 0.75, 0.14, 0.3)
    .add(leaves(0.3, 2, 1), 0xa9acae, -0.55, 0.08, 0.6);
}

function bush(): Sculpt {
  return new Sculpt()
    .add(leaves(0.62, 4, 1), 0x4d9a4b, 0, 0.35, 0)
    .add(leaves(0.48, 8, 1), 0x5fae57, 0.5, 0.28, 0.15)
    .add(leaves(0.4, 6, 1), 0x3f8a45, -0.42, 0.24, 0.2);
}

/** A little cluster of three flowers with petals around a yellow middle. */
function flowers(petals: number): Sculpt {
  const cluster = new Sculpt();
  for (const [x, z, height] of [[0, 0, 0.52], [0.24, 0.12, 0.4], [-0.1, 0.25, 0.34]]) {
    cluster.add(new THREE.CylinderGeometry(0.018, 0.025, height, 4), 0x4b8f3c, x, height / 2, z);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      cluster.add(new THREE.OctahedronGeometry(0.075), petals, x + Math.cos(angle) * 0.085, height, z + Math.sin(angle) * 0.085, { scale: [1, 0.35, 1] });
    }
    cluster.add(new THREE.OctahedronGeometry(0.055), petals === 0xffd93d ? 0xe8862e : 0xffd23f, x, height + 0.03, z);
  }
  return cluster;
}

interface Scatter {
  model: Sculpt;
  count: number;
  heights: [number, number];
  /** Gap kept from paths and towns. */
  gap: number;
  /** Gap kept from other scenery; also the trunk size when solid. */
  spacing: number;
  solid?: number;
  kind?: "tree" | "flower";
}

function clouds(random: () => number): THREE.InstancedMesh {
  const count = 26;
  const puffs = new Sculpt();
  for (const [size, x, y, z] of [[4.2, 0, 0.9, 0], [3.2, 4.3, 0, 0.8], [3.1, -4.2, 0.1, -0.5], [2.6, 1.8, 0.2, 2.4], [2.4, -2.2, 0, -2.3], [1.9, 7.2, -0.7, 0.2], [1.8, -7, -0.6, 0.3]]) {
    puffs.add(new THREE.SphereGeometry(size, 14, 9), 0xf4f9ff, x, y, z, { scale: [1.15, 0.72, 1], smooth: true });
  }
  const mesh = new THREE.InstancedMesh(
    puffs.geometry(),
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }),
    count,
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const distance = 90 + random() * 260;
    dummy.position.set(Math.sin(angle) * distance, 48 + random() * 35, Math.cos(angle) * distance);
    dummy.rotation.y = random() * Math.PI;
    dummy.scale.setScalar(1 + random() * 1.4);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  return mesh;
}

export class Scenery {
  readonly group = new THREE.Group();
  private readonly water: Water;
  private readonly wildlife: Wildlife;
  private readonly clouds: THREE.InstancedMesh;
  private readonly droplets: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();

  constructor(terrain: Terrain, colliders: Colliders, sunDirection: THREE.Vector3, horizon: number) {
    const random = seededRandom(20261222);
    const taken: { x: number; z: number; spacing: number }[] = [];
    this.group.add(lighthouse(terrain, colliders, taken), edgingStones(terrain, random), lamps(terrain, colliders));
    const scatters: Scatter[] = [
      { model: palmTree(), count: 50, heights: [0.6, 1.6], gap: 3, spacing: 3, solid: 0.4, kind: "tree" },
      { model: roundTree(0x468f45, 0x57a550, 0x72ba5c), count: 75, heights: [1.9, 6], gap: 2.5, spacing: 2.6, solid: 0.5, kind: "tree" },
      { model: roundTree(0x5c9a3f, 0x78b04a, 0x9cc75a), count: 45, heights: [1.9, 6], gap: 2.5, spacing: 2.6, solid: 0.5, kind: "tree" },
      { model: roundTree(0xe58aa6, 0xf2a3b9, 0xfbc3d0), count: 18, heights: [1.9, 6], gap: 2.5, spacing: 2.6, solid: 0.5, kind: "tree" },
      { model: pineTree(), count: 105, heights: [3.2, 12], gap: 3, spacing: 2.2, solid: 0.5, kind: "tree" },
      { model: rock(), count: 45, heights: [0.4, 9], gap: 2, spacing: 2, solid: 0.9 },
      { model: bush(), count: ON_PHONE ? 70 : 120, heights: [1.9, 8], gap: 0.9, spacing: 1.2 },
      ...[0xff6f91, 0xffd93d, 0xffffff, 0xb388ff].map(
        (color): Scatter => ({ model: flowers(color), count: ON_PHONE ? 60 : 130, heights: [1.9, 7], gap: 0.5, spacing: 0.6, kind: "flower" }),
      ),
    ];
    for (const scatter of scatters) this.group.add(this.scatter(scatter, terrain, colliders, random, taken));
    this.group.add(growGrass(terrain, random));

    this.water = new Water(terrain, sunDirection, horizon);
    this.wildlife = new Wildlife(terrain, random);
    this.clouds = clouds(random);
    this.group.add(this.water.mesh, this.wildlife.group, this.clouds);
    this.droplets = this.fountain(terrain.heightAt(0, 0), colliders);
  }

  update(time: number): void {
    blow(time);
    this.water.update(time);
    this.wildlife.update(time);
    this.clouds.rotation.y = time * 0.004;
    const { dummy, droplets } = this;
    for (let i = 0; i < droplets.count; i++) {
      const t = (time * 0.8 + i / droplets.count) % 1;
      const angle = i * 2.4;
      dummy.position.set(Math.cos(angle) * t * 1.8, 3 + 3.2 * t - 5.6 * t * t, Math.sin(angle) * t * 1.8);
      dummy.updateMatrix();
      droplets.setMatrixAt(i, dummy.matrix);
    }
    droplets.instanceMatrix.needsUpdate = true;
  }

  private scatter(
    { model, count, heights, gap, spacing, solid, kind }: Scatter,
    terrain: Terrain,
    colliders: Colliders,
    random: () => number,
    taken: { x: number; z: number; spacing: number }[],
  ): THREE.InstancedMesh {
    const mesh = model.instances(count, kind);
    const dummy = new THREE.Object3D();
    let placed = 0;
    for (let attempt = 0; attempt < count * 40 && placed < count; attempt++) {
      const x = (random() - 0.5) * WORLD_SIZE;
      const z = (random() - 0.5) * WORLD_SIZE;
      const y = terrain.heightAt(x, z);
      if (y < heights[0] || y > heights[1] || clearance(x, z) < gap) continue;
      if (taken.some((other) => Math.hypot(other.x - x, other.z - z) < Math.max(spacing, other.spacing))) continue;
      taken.push({ x, z, spacing });
      const scale = 0.8 + random() * 0.6;
      dummy.position.set(x, y - 0.08, z);
      dummy.rotation.y = random() * Math.PI * 2;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed++, dummy.matrix);
      if (solid) colliders.add(x, z, solid * scale);
    }
    mesh.count = placed;
    mesh.castShadow = kind !== "flower" && !(ON_PHONE && solid === undefined);
    return mesh;
  }

  /** The hub fountain. Returns its droplets, which are animated. */
  private fountain(ground: number, colliders: Colliders): THREE.InstancedMesh {
    const stone = { smooth: false };
    const base = new Sculpt()
      .add(new THREE.CylinderGeometry(3.3, 3.4, 0.25, 32), 0xb9bdc4, 0, 0.12, 0, stone)
      .add(new THREE.CylinderGeometry(3, 3.1, 0.8, 32, 1, true), 0xd6d9dd, 0, 0.5, 0, stone)
      .add(new THREE.TorusGeometry(2.88, 0.2, 10, 40), 0xe6e8ea, 0, 0.9, 0, { rotation: [Math.PI / 2, 0, 0], smooth: true })
      .add(new THREE.CylinderGeometry(2.75, 2.75, 0.1, 32), 0x5fd0ee, 0, 0.72, 0)
      .add(new THREE.CylinderGeometry(0.32, 0.6, 1.9, 14), 0xc9cdd2, 0, 1.4, 0, { smooth: true })
      .add(new THREE.CylinderGeometry(1.25, 0.35, 0.5, 24), 0xd6d9dd, 0, 2.35, 0, { smooth: true })
      .add(new THREE.CylinderGeometry(1.1, 1.1, 0.06, 24), 0x7fdcf2, 0, 2.6, 0)
      .add(new THREE.CylinderGeometry(0.14, 0.2, 0.5, 10), 0xc9cdd2, 0, 2.8, 0, { smooth: true });
    for (let i = 0; i < 4; i++) {
      // Benches between the paths, facing the fountain.
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 8;
      const x = Math.sin(angle) * (HUB_RADIUS - 2.5);
      const z = Math.cos(angle) * (HUB_RADIUS - 2.5);
      base.at(x, 0, z, angle);
      base.box(0xb5794a, [2.4, 0.15, 0.8], 0, 0.6, 0).box(0xb5794a, [2.4, 0.7, 0.12], 0, 1, 0.38);
      base.box(0x555b62, [0.15, 0.6, 0.7], -0.95, 0.3, 0).box(0x555b62, [0.15, 0.6, 0.7], 0.95, 0.3, 0);
      colliders.add(x, z, 1.1);
    }
    const mesh = base.mesh();
    mesh.position.y = ground;
    const droplets = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.06, 1),
      new THREE.MeshBasicMaterial({ color: 0xd8f4ff }),
      40,
    );
    droplets.frustumCulled = false; // moves every frame, so its bounds would go stale
    mesh.add(droplets);
    this.group.add(mesh);
    colliders.add(0, 0, 3.2);
    return droplets;
  }
}
