import * as THREE from "three";

/** The glowing gateway in the middle of a town. Standing near it lets the player start the game. */
export class Portal {
  readonly group = new THREE.Group();
  private readonly swirl: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private readonly sparks: THREE.Group;

  constructor(color: string) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.26, 12, 40),
      new THREE.MeshStandardMaterial({ color: 0xfff6e0, roughness: 0.5 }),
    );
    ring.castShadow = true;
    const step = new THREE.Mesh(
      new THREE.CylinderGeometry(2.5, 2.8, 0.3, 28),
      new THREE.MeshStandardMaterial({ color: 0xeae4d8 }),
    );
    step.position.y = -1.95;
    step.receiveShadow = true;
    this.swirl = new THREE.Mesh(
      new THREE.CircleGeometry(1.75, 32),
      new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.sparks = new THREE.Group();
    const spark = new THREE.OctahedronGeometry(0.16);
    const sparkMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(spark, sparkMaterial);
      const angle = (i / 6) * Math.PI * 2;
      mesh.position.set(Math.cos(angle) * 1.25, Math.sin(angle) * 1.25, 0);
      this.sparks.add(mesh);
    }
    this.group.add(ring, step, this.swirl, this.sparks);
    this.group.position.y = 2.1;
  }

  update(time: number, near: boolean): void {
    this.swirl.material.opacity = (near ? 0.8 : 0.5) + Math.sin(time * 3) * 0.12;
    this.sparks.rotation.z = time * (near ? 2.4 : 0.9);
  }
}
