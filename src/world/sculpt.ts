import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clearNearCamera } from "./see-through";
import { bendInWind } from "./wind";

const material = clearNearCamera(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), 3.6);
const treeMaterial = clearNearCamera(
  bendInWind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 0.007),
  7,
);
const flowerMaterial = bendInWind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 0.4);

export interface Placement {
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  /** Rounded shading instead of flat facets. */
  smooth?: boolean;
}

/** Collects colored primitives and merges them into one mesh, so a whole town is one draw call. */
export class Sculpt {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly origin = new THREE.Matrix4();

  /** @param smooth whether parts are shaded round unless they say otherwise */
  constructor(private readonly smooth = false) {}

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
    { rotation = [0, 0, 0], scale = 1, smooth = this.smooth }: Placement = {},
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
    if (!smooth) geometry.computeVertexNormals(); // no shared corners, so every face gets its own normal

    // Each part is a little darker toward its foot, as if light reached it less there.
    const { r, g, b } = new THREE.Color(color);
    const { position } = geometry.attributes;
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    const height = Math.max(max.y - min.y, 0.001);
    const depth = Math.min(height, 1) * 0.3;
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const shade = 1.05 - depth * (1 - (position.getY(i) - min.y) / height);
      colors.set([r * shade, g * shade, b * shade], i * 3);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.parts.push(geometry);
    return this;
  }

  /** A box, with softened edges when it is big enough for them to show. */
  box(
    color: THREE.ColorRepresentation,
    [w, h, d]: [number, number, number],
    x: number,
    y: number,
    z: number,
    placement?: Placement,
  ): this {
    const thinnest = Math.min(w, h, d);
    if (thinnest < 0.3) return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, placement);
    const radius = Math.min(0.14, thinnest * 0.14);
    return this.add(new RoundedBoxGeometry(w, h, d, 1, radius), color, x, y, z, { smooth: true, ...placement });
  }

  ball(color: THREE.ColorRepresentation, radius: number, x: number, y: number, z: number, placement?: Placement): this {
    const detail = radius > 1 ? 28 : radius > 0.2 ? 16 : 9;
    return this.add(new THREE.SphereGeometry(radius, detail, Math.round(detail * 0.65)), color, x, y, z, { smooth: true, ...placement });
  }

  geometry(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;
    return merged;
  }

  mesh(): THREE.Mesh {
    return withShadows(new THREE.Mesh(this.geometry(), material));
  }

  /** @param kind what the copies are: plants sway in the wind */
  instances(count: number, kind: "solid" | "tree" | "flower" = "solid"): THREE.InstancedMesh {
    const look = kind === "tree" ? treeMaterial : kind === "flower" ? flowerMaterial : material;
    return withShadows(new THREE.InstancedMesh(this.geometry(), look, count));
  }
}

function withShadows<T extends THREE.Mesh>(mesh: T): T {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
