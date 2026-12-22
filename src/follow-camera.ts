import * as THREE from "three";
import type { Terrain } from "./world/terrain";

const { clamp } = THREE.MathUtils;

/** Orbits the player: drag to look around, wheel or pinch to zoom. */
export class FollowCamera {
  readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
  /** 0 places the camera on the +Z side of the player. */
  yaw = 0;
  private pitch = 0.3;
  private distance = 11;
  /** Fingers, or the mouse, dragging on the island. */
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private readonly focus = new THREE.Vector3();

  constructor(
    canvas: HTMLCanvasElement,
    private readonly terrain: Terrain,
  ) {
    canvas.addEventListener("pointerdown", (event) => {
      canvas.setPointerCapture(event.pointerId);
      this.fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    });
    canvas.addEventListener("pointermove", (event) => {
      const finger = this.fingers.get(event.pointerId);
      if (!finger) return;
      const spread = this.spread();
      const dx = event.clientX - finger.x;
      const dy = event.clientY - finger.y;
      finger.x = event.clientX;
      finger.y = event.clientY;
      if (this.fingers.size > 1) {
        if (spread > 0 && this.spread() > 0) this.zoom(spread / this.spread());
        return;
      }
      this.yaw -= dx * 0.005;
      this.pitch = clamp(this.pitch + dy * 0.004, 0.08, 1.35);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      canvas.addEventListener(type, (event) => this.fingers.delete(event.pointerId));
    }
    canvas.addEventListener(
      "wheel",
      (event) => {
        event.preventDefault();
        this.zoom(Math.exp(event.deltaY * 0.001));
      },
      { passive: false },
    );
  }

  private zoom(factor: number): void {
    this.distance = clamp(this.distance * factor, 5, 28);
  }

  /** Distance between the first two fingers. */
  private spread(): number {
    const [a, b] = this.fingers.values();
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  /** @param steer -1..1, swings the camera gently toward where the player is turning */
  update(delta: number, target: THREE.Vector3, steer: number, snap = false): void {
    this.yaw -= steer * 1.1 * delta;
    const follow = snap ? 1 : 1 - Math.exp(-9 * delta);
    this.focus.x += (target.x - this.focus.x) * follow;
    this.focus.y += (target.y + 1.6 - this.focus.y) * follow;
    this.focus.z += (target.z - this.focus.z) * follow;

    const flat = Math.cos(this.pitch) * this.distance;
    const { position } = this.camera;
    position.set(
      this.focus.x + Math.sin(this.yaw) * flat,
      this.focus.y + Math.sin(this.pitch) * this.distance,
      this.focus.z + Math.cos(this.yaw) * flat,
    );
    position.y = Math.max(position.y, this.terrain.heightAt(position.x, position.z) + 0.8, 0.8);
    this.camera.lookAt(this.focus);
  }
}
