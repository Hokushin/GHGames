import * as THREE from "three";
import type { Colliders } from "./colliders";
import { ISLAND_RADIUS, pathDistance, slotAngle, SLOT_COUNT, townDistance } from "./layout";
import { Sculpt } from "./sculpt";
import type { Terrain } from "./terrain";

/** A lighthouse on the coast, between two towns, to steer by. */
export function lighthouse(
  terrain: Terrain,
  colliders: Colliders,
  taken: { x: number; z: number; spacing: number }[],
): THREE.Mesh {
  const angle = slotAngle(SLOT_COUNT / 2 + 0.5);
  const x = Math.sin(angle) * (ISLAND_RADIUS - 11);
  const z = Math.cos(angle) * (ISLAND_RADIUS - 11);
  const smooth = { smooth: true };
  const tower = new Sculpt().add(new THREE.CylinderGeometry(3, 3.5, 1.4, 20), 0xb7b2a8, 0, 0.2, 0);
  const bands = 6;
  for (let i = 0; i < bands; i++) {
    const width = (t: number): number => 2.1 - t * 0.8;
    tower.add(
      new THREE.CylinderGeometry(width((i + 1) / bands), width(i / bands), 2, 24),
      i % 2 ? 0xe4574d : 0xfaf6ee,
      0, 1.9 + i * 2, 0, smooth,
    );
  }
  tower
    .add(new THREE.CylinderGeometry(1.9, 1.6, 0.4, 24), 0x55606b, 0, 13.1, 0)
    .add(new THREE.CylinderGeometry(0.95, 0.95, 1.6, 12), 0xfff0a8, 0, 14.1, 0)
    .add(new THREE.ConeGeometry(1.5, 1.4, 20), 0xe4574d, 0, 15.6, 0, smooth)
    .ball(0x55606b, 0.2, 0, 16.4, 0);
  for (let i = 0; i < 10; i++) {
    const turn = (i / 10) * Math.PI * 2;
    tower.box(0x55606b, [0.09, 0.8, 0.09], Math.sin(turn) * 1.75, 13.6, Math.cos(turn) * 1.75);
  }
  tower.add(new THREE.TorusGeometry(1.75, 0.05, 6, 30), 0x55606b, 0, 14, 0, { rotation: [Math.PI / 2, 0, 0] });
  // Door and windows look toward the hub.
  tower.box(0x7a4a2b, [1, 1.8, 0.3], 0, 1.8, 2).box(0xbfe9ff, [0.5, 0.8, 0.3], 0, 6, 1.68).box(0xbfe9ff, [0.5, 0.8, 0.3], 0, 10, 1.4);
  const mesh = tower.mesh();
  mesh.position.set(x, terrain.heightAt(x, z) - 0.2, z);
  mesh.rotation.y = angle + Math.PI;
  colliders.add(x, z, 3.4);
  taken.push({ x, z, spacing: 6 });
  return mesh;
}

/** Stones set along both sides of every path. */
export function edgingStones(terrain: Terrain, random: () => number): THREE.InstancedMesh {
  const spots: { x: number; z: number }[] = [];
  const consider = (x: number, z: number): void => {
    const gap = pathDistance(x, z);
    // Skip where another path crosses.
    if (gap > -0.15 && gap < 0.6 && townDistance(x, z) > 0.4) spots.push({ x, z });
  };
  const beside = 2.15;
  for (let slot = 0; slot < SLOT_COUNT; slot++) {
    const angle = slotAngle(slot);
    for (let along = 11; along < 58; along += 1.7) {
      for (const side of [-beside, beside]) {
        const at = along + random() * 0.9;
        consider(Math.sin(angle) * at + Math.cos(angle) * side, Math.cos(angle) * at - Math.sin(angle) * side);
      }
    }
  }
  for (const radius of [44 - beside, 44 + beside]) {
    const count = Math.round((radius * Math.PI * 2) / 1.9);
    for (let i = 0; i < count; i++) {
      const angle = ((i + random() * 0.5) / count) * Math.PI * 2;
      consider(Math.sin(angle) * radius, Math.cos(angle) * radius);
    }
  }
  const stones = new Sculpt()
    .add(new THREE.DodecahedronGeometry(0.24), 0xc9c4b8, 0, 0.05, 0, { scale: [1.3, 0.7, 1] })
    .instances(spots.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  spots.forEach(({ x, z }, i) => {
    dummy.position.set(x, terrain.heightAt(x, z), z);
    dummy.rotation.y = random() * Math.PI * 2;
    dummy.scale.setScalar(0.75 + random() * 0.6);
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
    stones.setColorAt(i, color.setScalar(0.85 + random() * 0.2));
  });
  stones.castShadow = false; // too small for their shadows to be worth drawing
  return stones;
}

/** Lanterns along the way to each town. */
export function lamps(terrain: Terrain, colliders: Colliders): THREE.Mesh {
  const posts = new Sculpt();
  for (let slot = 0; slot < SLOT_COUNT; slot++) {
    const angle = slotAngle(slot);
    [18, 34, 53].forEach((along, i) => {
      const side = i % 2 ? 2.9 : -2.9;
      const x = Math.sin(angle) * along + Math.cos(angle) * side;
      const z = Math.cos(angle) * along - Math.sin(angle) * side;
      posts
        .at(x, terrain.heightAt(x, z), z, angle)
        .add(new THREE.CylinderGeometry(0.22, 0.28, 0.3, 8), 0x3d4a57, 0, 0.12, 0)
        .add(new THREE.CylinderGeometry(0.075, 0.1, 2.7, 8), 0x3d4a57, 0, 1.4, 0, { smooth: true })
        .box(0xffe08a, [0.36, 0.46, 0.36], 0, 2.95, 0)
        .box(0x3d4a57, [0.46, 0.07, 0.46], 0, 2.7, 0)
        .add(new THREE.ConeGeometry(0.4, 0.3, 4), 0x3d4a57, 0, 3.32, 0, { rotation: [0, Math.PI / 4, 0] });
      colliders.add(x, z, 0.3);
    });
  }
  return posts.mesh();
}
