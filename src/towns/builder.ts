import * as THREE from "three";
import type { Colliders } from "../world/colliders";
import { slotAngle, slotCenter, TOWN_RADIUS, type Point } from "../world/layout";
import { sign } from "../world/labels";
import { Sculpt } from "../world/sculpt";

/** Slots a building can stand on without blocking the entrance or the monument. */
export const HOUSE_ANGLES = [52, 88, 124, -52, -88, -124].map((degrees) => (degrees * Math.PI) / 180);
const HOUSE_DISTANCE = 12.8;

/**
 * Builds one town in its own coordinates: the origin is the town center,
 * +Z points to the island hub (where visitors arrive) and -Z is the back.
 */
export class TownBuilder {
  readonly group = new THREE.Group();
  readonly sculpt = new Sculpt();
  private readonly facing: number;
  private readonly center: Point;

  constructor(
    slot: number,
    groundHeight: number,
    private readonly colliders: Colliders,
  ) {
    this.center = slotCenter(slot);
    this.facing = slotAngle(slot) + Math.PI;
    this.group.position.set(this.center.x, groundHeight, this.center.z);
    this.group.rotation.y = this.facing;
  }

  /** Marks a solid circle, in town coordinates. */
  solid(x: number, z: number, radius: number): void {
    const cos = Math.cos(this.facing);
    const sin = Math.sin(this.facing);
    this.colliders.add(this.center.x + x * cos + z * sin, this.center.z - x * sin + z * cos, radius);
  }

  /**
   * Calls `build` for each house spot, with the sculpt origin moved there and +Z facing the center.
   * `place` puts a separate object, such as a sign, at a position relative to the same spot.
   */
  houses(
    radius: number,
    build: (sculpt: Sculpt, index: number, place: (object: THREE.Object3D, x: number, y: number, z: number) => void) => void,
  ): void {
    HOUSE_ANGLES.forEach((angle, index) => {
      const x = Math.sin(angle) * HOUSE_DISTANCE;
      const z = Math.cos(angle) * HOUSE_DISTANCE;
      this.sculpt.at(x, 0, z, angle + Math.PI);
      const spot = new THREE.Group();
      spot.position.set(x, 0, z);
      spot.rotation.y = angle + Math.PI;
      build(this.sculpt, index, (object, ox, oy, oz) => {
        object.position.set(ox, oy, oz);
        spot.add(object);
      });
      if (spot.children.length > 0) this.group.add(spot);
      this.solid(x, z, radius);
    });
    this.sculpt.at(0, 0, 0);
  }

  /** The named gate visitors walk through, tall enough for the camera to pass under. */
  arch(name: string, color: string, textColor: string): void {
    const z = TOWN_RADIUS - 1;
    this.sculpt.at(0, 0, z);
    for (const x of [-5, 5]) {
      this.sculpt.box(0xf4efe6, [0.9, 9, 0.9], x, 4.5, 0).box(color, [1.2, 0.4, 1.2], x, 9.2, 0).ball(color, 0.5, x, 9.8, 0);
      this.sculpt.box(0xd8d2c5, [1.4, 0.7, 1.4], x, 0.35, 0);
      for (const [dx, dz] of [[-0.55, 0.6], [0.55, 0.6], [0.6, -0.5], [-0.6, -0.5]]) {
        this.sculpt.ball(0x57a550, 0.3, x + dx, 0.75, dz).ball(color, 0.13, x + dx, 1.05, dz + 0.1);
      }
      this.solid(x, z, 0.95);
    }
    this.sculpt.box(color, [10, 2, 0.4], 0, 7.9, 0).at(0, 0, 0);
    for (const side of [0, 1]) {
      const board = sign(name, 8.6, 1.6, color, textColor);
      board.position.set(0, 7.9, z + (side ? -0.22 : 0.22));
      board.rotation.y = side * Math.PI;
      this.group.add(board);
    }
  }

  finish(): THREE.Group {
    this.group.add(this.sculpt.mesh());
    return this.group;
  }
}
