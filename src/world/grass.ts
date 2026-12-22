import * as THREE from "three";
import { clearance, ISLAND_RADIUS } from "./layout";
import { ON_PHONE } from "./quality";
import { noise } from "./random";
import type { Terrain } from "./terrain";
import { bendInWind } from "./wind";

const TUFTS = ON_PHONE ? 7000 : 22000;
/** Tufts are drawn in square patches, so the ones out of view cost nothing. */
const PATCH = 32;

/** A few thin blades, pale so that each copy can take on the color of the ground it grows from. */
function tuft(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const blades = 5;
  for (let i = 0; i < blades; i++) {
    const angle = (i / blades) * Math.PI * 2 + i;
    const out = 0.05 + (i % 3) * 0.05;
    const x = Math.cos(angle) * out;
    const z = Math.sin(angle) * out;
    const width = 0.045;
    const height = 0.3 + (i % 3) * 0.1;
    const sideX = -Math.sin(angle) * width;
    const sideZ = Math.cos(angle) * width;
    positions.push(x - sideX, 0, z - sideZ, x + sideX, 0, z + sideZ, x + Math.cos(angle) * 0.13, height, z + Math.sin(angle) * 0.13);
    colors.push(0.86, 0.86, 0.8, 0.86, 0.86, 0.8, 1.35, 1.3, 0.95);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  // Facing up like the ground, so blades are lit the same and blend in.
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return geometry;
}

export function growGrass(terrain: Terrain, random: () => number): THREE.Group {
  const patches = new Map<string, { matrix: THREE.Matrix4; color: THREE.Color }[]>();
  const dummy = new THREE.Object3D();
  let grown = 0;
  for (let attempt = 0; attempt < TUFTS * 4 && grown < TUFTS; attempt++) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * ISLAND_RADIUS;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    if (random() > noise(x * 0.09 + 9, z * 0.09) * 1.5 - 0.1) continue; // grows in drifts
    const y = terrain.heightAt(x, z);
    if (y < 1.85 || clearance(x, z) < 0.35) continue;
    dummy.position.set(x, y - 0.02, z);
    dummy.rotation.y = random() * Math.PI * 2;
    dummy.scale.set(1, 0.7 + random() * 0.8, 1).multiplyScalar(0.9 + random() * 0.5);
    dummy.updateMatrix();
    const [r, g, b] = terrain.colorAt(x, z);
    const key = `${Math.floor(x / PATCH)},${Math.floor(z / PATCH)}`;
    const patch = patches.get(key) ?? [];
    patches.set(key, patch);
    patch.push({
      matrix: dummy.matrix.clone(),
      color: new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace),
    });
    grown++;
  }

  const geometry = tuft();
  const material = bendInWind(
    new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 }),
    0.5,
  );
  // Blades seen from behind would otherwise be lit as if from below.
  const sway = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    sway(shader, renderer);
    const normals = THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0");
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", normals);
  };
  const group = new THREE.Group();
  for (const tufts of patches.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, tufts.length);
    tufts.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
