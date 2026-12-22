import * as THREE from "three";
import { Sculpt } from "./world/sculpt";

export type PetKind = "cat" | "dog";

interface Look {
  coat: number;
  belly: number;
  accent: number;
}

const LOOKS: Record<PetKind, Look> = {
  cat: { coat: 0xf0933a, belly: 0xfff0dc, accent: 0xc96a1c },
  dog: { coat: 0xb07a4a, belly: 0xfdf3e4, accent: 0x6e4526 },
};
const DARK = 0x2a2226;
const HIP_HEIGHT = 0.62;

const capsule = (radius: number, length: number): THREE.CapsuleGeometry => new THREE.CapsuleGeometry(radius, length, 6, 14);

/** A cat or dog made of simple shapes, facing +Z with its paws at y = 0. */
export class Pet {
  readonly group = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head: THREE.Mesh;
  private readonly eyes: THREE.Mesh;
  private readonly tail: THREE.Mesh;
  private readonly legs: THREE.Mesh[];
  private stride = 0;
  private time = 0;

  constructor(readonly kind: PetKind) {
    const look = LOOKS[kind];
    const body = new Sculpt(true)
      .add(capsule(0.4, 0.75), look.coat, 0, 0, 0, { rotation: [Math.PI / 2, 0, 0] })
      .ball(look.coat, 0.43, 0, 0.02, 0.3, { scale: [0.96, 1, 0.9] })
      .ball(look.coat, 0.42, 0, 0.01, -0.36, { scale: [1.02, 1, 0.95] })
      .ball(look.belly, 0.36, 0, -0.1, 0.42, { scale: [0.86, 0.95, 0.95] })
      .add(new THREE.TorusGeometry(0.3, 0.06, 8, 20), kind === "cat" ? 0x3aa6d8 : 0xe5484d, 0, 0.26, 0.56, { rotation: [-0.7, 0, 0] })
      .ball(0xffd23f, 0.08, 0, 0.02, 0.83);
    if (kind === "cat") {
      for (const z of [-0.35, -0.08, 0.19]) {
        body.add(new THREE.TorusGeometry(0.385, 0.04, 6, 14, Math.PI * 0.8), look.accent, 0, 0, z, { rotation: [0, 0, Math.PI * 0.1] });
      }
    } else {
      body.ball(look.accent, 0.3, 0.12, 0.16, -0.22, { scale: [1, 0.9, 1.1] });
    }
    const torso = body.mesh();

    const { head, eyes } = kind === "cat" ? catHead(look) : dogHead(look);
    this.head = head;
    this.eyes = eyes;
    this.head.position.set(0, 0.5, 0.72);
    this.head.add(this.eyes);

    this.tail = kind === "cat" ? catTail(look) : dogTail(look);
    this.tail.position.set(0, 0.18, -0.72);

    this.legs = [
      [-0.22, 0.42],
      [0.22, 0.42],
      [-0.22, -0.45],
      [0.22, -0.45],
    ].map(([x, z]) => {
      const leg = new Sculpt(true)
        .add(capsule(0.12, 0.34), look.coat, 0, -0.26, 0)
        .ball(look.coat, 0.19, 0, -0.06, z < 0 ? -0.04 : 0, { scale: [0.8, 1.15, 1.1] })
        .ball(look.belly, 0.155, 0, -0.52, 0.05, { scale: [1, 0.72, 1.25] })
        .ball(look.accent, 0.03, -0.05, -0.51, 0.235, { scale: [0.5, 1.2, 0.6] })
        .ball(look.accent, 0.03, 0.05, -0.51, 0.235, { scale: [0.5, 1.2, 0.6] })
        .mesh();
      leg.position.set(x, HIP_HEIGHT, z);
      return leg;
    });

    this.torso.position.y = HIP_HEIGHT + 0.12;
    this.torso.add(torso, this.head, this.tail);
    this.group.add(this.torso, ...this.legs);
    this.group.scale.setScalar(1.15);
  }

  /**
   * @param speed ground speed in units per second
   * @returns whether a pair of paws touched the ground
   */
  animate(delta: number, speed: number, airborne: boolean): boolean {
    this.time += delta;
    const stepsBefore = Math.floor(this.stride / Math.PI);
    this.stride += delta * (4 + speed * 1.05) * Math.min(speed, 1);
    const effort = Math.min(speed / 12, 1);
    const swing = airborne ? 0 : Math.min(speed / 4, 1) * (0.45 + effort * 0.4);

    // Trot: diagonal legs move together.
    this.legs.forEach((leg, i) => {
      const phase = i === 0 || i === 3 ? 0 : Math.PI;
      const jumpPose = i < 2 ? -0.9 : 0.9;
      const target = airborne ? jumpPose : Math.sin(this.stride + phase) * swing;
      leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, target, 22, delta);
    });

    const breathing = Math.sin(this.time * 2.2) * 0.012;
    this.torso.position.y = HIP_HEIGHT + 0.12 + breathing + Math.abs(Math.sin(this.stride)) * swing * 0.12;
    this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, airborne ? -0.18 : 0, 10, delta);
    this.head.rotation.x = Math.sin(this.stride * 2) * swing * 0.08;
    this.head.rotation.z = speed < 0.5 ? Math.sin(this.time * 0.8) * 0.06 : 0;

    // Dogs wag fast, cats sway slowly.
    const wag = this.kind === "dog" ? Math.sin(this.time * 11) * 0.5 : Math.sin(this.time * 2.1) * 0.35;
    this.tail.rotation.set(this.kind === "cat" ? Math.sin(this.time * 1.3) * 0.12 : 0, 0, wag);

    this.eyes.scale.y = this.time % 3.7 < 0.12 ? 0.1 : 1; // blink
    return !airborne && speed > 1 && Math.floor(this.stride / Math.PI) > stepsBefore;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse((part) => {
      if (part instanceof THREE.Mesh) part.geometry.dispose(); // materials are shared
    });
  }
}

