import type { Point } from "./layout";

/** Solid objects, treated as upright cylinders. */
export class Colliders {
  private readonly circles: { x: number; z: number; radius: number }[] = [];

  add(x: number, z: number, radius: number): void {
    this.circles.push({ x, z, radius });
  }

  /** Pushes a circle out of everything it overlaps, so movement slides along obstacles. */
  resolve(point: Point, radius: number): void {
    for (const circle of this.circles) {
      const dx = point.x - circle.x;
      const dz = point.z - circle.z;
      const reach = circle.radius + radius;
      const distance = Math.hypot(dx, dz);
      if (distance >= reach || distance === 0) continue;
      point.x = circle.x + (dx / distance) * reach;
      point.z = circle.z + (dz / distance) * reach;
    }
  }
}
