import * as THREE from "three";
import type { Input } from "./input";
import { Pet, type PetKind } from "./pet";
import type { Colliders } from "./world/colliders";
import type { Terrain } from "./world/terrain";

const WALK_SPEED = 9;
const RUN_SPEED = 16;
const JUMP_SPEED = 9;
const GRAVITY = 24;
const RADIUS = 0.7;
/** The pet may paddle in the shallows but not swim out. */
const LOWEST_GROUND = -0.35;

export type PlayerEvent = "step" | "jump" | "land";

export class Player {
  readonly position = new THREE.Vector3();
  heading = Math.PI;
  pet: Pet;
  /** Called when something worth a sound happens. */
  onEvent: (event: PlayerEvent) => void = () => {};
  private readonly velocity = new THREE.Vector3();
  private readonly wanted = new THREE.Vector3();
  private grounded = true;

  constructor(
    kind: PetKind,
    private readonly scene: THREE.Scene,
    private readonly terrain: Terrain,
    private readonly colliders: Colliders,
  ) {
    this.pet = new Pet(kind);
    scene.add(this.pet.group);
    this.teleport(0, 7.5);
  }

  setKind(kind: PetKind): void {
    if (kind === this.pet.kind) return;
    this.pet.dispose();
    this.pet = new Pet(kind);
    this.scene.add(this.pet.group);
    this.place();
  }

  teleport(x: number, z: number): void {
    this.position.set(x, this.terrain.heightAt(x, z), z);
    this.velocity.set(0, 0, 0);
    this.place();
  }

  /** @param cameraYaw direction the camera looks from; movement is relative to it */
  update(delta: number, input: Input, cameraYaw: number): void {
    const { position, velocity, wanted } = this;
    const { x: right, y: forward } = input.move;
    const sin = Math.sin(cameraYaw);
    const cos = Math.cos(cameraYaw);
    wanted.set(right * cos - forward * sin, 0, -right * sin - forward * cos);
    if (wanted.lengthSq() > 0) {
      const target = Math.atan2(wanted.x, wanted.z);
      const turn = Math.atan2(Math.sin(target - this.heading), Math.cos(target - this.heading));
      this.heading += turn * (1 - Math.exp(-12 * delta));
    }
    wanted.multiplyScalar(input.run ? RUN_SPEED : WALK_SPEED);
    velocity.x = THREE.MathUtils.damp(velocity.x, wanted.x, 11, delta);
    velocity.z = THREE.MathUtils.damp(velocity.z, wanted.z, 11, delta);

    const beforeX = position.x;
    const beforeZ = position.z;
    // Each axis separately, so the pet slides along the shoreline instead of sticking to it.
    if (this.terrain.heightAt(position.x + velocity.x * delta, position.z) > LOWEST_GROUND) {
      position.x += velocity.x * delta;
    }
    if (this.terrain.heightAt(position.x, position.z + velocity.z * delta) > LOWEST_GROUND) {
      position.z += velocity.z * delta;
    }
    this.colliders.resolve(position, RADIUS);

    const ground = this.terrain.heightAt(position.x, position.z);
    if (this.grounded && input.wasTapped("Space")) {
      velocity.y = JUMP_SPEED;
      this.grounded = false;
      this.onEvent("jump");
    }
    if (this.grounded) {
      position.y = ground;
    } else {
      velocity.y -= GRAVITY * delta;
      position.y += velocity.y * delta;
      if (position.y <= ground) {
        position.y = ground;
        velocity.y = 0;
        this.grounded = true;
        this.onEvent("land");
      }
    }

    // Real distance covered, so legs stop when walking into a wall.
    const speed = delta > 0 ? Math.hypot(position.x - beforeX, position.z - beforeZ) / delta : 0;
    if (this.pet.animate(delta, speed, !this.grounded)) this.onEvent("step");
    this.place();
  }

  private place(): void {
    this.pet.group.position.copy(this.position);
    this.pet.group.rotation.y = this.heading;
  }
}
