const GAME_KEYS = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

/** Movement and actions from the keyboard and the on-screen controls. Keys go by physical position, so WASD works on any layout. */
export class Input {
  private readonly held = new Set<string>();
  /** Pressed since the last frame, so a tap shorter than one frame still counts. */
  private readonly tapped = new Set<string>();
  private active = true;
  private stick = { x: 0, y: 0 };
  /** Set by the on-screen run button. */
  running = false;

  constructor() {
    window.addEventListener("keydown", (event) => {
      if (!this.active || event.ctrlKey || event.metaKey || event.altKey) return;
      if (GAME_KEYS.has(event.code)) event.preventDefault();
      if (event.repeat) return;
      this.held.add(event.code);
      this.tapped.add(event.code);
    });
    window.addEventListener("keyup", (event) => this.held.delete(event.code));
    // Keyup never arrives if focus is lost mid-press, which would leave keys stuck.
    window.addEventListener("blur", () => {
      this.held.clear();
      this.setStick(0, 0);
    });
  }

  /** Turned off while a menu or a town's game has the keyboard. */
  set enabled(value: boolean) {
    this.active = value;
    this.held.clear();
    this.tapped.clear();
    this.setStick(0, 0);
  }

  isDown(...codes: string[]): boolean {
    return codes.some((code) => this.held.has(code) || this.tapped.has(code));
  }

  wasTapped(...codes: string[]): boolean {
    return codes.some((code) => this.tapped.has(code));
  }

  /** Call once at the end of every frame. */
  endFrame(): void {
    this.tapped.clear();
  }

  /** Counts as a key press, for on-screen buttons. */
  tap(code: string): void {
    if (this.active) this.tapped.add(code);
  }

  /** Joystick position: x to the right and y forward, at most 1 long. */
  setStick(x: number, y: number): void {
    this.stick = this.active ? { x, y } : { x: 0, y: 0 };
  }

  /** Where the player wants to go, from keys or joystick: x to the right and y forward, at most 1 long. */
  get move(): { x: number; y: number } {
    const x = this.axis(["KeyA", "ArrowLeft"], ["KeyD", "ArrowRight"]);
    const y = this.axis(["KeyS", "ArrowDown"], ["KeyW", "ArrowUp"]);
    const length = Math.hypot(x, y);
    return length > 0 ? { x: x / length, y: y / length } : this.stick;
  }

  get run(): boolean {
    return this.running || this.isDown("ShiftLeft", "ShiftRight");
  }

  private axis(negative: string[], positive: string[]): number {
    return Number(this.isDown(...positive)) - Number(this.isDown(...negative));
  }
}