function eyePair(x: number, y: number, z: number, radius: number, iris: number): THREE.Mesh {
  const eyes = new Sculpt(true);
  for (const side of [-1, 1]) {
    eyes
      .ball(iris, radius, side * x, 0, z, { scale: [1, 1.15, 0.5] })
      .ball(DARK, radius * 0.72, side * x, 0, z + radius * 0.3, { scale: [0.8, 1.2, 0.5] })
      .ball(0xffffff, radius * 0.24, side * x + radius * 0.22, radius * 0.4, z + radius * 0.68);
  }
  const mesh = eyes.mesh();
  mesh.position.y = y;
  return mesh;
}

function catHead({ coat, belly, accent }: Look): { head: THREE.Mesh; eyes: THREE.Mesh } {
  const head = new Sculpt(true)
    .ball(coat, 0.46, 0, 0, 0, { scale: [1.1, 0.94, 0.94] })
    .ball(coat, 0.24, -0.27, -0.12, 0.1, { scale: [1.05, 0.9, 1] }) // cheeks
    .ball(coat, 0.24, 0.27, -0.12, 0.1, { scale: [1.05, 0.9, 1] })
    .ball(0xf5a08c, 0.07, -0.33, -0.1, 0.31, { scale: [1, 0.6, 0.4] }) // blush
    .ball(0xf5a08c, 0.07, 0.33, -0.1, 0.31, { scale: [1, 0.6, 0.4] })
    .ball(belly, 0.1, 0, -0.24, 0.32)
    .ball(belly, 0.15, -0.1, -0.13, 0.35, { scale: [1, 0.8, 0.8] })
    .ball(belly, 0.15, 0.1, -0.13, 0.35, { scale: [1, 0.8, 0.8] })
    .ball(0xf27d8d, 0.055, 0, -0.05, 0.48);
  for (const side of [-1, 1]) {
    head
      .add(new THREE.ConeGeometry(0.19, 0.4, 14), coat, side * 0.26, 0.45, 0, { rotation: [0, 0, -side * 0.28], scale: [1, 1, 0.55] })
      .add(new THREE.ConeGeometry(0.12, 0.27, 14), 0xf7b0b5, side * 0.255, 0.42, 0.055, { rotation: [0, 0, -side * 0.28], scale: [1, 1, 0.55] })
      .box(accent, [0.05, 0.16, 0.04], side * 0.09, 0.32, 0.29, { rotation: [-0.75, 0, 0] });
    for (const tilt of [-0.12, 0.08]) {
      head.box(0xffffff, [0.34, 0.012, 0.012], side * 0.36, -0.12 + tilt * 0.5, 0.36, { rotation: [0, side * 0.35, side * tilt] });
    }
  }
  return { head: head.mesh(), eyes: eyePair(0.18, 0.05, 0.38, 0.115, 0x9bdc5a) };
}

function dogHead({ coat, belly, accent }: Look): { head: THREE.Mesh; eyes: THREE.Mesh } {
  const head = new Sculpt(true)
    .ball(coat, 0.44, 0, 0, 0, { scale: [1.02, 0.97, 0.97] })
    .ball(coat, 0.22, -0.22, -0.14, 0.14)
    .ball(coat, 0.22, 0.22, -0.14, 0.14)
    .add(capsule(0.18, 0.2), belly, 0, -0.13, 0.42, { rotation: [Math.PI / 2, 0, 0], scale: [1.1, 1, 0.9] })
    .ball(DARK, 0.095, 0, -0.03, 0.7, { scale: [1.25, 0.85, 0.8] })
    .ball(0xffffff, 0.022, 0.035, 0.015, 0.77)
    .ball(belly, 0.13, 0, 0.27, 0.27, { scale: [0.6, 1.3, 0.6] })
    .ball(0xf27d8d, 0.09, 0, -0.29, 0.55, { scale: [0.8, 0.35, 1.4], rotation: [0.35, 0, 0] });
  for (const side of [-1, 1]) {
    head.add(capsule(0.13, 0.28), accent, side * 0.42, 0.04, -0.03, { rotation: [0, 0, side * 0.22], scale: [0.55, 1, 1.15] });
  }
  return { head: head.mesh(), eyes: eyePair(0.18, 0.1, 0.375, 0.1, 0xffffff) };
}

function catTail({ coat, accent }: Look): THREE.Mesh {
  const tail = new Sculpt(true);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0.1),
    new THREE.Vector3(0, 0.12, -0.25),
    new THREE.Vector3(0, 0.5, -0.4),
    new THREE.Vector3(0, 0.85, -0.3),
    new THREE.Vector3(0, 1, -0.45),
  ]);
  return tail
    .add(new THREE.TubeGeometry(curve, 18, 0.085, 8), coat, 0, 0, 0)
    .ball(accent, 0.11, 0, 1, -0.45)
    .mesh();
}

function dogTail({ coat, belly }: Look): THREE.Mesh {
  return new Sculpt(true)
    .add(new THREE.ConeGeometry(0.12, 0.65, 10), coat, 0, 0.26, -0.16, { rotation: [-0.6, 0, 0] })
    .ball(belly, 0.075, 0, 0.5, -0.33)
    .mesh();
}
