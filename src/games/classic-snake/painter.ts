import { shortest, SIZE, type Cell, type Garden, type Snake } from "./logic";

interface Look {
  name: string;
  main: string;
  light: string;
  dark: string;
}

/** By snake id. The player is first. */
export const LOOKS: readonly Look[] = [
  { name: "yellow", main: "#ffc928", light: "#fff0a0", dark: "#9a5a00" },
  { name: "blue", main: "#3f8cff", light: "#a9d0ff", dark: "#123f8f" },
  { name: "purple", main: "#9a5cf0", light: "#dcc2ff", dark: "#45208a" },
  { name: "pink", main: "#ff6fb5", light: "#ffd0e6", dark: "#982060" },
  { name: "orange", main: "#ff7d33", light: "#ffd0a6", dark: "#93380a" },
  { name: "turquoise", main: "#18c3c9", light: "#adf6f2", dark: "#085f6b" },
  { name: "white", main: "#eef1f7", light: "#ffffff", dark: "#66708a" },
  { name: "black", main: "#454b61", light: "#8d96b5", dark: "#161a28" },
];

const LAWN = "#79c05a";
const LAWN_LIGHT = "#83ca63";
const PETALS = ["#ffffff", "#ffe27a", "#f7b6d8", "#c9b8ff"];
/** Squares visible across the shorter side of the screen. */
const VIEW = 16;
/** The lawn repeats after this many squares, which must fit evenly into the garden. */
const PATCH = 24;
const TURN = Math.PI * 2;

/** Outline, skin and burst colors. */
const RED = { dark: "#8f1622", main: "#e8313c", burst: ["#ff5a4f", "#ffd9c9", "#8fdc6a"] };
const GOLD = { dark: "#a86400", main: "#ffc21f", burst: ["#ffd84a", "#fff6c2", "#ff9f1a"] };

interface Point {
  x: number;
  y: number;
}

interface Bit extends Point {
  vx: number;
  vy: number;
  size: number;
  color: string;
  age: number;
}

