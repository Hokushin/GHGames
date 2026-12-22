export const WIDTH = 400;
export const HEIGHT = 560;
/** Fruit resting above this line ends the game. */
export const LINE_Y = 100;
export const HOLD_Y = 48;
export const RADII = [15, 21, 28, 35, 43, 52, 61, 71, 82, 94, 108];
/** Only the smallest fruits are dropped; the rest come from merging. */
export const DROPPABLE = 5;

const GRAVITY = 1500;
const SUBSTEPS = 6;
const ITERATIONS = 4;
const FRICTION = 0.35;
const BOUNCE = 0.12;
const OVERFLOW_SECONDS = 1.6;

export interface Fruit {
  level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  /** Seconds spent above the line since it settled. */
  over: number;
  /** Seconds since it was dropped or merged. */
  age: number;
}

export interface Merge {
  /** Level of the two fruits that merged. */
  level: number;
  x: number;
  y: number;
}

export function mergePoints(level: number): number {
  return ((level + 1) * (level + 2)) / 2;
}

export function makeFruit(level: number, x: number, y: number): Fruit {
  return { level, x, y, vx: 0, vy: 0, angle: 0, spin: 0, over: 0, age: 0 };
}

export function clampX(level: number, x: number): number {
  return Math.min(WIDTH - RADII[level], Math.max(RADII[level], x));
}

/** The box of fruit: circles that fall, roll, stack and merge. */
export class FruitBox {
  fruits: Fruit[];
  score: number;
  over = false;

  constructor(fruits: Fruit[] = [], score = 0) {
    this.fruits = fruits;
    this.score = score;
  }

  drop(level: number, x: number): void {
    this.fruits.push(makeFruit(level, clampX(level, x), HOLD_Y));
  }

  /** Advances time and returns the merges that happened. */
  step(delta: number): Merge[] {
    if (this.over) return [];
    const merges: Merge[] = [];
    const h = delta / SUBSTEPS;
    for (let i = 0; i < SUBSTEPS; i++) {
      for (const fruit of this.fruits) {
        fruit.vy += GRAVITY * h;
        fruit.x += fruit.vx * h;
        fruit.y += fruit.vy * h;
        fruit.angle += fruit.spin * h;
      }
      this.merge(merges);
      for (let k = 0; k < ITERATIONS; k++) this.solveContacts();
    }
    for (const fruit of this.fruits) {
      fruit.age += delta;
      const above = fruit.y - RADII[fruit.level] < LINE_Y;
      fruit.over = above && fruit.age > 0.8 ? fruit.over + delta : 0;
      if (fruit.over > OVERFLOW_SECONDS) this.over = true;
    }
    return merges;
  }

  private merge(merges: Merge[]): void {
    const { fruits } = this;
    for (let i = 0; i < fruits.length; i++) {
      for (let j = i + 1; j < fruits.length; j++) {
        const a = fruits[i];
        const b = fruits[j];
        if (a.level !== b.level) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) > RADII[a.level] * 2 + 0.5) continue;
        const x = (a.x + b.x) / 2;
        const y = (a.y + b.y) / 2;
        fruits.splice(j, 1);
        fruits.splice(i, 1);
        merges.push({ level: a.level, x, y });
        this.score += mergePoints(a.level);
        // Two of the largest fruit clear each other.
        if (a.level + 1 < RADII.length) {
          const grown = makeFruit(a.level + 1, clampX(a.level + 1, x), Math.min(y, HEIGHT - RADII[a.level + 1]));
          grown.vx = (a.vx + b.vx) / 2;
          grown.vy = (a.vy + b.vy) / 2;
          fruits.push(grown);
        }
        i--;
        break;
      }
    }
  }

  private solveContacts(): void {
    const { fruits } = this;
    for (let i = 0; i < fruits.length; i++) {
      const a = fruits[i];
      const radius = RADII[a.level];
      if (a.x < radius) collide(a, null, 1, 0, radius - a.x);
      if (a.x > WIDTH - radius) collide(a, null, -1, 0, a.x + radius - WIDTH);
      if (a.y > HEIGHT - radius) collide(a, null, 0, -1, a.y + radius - HEIGHT);
      for (let j = i + 1; j < fruits.length; j++) {
        const b = fruits[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const reach = radius + RADII[b.level];
        const squared = dx * dx + dy * dy;
        if (squared >= reach * reach) continue;
        const distance = Math.sqrt(squared);
        // Exactly on top of each other: any direction will do.
        if (distance === 0) collide(a, b, 0, -1, reach);
        else collide(a, b, dx / distance, dy / distance, reach - distance);
      }
    }
  }
}

/** Resolves one contact. (nx, ny) points from `b`, or the wall when null, toward `a`. */
function collide(a: Fruit, b: Fruit | null, nx: number, ny: number, depth: number): void {
  const ra = RADII[a.level];
  const rb = b ? RADII[b.level] : 0;
  const invA = 1 / (ra * ra);
  const invB = b ? 1 / (rb * rb) : 0;
  const inv = invA + invB;

  // Ease overlaps apart by moving, not by adding speed, so a growing fruit nudges its neighbors gently.
  const push = (Math.max(0, depth - 0.2) * 0.25) / inv;
  a.x += nx * push * invA;
  a.y += ny * push * invA;
  if (b) {
    b.x -= nx * push * invB;
    b.y -= ny * push * invB;
  }

  const rvx = a.vx - (b?.vx ?? 0);
  const rvy = a.vy - (b?.vy ?? 0);
  const approach = rvx * nx + rvy * ny;
  if (approach >= 0) return;
  const bounce = approach < -120 ? BOUNCE : 0;
  const normal = (-(1 + bounce) * approach) / inv;

  // Friction at the touching surfaces turns sliding into rolling (solid discs: inertia = m r² / 2).
  const tx = -ny;
  const ty = nx;
  const slide = rvx * tx + rvy * ty - a.spin * ra - (b ? b.spin * rb : 0);
  const limit = normal * FRICTION;
  const friction = Math.min(limit, Math.max(-limit, -slide / (3 * inv)));

  const jx = nx * normal + tx * friction;
  const jy = ny * normal + ty * friction;
  a.vx += jx * invA;
  a.vy += jy * invA;
  a.spin -= (2 * friction * invA) / ra;
  if (b) {
    b.vx -= jx * invB;
    b.vy -= jy * invB;
    b.spin -= (2 * friction * invB) / rb;
  }
}
