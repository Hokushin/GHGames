import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const flatMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
const smoothMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

export interface Placement {
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
}

/** Collects colored primitives and merges them into one mesh, so a whole town is one draw call. */
export class Sculpt {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly origin = new THREE.Matrix4();

  /** Following parts are placed relative to this spot. */
  at(x: number, y: number, z: number, rotationY = 0): this {
    this.origin.makeRotationY(rotationY).setPosition(x, y, z);
    return this;
  }

  add(
    source: THREE.BufferGeometry,
    color: THREE.ColorRepresentation,
    x: number,
    y: number,
    z: number,
    { rotation = [0, 0, 0], scale = 1 }: Placement = {},
  ): this {
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    source.dispose();
    geometry.deleteAttribute("uv");
    const size = typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
      size,
    );
    geometry.applyMatrix4(local.premultiply(this.origin));

    const { r, g, b } = new THREE.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.parts.push(geometry);
    return this;
  }

  box(
    color: THREE.ColorRepresentation,
    [w, h, d]: [number, number, number],
    x: number,
    y: number,
    z: number,
    placement?: Placement,
  ): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, placement);
  }

  ball(color: THREE.ColorRepresentation, radius: number, x: number, y: number, z: number, placement?: Placement): this {
    return this.add(new THREE.SphereGeometry(radius, 18, 12), color, x, y, z, placement);
  }

  geometry(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;
    return merged;
  }

  mesh(smooth = false): THREE.Mesh {
    const mesh = new THREE.Mesh(this.geometry(), smooth ? smoothMaterial : flatMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  instances(count: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.geometry(), flatMaterial, count);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
