import * as THREE from "three";
import { clearance, ISLAND_RADIUS } from "./layout";
import { Sculpt } from "./sculpt";
import type { Terrain } from "./terrain";

const BUTTERFLIES = 26;
const GULLS = 7;

/** A pair of wings hinged along z, as two separate instances: `side` is -1 or 1. */
function flap(dummy: THREE.Object3D, side: number, angle: number, heading: number): void {
  dummy.rotation.set(0, heading, 0);
  dummy.rotateZ(side * angle);
  dummy.scale.x = side * Math.abs(dummy.scale.y);
  dummy.updateMatrix();
}

/** Butterflies over the meadows, gulls over the coast and sailboats out at sea. */
export class Wildlife {
  readonly group = new THREE.Group();
  private readonly butterflies: THREE.InstancedMesh;
  private readonly homes: THREE.Vector3[] = [];
  private readonly gulls: THREE.InstancedMesh;
  private readonly boats: THREE.Mesh[] = [];
  private readonly dummy = new THREE.Object3D();

  constructor(terrain: Terrain, random: () => number) {
    while (this.homes.length < BUTTERFLIES) {
      const angle = random() * Math.PI * 2;
      const radius = 12 + random() * 85;
      const x = Math.sin(angle) * radius;
      const z = Math.cos(angle) * radius;
      const y = terrain.heightAt(x, z);
      if (y > 1.9 && y < 6 && clearance(x, z) > 1) this.homes.push(new THREE.Vector3(x, y + 1, z));
    }
    const wing = new THREE.BufferGeometry();
    // prettier-ignore
    wing.setAttribute("position", new THREE.Float32BufferAttribute([
      0, 0, 0.04, 0.2, 0, 0.2, 0.22, 0, 0.02,
      0, 0, -0.02, 0.22, 0, 0, 0.13, 0, -0.17,
    ], 3));
    const both = { side: THREE.DoubleSide };
    this.butterflies = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial(both), BUTTERFLIES * 2);
    const colors = [0xffa53d, 0x8fd3ff, 0xfff3b0, 0xff9ecb].map((hex) => new THREE.Color(hex));
    for (let i = 0; i < BUTTERFLIES * 2; i++) this.butterflies.setColorAt(i, colors[(i >> 1) % colors.length]);

    const gullWing = new THREE.BufferGeometry();
    // prettier-ignore
    gullWing.setAttribute("position", new THREE.Float32BufferAttribute([
      0, 0, 0.5, 0, 0, -0.5, 1, 0.12, 0.05,
      1, 0.12, 0.05, 0, 0, -0.5, 1.9, -0.08, -0.45,
    ], 3));
    this.gulls = new THREE.InstancedMesh(gullWing, new THREE.MeshBasicMaterial({ ...both, color: 0xf7fafc }), GULLS * 2);
    // They move every frame, so bounds computed once would hide them.
    this.butterflies.frustumCulled = this.gulls.frustumCulled = false;

    for (const color of [0xffffff, 0xff7a55, 0xffd23f, 0x7fe0cf]) {
      const boat = new Sculpt()
        .ball(0xa8623a, 1, 0, 0.35, 0, { scale: [1, 0.62, 2.6] })
        .box(0xd9a874, [1.5, 0.12, 4], 0, 0.75, 0)
        .add(new THREE.CylinderGeometry(0.07, 0.09, 6, 8), 0x7a4a2b, 0, 3.7, 0.3)
        .add(sail(3, 5), color, 0, 1.3, 0.15)
        .add(sail(-1.7, 4), 0xfffaf0, 0, 1.3, 0.5)
        .mesh();
      this.boats.push(boat);
    }
    this.group.add(this.butterflies, this.gulls, ...this.boats);
  }

  update(time: number): void {
    const { dummy } = this;
    this.homes.forEach((home, i) => {
      const t = time * 0.45 + i * 7;
      dummy.position.set(home.x + Math.sin(t) * 2.4 + Math.sin(t * 2.7), home.y + Math.sin(t * 3.1) * 0.35, home.z + Math.cos(t * 0.8) * 2.4);
      const heading = Math.atan2(Math.cos(t) * 2.4, -Math.sin(t * 0.8) * 1.9);
      const beat = 0.35 + Math.sin(time * 15 + i) * 0.85;
      for (const side of [-1, 1]) {
        dummy.scale.setScalar(1.15);
        flap(dummy, side, beat, heading);
        this.butterflies.setMatrixAt(i * 2 + (side + 1) / 2, dummy.matrix);
      }
    });
    this.butterflies.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < GULLS; i++) {
      const direction = i % 2 ? 1 : -1;
      const angle = time * 0.05 * direction + i * 2.1;
      const radius = ISLAND_RADIUS - 6 + Math.sin(time * 0.13 + i * 3) * 16;
      dummy.position.set(Math.sin(angle) * radius, 19 + (i % 3) * 4 + Math.sin(time * 0.4 + i) * 1.5, Math.cos(angle) * radius);
      const gliding = Math.sin(time * 0.5 + i * 1.7) > 0.1;
      for (const side of [-1, 1]) {
        dummy.scale.setScalar(0.9);
        flap(dummy, side, gliding ? 0.12 : Math.sin(time * 7 + i) * 0.45, angle + (direction * Math.PI) / 2);
        this.gulls.setMatrixAt(i * 2 + (side + 1) / 2, dummy.matrix);
      }
    }
    this.gulls.instanceMatrix.needsUpdate = true;

    this.boats.forEach((boat, i) => {
      const angle = time * 0.008 * (1 + i * 0.15) + i * 1.65 + 2.6;
      const radius = ISLAND_RADIUS + 38 + (i % 2) * 24;
      boat.position.set(Math.sin(angle) * radius, Math.sin(time * 0.9 + i) * 0.14 - 0.1, Math.cos(angle) * radius);
      boat.rotation.set(Math.sin(time * 0.7 + i) * 0.03, angle + Math.PI / 2, Math.sin(time * 0.8 + i * 2) * 0.06);
    });
  }
}

/** A triangular sail in the plane of the boat, `length` long toward the back (or front when negative). */
function sail(length: number, height: number): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const back = -length * 0.7;
  const corners = [
    [0, 0, 0],
    [0, height, 0],
    [0.35 * Math.sign(length), 0.15, back],
  ];
  // Both sides, since the shared material hides back faces
  const positions = [0, 1, 2, 2, 1, 0].flatMap((corner) => corners[corner]);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Array<number>(12).fill(0), 2));
  return geometry;
}
