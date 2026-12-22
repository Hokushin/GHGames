import { el } from "./dom";
import type { Input } from "./input";

/** How far the joystick knob travels, in CSS pixels. */
const REACH = 46;

/**
 * Marks the page as touch-driven while the player uses a finger, which shows the on-screen controls.
 * Follows what is actually used, so laptops with a touch screen get the right controls either way.
 */
export function trackTouch(): void {
  const set = (touch: boolean): void => void document.body.classList.toggle("touch", touch);
  set(matchMedia("(pointer: coarse)").matches);
  window.addEventListener("pointerdown", (event) => set(event.pointerType === "touch"), { capture: true });
}

/** On-screen joystick with run and jump buttons. */
export class TouchControls {
  readonly root: HTMLElement;
  private readonly knob = el("div", "knob");
  private readonly stick = el("div", "stick", this.knob);
  private pointer: number | null = null;

  constructor(private readonly input: Input) {
    const { stick } = this;
    stick.setAttribute("aria-label", "Move");
    stick.addEventListener("pointerdown", (event) => {
      if (this.pointer !== null) return;
      this.pointer = event.pointerId;
      stick.setPointerCapture(event.pointerId);
      this.steer(event);
    });
    stick.addEventListener("pointermove", (event) => {
      if (event.pointerId === this.pointer) this.steer(event);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      stick.addEventListener(type, (event) => {
        if (event.pointerId === this.pointer) this.release();
      });
    }

    const run = el("button", "round", "Run");
    run.type = "button";
    run.setAttribute("aria-pressed", "false");
    // A switch rather than a hold, which would tie up the thumb that jumps.
    run.addEventListener("pointerdown", () => {
      input.running = !input.running;
      run.setAttribute("aria-pressed", String(input.running));
    });
    const jump = el("button", "round big", "Jump");
    jump.type = "button";
    jump.addEventListener("pointerdown", () => input.tap("Space")); // on touch, not on release
    this.root = el("div", "touch-controls", stick, el("div", "touch-buttons", run, jump));
  }

  /** Lets go of the joystick, e.g. when a game opens under the player's thumb. */
  release(): void {
    this.pointer = null;
    this.input.setStick(0, 0);
    this.knob.style.translate = "";
  }

  private steer(event: PointerEvent): void {
    const bounds = this.stick.getBoundingClientRect();
    let x = (event.clientX - bounds.left - bounds.width / 2) / REACH;
    let y = (event.clientY - bounds.top - bounds.height / 2) / REACH;
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    this.knob.style.translate = `${x * REACH}px ${y * REACH}px`;
    // A small dead zone, so a resting thumb does not creep.
    if (length < 0.15) this.input.setStick(0, 0);
    else this.input.setStick(x, -y);
  }
}
