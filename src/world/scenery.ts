import * as THREE from "three";
import type { Colliders } from "./colliders";
import { clearance, HUB_RADIUS, WORLD_SIZE } from "./layout";
import { seededRandom } from "./random";
import { Sculpt } from "./sculpt";
import type { Terrain } from "./terrain";

function roundTree(): Sculpt {
  return new Sculpt()
    .add(new THREE.CylinderGeometry(0.22, 0.34, 2, 7), 0x8a5a3b, 0, 1, 0)
    .add(new THREE.IcosahedronGeometry(1.5, 1), 0x4f9e4a, 0, 3, 0)
    .add(new THREE.IcosahedronGeometry(1.05, 1), 0x66b558, 0.6, 3.9, 0.3);
}

function pineTree(): Sculpt {
  return new Sculpt()
    .add(new THREE.CylinderGeometry(0.2, 0.3, 1.2, 7), 0x7a4f34, 0, 0.6, 0)
    .add(new THREE.ConeGeometry(1.6, 2.2, 8), 0x2f7d4f, 0, 2.1, 0)
    .add(new THREE.ConeGeometry(1.25, 1.9, 8), 0x378a58, 0, 3.3, 0)
    .add(new THREE.ConeGeometry(0.85, 1.6, 8), 0x429a64, 0, 4.4, 0);
}

function palmTree(): Sculpt {
  const palm = new Sculpt();
  for (let i = 0; i < 5; i++) {
    palm.add(new THREE.CylinderGeometry(0.2, 0.27, 1, 7), i % 2 ? 0xa9794f : 0x9a6c45, i * i * 0.05, 0.45 + i * 0.9, 0, {
      rotation: [0, 0, -i * 0.09],
    });
  }
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    palm.add(new THREE.ConeGeometry(0.38, 2.6, 4), i % 2 ? 0x4fae5a : 0x3f9a4c, 0.95 + Math.cos(angle) * 1.1, 4.35, Math.sin(angle) * 1.1, {
      rotation: [0, -angle, -Math.PI / 2 - 0.35], // lay it flat pointing outward, drooping
      scale: [0.35, 1, 1],
    });
  }
  return palm.ball(0x6b4226, 0.22, 1.1, 4.1, 0.2).ball(0x6b4226, 0.22, 0.8, 4.1, -0.2);
}

function rock(): Sculpt {
  return new Sculpt()
    .add(new THREE.DodecahedronGeometry(0.8), 0x9a9c9e, 0, 0.3, 0, { scale: [1, 0.75, 1] })
    .add(new THREE.DodecahedronGeometry(0.45), 0x85888b, 0.7, 0.15, 0.3);
}

function flower(petals: number): Sculpt {
  return new Sculpt()
    .add(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 4), 0x4b8f3c, 0, 0.2, 0)
    .add(new THREE.IcosahedronGeometry(0.14), petals, 0, 0.44, 0, { scale: [1, 0.6, 1] });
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
}

function water(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(700, 64),
    new THREE.MeshStandardMaterial({ color: 0x2fa8d8, transparent: true, opacity: 0.82, roughness: 0.25 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

function clouds(random: () => number): THREE.InstancedMesh {
  const count = 26;
  const mesh = new THREE.InstancedMesh(
    new Sculpt()
      .add(new THREE.IcosahedronGeometry(4, 1), 0xffffff, 0, 0, 0, { scale: [1.3, 0.7, 1] })
      .add(new THREE.IcosahedronGeometry(3, 1), 0xffffff, 4.5, -0.4, 0.6, { scale: [1.2, 0.7, 1] })
      .add(new THREE.IcosahedronGeometry(3, 1), 0xffffff, -4.5, -0.5, -0.4, { scale: [1.2, 0.65, 1] })
      .geometry(),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, fog: false }),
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
  private readonly water = water();
  private readonly clouds: THREE.InstancedMesh;
  private readonly droplets: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();

  constructor(terrain: Terrain, colliders: Colliders) {
    const random = seededRandom(20261222);
    const taken: { x: number; z: number; spacing: number }[] = [];
    const scatters: Scatter[] = [
      { model: palmTree(), count: 46, heights: [0.6, 1.5], gap: 3, spacing: 3, solid: 0.4 },
      { model: roundTree(), count: 130, heights: [1.9, 6], gap: 2.5, spacing: 2.4, solid: 0.5 },
      { model: pineTree(), count: 100, heights: [3.2, 12], gap: 3, spacing: 2.2, solid: 0.5 },
      { model: rock(), count: 45, heights: [0.4, 9], gap: 2, spacing: 2, solid: 0.9 },
      ...[0xff6f91, 0xffd93d, 0xffffff, 0xb388ff].map(
        (color): Scatter => ({ model: flower(color), count: 110, heights: [1.9, 7], gap: 0.6, spacing: 0.6 }),
      ),
    ];
    for (const scatter of scatters) this.group.add(this.scatter(scatter, terrain, colliders, random, taken));

    this.clouds = clouds(random);
    this.group.add(this.water, this.clouds);
    this.droplets = this.fountain(terrain.heightAt(0, 0), colliders);
  }

  update(time: number): void {
    this.water.position.y = Math.sin(time * 0.7) * 0.09; // gentle tide on the beach
    this.clouds.rotation.y = time * 0.004;
    const { dummy, droplets } = this;
    for (let i = 0; i < droplets.count; i++) {
      const t = (time * 0.8 + i / droplets.count) % 1;
      const angle = i * 2.4;
      dummy.position.set(Math.cos(angle) * t * 1.8, 2.6 + 3.2 * t - 5.2 * t * t, Math.sin(angle) * t * 1.8);
      dummy.updateMatrix();
      droplets.setMatrixAt(i, dummy.matrix);
    }
    droplets.instanceMatrix.needsUpdate = true;
  }

  private scatter(
    { model, count, heights, gap, spacing, solid }: Scatter,
    terrain: Terrain,
    colliders: Colliders,
    random: () => number,
    taken: { x: number; z: number; spacing: number }[],
  ): THREE.InstancedMesh {
    const mesh = model.instances(count);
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
    mesh.castShadow = solid !== undefined;
    return mesh;
  }

  /** The hub fountain. Returns its droplets, which are animated. */
  private fountain(ground: number, colliders: Colliders): THREE.InstancedMesh {
    const base = new Sculpt()
      .add(new THREE.CylinderGeometry(3, 3.2, 0.8, 20), 0xcfd3d8, 0, 0.4, 0)
      .add(new THREE.CylinderGeometry(2.6, 2.6, 0.1, 20), 0x58c4ec, 0, 0.82, 0)
      .add(new THREE.CylinderGeometry(0.4, 0.6, 2, 10), 0xb9bec5, 0, 1.4, 0)
      .add(new THREE.CylinderGeometry(1.1, 0.4, 0.4, 14), 0xcfd3d8, 0, 2.4, 0);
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
      new THREE.IcosahedronGeometry(0.07),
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