/** A fixed random number from 0 to 1 for a square of the garden. */
function speckle(col: number, row: number, salt: number): number {
  const value = Math.sin(col * 127.1 + row * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

const wrap = (value: number): number => ((value % SIZE) + SIZE) % SIZE;

/** Draws the garden around the player. Positions are in squares, with a square's middle at whole numbers. */
export class Painter {
  private width = 0;
  private height = 0;
  private cell = 1;
  private camera: Point = { x: 0, y: 0 };
  private seconds = 0;
  private bits: Bit[] = [];
  private cheer = { text: "", age: 9 };
  /** Swallowed apples sliding down each snake, as distances from its head. */
  private readonly meals = new Map<Snake, number[]>();
  private readonly angles = new Map<Snake, number>();
  private readonly grown = new WeakMap<Cell, number>();
  private readonly screen: CanvasRenderingContext2D;
  /** Where the drawing helpers draw: the screen, except while the lawn is being prepared. */
  private context: CanvasRenderingContext2D;
  private readonly lawn = document.createElement("canvas");
  private density = 1;

  constructor(screen: CanvasRenderingContext2D) {
    this.screen = this.context = screen;
  }

  resize(width: number, height: number, density: number): void {
    this.width = width;
    this.height = height;
    // The view must stay smaller than the garden, or things would show up twice.
    const cell = Math.max(Math.min(width, height) / VIEW, Math.max(width, height) / (SIZE - 8));
    // A whole number of pixels, so copies of the lawn meet without a seam
    const patch = Math.max(1, Math.round(cell * PATCH * density));
    this.cell = patch / PATCH / density;
    this.density = density;
    this.screen.setTransform(density, 0, 0, density, 0, 0);
    if (this.lawn.width !== patch) this.prepareLawn(patch);
  }

  reset(garden: Garden): void {
    const [head] = garden.player.body;
    this.camera = { x: head.col, y: head.row };
    this.bits = [];
    this.cheer.age = 9;
    this.meals.clear();
    this.angles.clear();
    for (const apple of garden.apples) this.grown.set(apple, -9);
  }

  ate(snake: Snake, at: Cell, golden: boolean): void {
    this.meals.set(snake, [...(this.meals.get(snake) ?? []), 0]);
    this.burst(at, golden ? GOLD.burst : RED.burst, golden ? 36 : 9);
    if (golden && snake.id === 0) this.cheer = { text: "Double length!", age: 0 };
  }

  crashed(snake: Snake): void {
    const { main, light, dark } = LOOKS[snake.id];
    for (const cell of snake.body) this.burst(cell, [main, light, dark], 5);
    this.meals.delete(snake);
    this.angles.delete(snake);
  }

  /** @param progress how far the snakes are between their last step and the next, from 0 to 1 */
  draw(garden: Garden, progress: number, delta: number): void {
    const { context, camera } = this;
    this.seconds += delta;
    const [head] = this.path(garden.player, progress);
    const follow = 1 - Math.exp(-9 * delta);
    camera.x = wrap(camera.x + (head.x - camera.x) * follow);
    camera.y = wrap(camera.y + (head.y - camera.y) * follow);

    this.drawLawn();
    for (const apple of garden.apples) this.drawApple(apple);
    if (garden.golden) this.drawApple(garden.golden, true);
    const alive = garden.snakes.filter((snake) => snake.alive || snake === garden.player);
    for (const snake of alive.reverse()) this.drawSnake(snake, progress, delta); // the player last, on top
    this.drawBits(delta);

    // Darker toward the edges, which draws the eye to the middle
    const { width, height } = this;
    const shade = context.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.45, width / 2, height / 2, Math.hypot(width, height) * 0.55);
    shade.addColorStop(0, "rgba(16, 50, 40, 0)");
    shade.addColorStop(1, "rgba(16, 50, 40, 0.38)");
    context.fillStyle = shade;
    context.fillRect(0, 0, width, height);
    if (garden.golden) this.pointTo(garden.golden);
    this.drawMap(garden);
    this.drawCheer(delta);
  }

  private toX(x: number): number {
    return (x - this.camera.x) * this.cell + this.width / 2;
  }

  private toY(y: number): number {
    return (y - this.camera.y) * this.cell + this.height / 2;
  }

  /** The copy of a square nearest to the camera. */
  private nearest(cell: Cell): Point {
    return { x: this.camera.x + shortest(this.camera.x, cell.col), y: this.camera.y + shortest(this.camera.y, cell.row) };
  }

  private visible(x: number, y: number, margin: number): boolean {
    return x > -margin && y > -margin && x < this.width + margin && y < this.height + margin;
  }

  private dot(x: number, y: number, radius: number, color: string): void {
    this.context.fillStyle = color;
    this.context.beginPath();
    this.context.arc(x, y, radius, 0, TURN);
    this.context.fill();
  }

  private oval(x: number, y: number, rx: number, ry: number, color: string, angle = 0): void {
    this.context.fillStyle = color;
    this.context.beginPath();
    this.context.ellipse(x, y, rx, ry, angle, 0, TURN);
    this.context.fill();
  }

  private drawLawn(): void {
    const { screen, cell, camera, density } = this;
    const size = PATCH * cell;
    const snap = (value: number): number => Math.round(value * density) / density;
    const left = snap(this.toX(Math.floor((camera.x - this.width / cell / 2) / PATCH) * PATCH - 0.5));
    const top = snap(this.toY(Math.floor((camera.y - this.height / cell / 2) / PATCH) * PATCH - 0.5));
    for (let y = top; y < this.height; y += size) {
      for (let x = left; x < this.width; x += size) screen.drawImage(this.lawn, x, y, size, size);
    }
  }

  /** Paints one patch of lawn ahead of time, which is far quicker than painting every flower in every frame. */
  private prepareLawn(pixels: number): void {
    const { cell } = this;
    this.lawn.width = this.lawn.height = pixels;
    const context = (this.context = this.lawn.getContext("2d")!);
    context.scale(this.density, this.density);
    context.fillStyle = LAWN;
    context.fillRect(0, 0, PATCH * cell, PATCH * cell);
    context.fillStyle = LAWN_LIGHT;
    for (let row = 0; row < PATCH; row++) {
      for (let col = row % 2; col < PATCH; col += 2) context.fillRect(col * cell, row * cell, cell, cell);
    }
    for (let row = 0; row < PATCH; row++) for (let col = 0; col < PATCH; col++) this.decorate(col, row);
    this.context = this.screen;
  }

  private decorate(col: number, row: number): void {
    const { context, cell } = this;
    const kind = speckle(col, row, 1);
    if (kind > 0.3) return;
    const x = (col + 0.5 + (speckle(col, row, 2) - 0.5) * 0.55) * cell;
    const y = (row + 0.5 + (speckle(col, row, 3) - 0.5) * 0.55) * cell;
    if (kind < 0.07) {
      const color = PETALS[Math.floor(speckle(col, row, 4) * PETALS.length)];
      for (let i = 0; i < 5; i++) this.dot(x + Math.cos((i * TURN) / 5) * cell * 0.1, y + Math.sin((i * TURN) / 5) * cell * 0.1, cell * 0.075, color);
      this.dot(x, y, cell * 0.06, "#f2a93b");
    } else if (kind < 0.095) {
      // A pebble
      this.oval(x, y + cell * 0.05, cell * 0.17, cell * 0.11, "rgba(35, 80, 40, 0.35)");
      this.oval(x, y, cell * 0.16, cell * 0.11, "#c9cdbd");
      this.oval(x - cell * 0.04, y - cell * 0.03, cell * 0.07, cell * 0.04, "#e6e9dc");
    } else {
      // Blades of grass
      context.strokeStyle = "#5fa647";
      context.lineWidth = Math.max(1, cell * 0.05);
      context.lineCap = "round";
      context.beginPath();
      for (const lean of [-0.1, 0, 0.1]) {
        context.moveTo(x + lean * cell * 0.6, y + cell * 0.08);
        context.lineTo(x + lean * cell * 1.5, y - cell * (0.14 - Math.abs(lean) * 0.4));
      }
      context.stroke();
    }
  }

  private drawApple(apple: Cell, golden = false): void {
    const { context, cell } = this;
    if (!this.grown.has(apple)) this.grown.set(apple, this.seconds);
    const spot = this.nearest(apple);
    const x = this.toX(spot.x);
    const ground = this.toY(spot.y);
    if (!this.visible(x, ground, cell)) return;
    const age = Math.min(1, (this.seconds - this.grown.get(apple)!) / 0.3);
    const size = cell * (golden ? 0.44 : 0.34) * age * (1 + Math.sin(age * Math.PI) * 0.25);
    const y = ground - cell * 0.04 - Math.abs(Math.sin(this.seconds * 2.2 + apple.col)) * cell * 0.06;
    this.oval(x, ground + cell * 0.3, size * 0.9, size * 0.32, "rgba(25, 65, 35, 0.32)");
    const { dark, main } = golden ? GOLD : RED;
    if (golden) {
      // Turning rays of light
      context.fillStyle = "rgba(255, 238, 140, 0.5)";
      context.beginPath();
      for (let i = 0; i < 8; i++) {
        const angle = this.seconds * 0.8 + (i * TURN) / 8;
        const reach = cell * (0.95 + Math.sin(this.seconds * 4 + i * 2) * 0.12);
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(angle - 0.16) * reach, y + Math.sin(angle - 0.16) * reach);
        context.lineTo(x + Math.cos(angle + 0.16) * reach, y + Math.sin(angle + 0.16) * reach);
      }
      context.fill();
    }
    // Two lobes make the dent at the top
    for (const [radius, color] of [[1.12, dark], [1, main]] as const) {
      this.dot(x - size * 0.32, y, size * 0.72 * radius, color);
      this.dot(x + size * 0.32, y, size * 0.72 * radius, color);
      this.oval(x, y + size * 0.22, size * 0.66 * radius, size * 0.72 * radius, color);
    }
    this.oval(x - size * 0.42, y - size * 0.24, size * 0.2, size * 0.3, "rgba(255, 255, 255, 0.72)", 0.6);
    context.strokeStyle = "#6b4226";
    context.lineWidth = size * 0.17;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(x, y - size * 0.5);
    context.quadraticCurveTo(x, y - size * 0.9, x + size * 0.16, y - size * 1.08);
    context.stroke();
    this.oval(x + size * 0.46, y - size * 0.92, size * 0.36, size * 0.17, "#3f9b3a", -0.45);
  }

  /** The middle line of a snake from head to tail, moved between two steps. Not wrapped, so it never jumps. */
  private path(snake: Snake, progress: number): Point[] {
    const { body, left } = snake;
    const points = [this.nearest(body[0])];
    for (const cell of left ? [...body.slice(1), left] : body.slice(1)) {
      const last = points[points.length - 1];
      points.push({ x: last.x + shortest(last.x, cell.col), y: last.y + shortest(last.y, cell.row) });
    }
    const between = (a: Point, b: Point): Point => ({ x: a.x + (b.x - a.x) * progress, y: a.y + (b.y - a.y) * progress });
    const end = points.length - 1;
    if (left) points[end] = between(points[end], points[end - 1]);
    points[0] = between(points[1], points[0]);
    return points;
  }

  /** Rounds the corners of a path, and returns closely spaced points on it with their distance from the head. */
  private smooth(points: readonly Point[]): (Point & { at: number })[] {
    const line: (Point & { at: number })[] = [{ ...points[0], at: 0 }];
    const add = (x: number, y: number): void => {
      const last = line[line.length - 1];
      const gap = Math.hypot(x - last.x, y - last.y);
      if (gap > 0.01) line.push({ x, y, at: last.at + gap });
    };
    const steps = 10;
    let from = points[0];
    for (let i = 1; i < points.length; i++) {
      const corner = points[i];
      const next = points[i + 1];
      const to = next ? { x: (corner.x + next.x) / 2, y: (corner.y + next.y) / 2 } : corner;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const u = 1 - t;
        add(u * u * from.x + 2 * u * t * corner.x + t * t * to.x, u * u * from.y + 2 * u * t * corner.y + t * t * to.y);
      }
      from = to;
    }
    return line;
  }

  private drawSnake(snake: Snake, progress: number, delta: number): void {
    const line = this.smooth(this.path(snake, progress));
    const length = line[line.length - 1].at;
    const meals = (this.meals.get(snake) ?? []).map((at) => at + delta * 11).filter((at) => at < length);
    this.meals.set(snake, meals);
    const angle = this.headAngle(snake, delta);
    // A long snake can reach the view from the far side as well.
    const xs = line.map((point) => this.toX(point.x));
    const ys = line.map((point) => this.toY(point.y));
    const world = SIZE * this.cell;
    const margin = this.cell * 1.5;
    for (const dx of [-world, 0, world]) {
      if (Math.max(...xs) + dx < -margin || Math.min(...xs) + dx > this.width + margin) continue;
      for (const dy of [-world, 0, world]) {
        if (Math.max(...ys) + dy < -margin || Math.min(...ys) + dy > this.height + margin) continue;
        const beads = line
          .map(({ at }, i) => {
            const taper = Math.min(1, 0.3 + (length - at) / 3.2);
            const bulge = meals.reduce((sum, meal) => sum + Math.exp(-(((at - meal) / 0.45) ** 2)) * 0.13, 0);
            return { x: xs[i] + dx, y: ys[i] + dy, at, radius: (0.36 * taper + bulge) * this.cell };
          })
          .filter(({ x, y }) => this.visible(x, y, margin));
        this.drawBody(beads, LOOKS[snake.id]);
        this.drawHead(xs[0] + dx, ys[0] + dy, angle, snake);
      }
    }
  }

  private headAngle(snake: Snake, delta: number): number {
    const target = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[snake.heading];
    const angle = this.angles.get(snake) ?? target;
    const turn = Math.atan2(Math.sin(target - angle), Math.cos(target - angle));
    const next = angle + turn * (1 - Math.exp(-22 * delta));
    this.angles.set(snake, next);
    return next;
  }

  private drawBody(beads: { x: number; y: number; at: number; radius: number }[], { main, light, dark }: Look): void {
    const { context, cell } = this;
    const layer = (color: string, scale: number, extra: number, dx: number, dy: number, keep: (at: number) => boolean = () => true): void => {
      context.fillStyle = color;
      context.beginPath();
      for (const { x, y, at, radius } of beads) {
        if (!keep(at)) continue;
        const size = radius * scale + extra;
        context.moveTo(x + dx + size, y + dy);
        context.arc(x + dx, y + dy, size, 0, TURN);
      }
      context.fill();
    };
    layer("rgba(20, 60, 35, 0.3)", 1, cell * 0.02, cell * 0.06, cell * 0.17);
    layer(dark, 1, cell * 0.06, 0, 0);
    layer(main, 1, 0, 0, 0);
    layer(light, 0.62, 0, 0, 0, (at) => at > 0.7 && at % 1.5 < 0.45); // bands
    layer("rgba(255, 255, 255, 0.3)", 0.3, 0, -cell * 0.09, -cell * 0.12);
  }

  private drawHead(x: number, y: number, angle: number, snake: Snake): void {
    const { context, cell } = this;
    if (!this.visible(x, y, cell * 1.5)) return;
    const { main, dark } = LOOKS[snake.id];
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    const flick = Math.sin(this.seconds * 3 + snake.id * 1.7);
    if (snake.alive && flick > 0.45) {
      const reach = cell * (0.5 + (flick - 0.45) * 0.55);
      context.strokeStyle = "#e0263c";
      context.lineWidth = cell * 0.07;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(cell * 0.35, 0);
      context.lineTo(reach, 0);
      context.lineTo(reach + cell * 0.12, -cell * 0.09);
      context.moveTo(reach, 0);
      context.lineTo(reach + cell * 0.12, cell * 0.09);
      context.stroke();
    }
    this.oval(cell * 0.04, 0, cell * 0.55, cell * 0.47, dark);
    this.oval(cell * 0.04, 0, cell * 0.49, cell * 0.41, main);
    this.oval(cell * 0.02, -cell * 0.02, cell * 0.3, cell * 0.2, "rgba(255, 255, 255, 0.22)");
    const blink = snake.alive && Math.sin(this.seconds * 1.1 + snake.id * 2.3) > 0.985;
    for (const side of [-1, 1]) {
      this.dot(cell * 0.43, side * cell * 0.1, cell * 0.035, dark);
      const eyeX = cell * 0.13;
      const eyeY = side * cell * 0.27;
      this.dot(eyeX, eyeY, cell * 0.185, dark);
      if (blink) continue;
      this.dot(eyeX, eyeY, cell * 0.155, "#ffffff");
      if (snake.alive) {
        this.dot(eyeX + cell * 0.05, eyeY, cell * 0.09, "#1b2030");
        this.dot(eyeX + cell * 0.08, eyeY - cell * 0.03, cell * 0.032, "#ffffff");
      } else {
        const arm = cell * 0.08;
        context.strokeStyle = "#1b2030";
        context.lineWidth = cell * 0.05;
        context.beginPath();
        context.moveTo(eyeX - arm, eyeY - arm);
        context.lineTo(eyeX + arm, eyeY + arm);
        context.moveTo(eyeX - arm, eyeY + arm);
        context.lineTo(eyeX + arm, eyeY - arm);
        context.stroke();
      }
    }
    context.restore();
  }

  private burst(at: Cell, colors: readonly string[], count: number): void {
    const { x, y } = this.nearest(at);
    if (!this.visible(this.toX(x), this.toY(y), this.cell)) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TURN;
      const speed = 1 + Math.random() * 3.5;
      this.bits.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 0.06 + Math.random() * 0.09,
        color: colors[i % colors.length],
        age: 0,
      });
    }
  }

  private drawBits(delta: number): void {
    this.bits = this.bits.filter((bit) => (bit.age += delta) < 0.6);
    for (const bit of this.bits) {
      const slow = Math.exp(-4 * delta);
      bit.x += bit.vx * delta;
      bit.y += bit.vy * delta;
      bit.vx *= slow;
      bit.vy *= slow;
      const spot = { x: this.camera.x + shortest(this.camera.x, bit.x), y: this.camera.y + shortest(this.camera.y, bit.y) };
      this.dot(this.toX(spot.x), this.toY(spot.y), bit.size * this.cell * (1 - bit.age / 0.6), bit.color);
    }
  }

  /** An arrow at the edge of the screen while the golden apple is out of view. */
  private pointTo(apple: Cell): void {
    const { context, width, height } = this;
    const spot = this.nearest(apple);
    const dx = this.toX(spot.x) - width / 2;
    const dy = this.toY(spot.y) - height / 2;
    if (this.visible(dx + width / 2, dy + height / 2, 0)) return;
    const inset = 26;
    const scale = Math.min((width / 2 - inset) / Math.abs(dx), (height / 2 - inset) / Math.abs(dy));
    context.save();
    context.translate(width / 2 + dx * scale, height / 2 + dy * scale);
    context.rotate(Math.atan2(dy, dx));
    const size = 13 + Math.sin(this.seconds * 5) * 2;
    context.beginPath();
    context.moveTo(size, 0);
    context.lineTo(-size * 0.7, -size * 0.8);
    context.lineTo(-size * 0.3, 0);
    context.lineTo(-size * 0.7, size * 0.8);
    context.closePath();
    context.lineJoin = "round";
    context.lineWidth = 5;
    context.strokeStyle = GOLD.dark;
    context.stroke();
    context.fillStyle = GOLD.main;
    context.fill();
    context.restore();
  }

  private drawCheer(delta: number): void {
    const { context, cheer, width, height } = this;
    cheer.age += delta;
    if (cheer.age > 1.8) return;
    context.globalAlpha = 1 - (cheer.age / 1.8) ** 3;
    context.font = '800 28px "Segoe UI", system-ui, sans-serif';
    context.textAlign = "center";
    context.lineJoin = "round";
    context.lineWidth = 6;
    context.strokeStyle = GOLD.dark;
    const y = height * 0.32 - cheer.age * 14;
    context.strokeText(cheer.text, width / 2, y);
    context.fillStyle = "#fff3b0";
    context.fillText(cheer.text, width / 2, y);
    context.globalAlpha = 1;
  }

  /** The whole garden in a corner, with the player always in the middle. */
  private drawMap(garden: Garden): void {
    const { context } = this;
    const size = Math.min(96, this.width * 0.24, this.height * 0.3);
    const left = 10;
    const top = this.height - size - 10;
    const scale = size / SIZE;
    context.save();
    context.beginPath();
    context.roundRect(left, top, size, size, 10);
    context.fillStyle = "rgba(18, 48, 38, 0.72)";
    context.fill();
    context.clip();
    const spot = (cell: Cell): Point => ({
      x: left + wrap(cell.col - this.camera.x + SIZE / 2) * scale,
      y: top + wrap(cell.row - this.camera.y + SIZE / 2) * scale,
    });
    context.fillStyle = "#ff7a70";
    for (const apple of garden.apples) {
      const { x, y } = spot(apple);
      context.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
    }
    for (const snake of garden.snakes) {
      if (!snake.alive && snake !== garden.player) continue;
      const block = Math.max(2, scale * 1.2);
      context.fillStyle = LOOKS[snake.id].main;
      for (const cell of snake.body) {
        const { x, y } = spot(cell);
        context.fillRect(x - block / 2, y - block / 2, block, block);
      }
    }
    if (garden.golden) {
      const { x, y } = spot(garden.golden);
      this.dot(x, y, 3 + Math.sin(this.seconds * 5), GOLD.main);
    }
    const { x, y } = spot(garden.player.body[0]);
    this.dot(x, y, 3, "#ffffff");
    context.strokeStyle = "rgba(255, 255, 255, 0.45)";
    context.lineWidth = 1;
    const across = (this.width / this.cell) * scale;
    const down = (this.height / this.cell) * scale;
    context.strokeRect(left + (size - across) / 2, top + (size - down) / 2, across, down);
    context.restore();
  }
}
