export const ARENA_RADIUS = 1500;
const FOOD_COUNT = 520;
const RIVALS = 11;
/** Distance between neighboring points of a body. */
export const SPACING = 7;
const SPEED = 135;
const BOOST_SPEED = 255;
const START_MASS = 12;
/** Too small to boost below this. */
export const BOOST_MASS = 16;
const SAFE_SECONDS = 2.5;

export interface Point {
  x: number;
  y: number;
}

export interface Food extends Point {
  mass: number;
  /** Position in the color list. */
  color: number;
}

export interface Snake {
  name: string;
  color: number;
  /** Head first. */
  body: Point[];
  heading: number;
  /** Heading it is turning toward. */
  aim: number;
  mass: number;
  boosting: boolean;
  alive: boolean;
  /** Seconds left in which it can neither crash nor be crashed into. */
  safe: number;
  /** Seconds until a computer snake decides again, or until a dead one returns. */
  wait: number;
  /** 0 cautious to 1 reckless. */
  nerve: number;
}

export type ArenaEvent = { kind: "ate"; mass: number } | { kind: "beat"; name: string } | { kind: "died"; by: string | null };

const NAMES = [
  "Noodle", "Slinky", "Biscuit", "Zigzag", "Sir Hiss", "Pretzel", "Wiggles", "Mango", "Loopy", "Spaghetti",
  "Pickle", "Twister", "Bongo", "Ribbon", "Waffles", "Curly", "Dash", "Pogo", "Squiggle", "Tofu",
];

export function radiusOf(mass: number): number {
  return 8 + Math.sqrt(mass) * 0.62;
}

export function pointsOf(mass: number): number {
  return Math.round(10 + mass * 0.55);
}

function turnBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** A round arena of snakes that grow by eating, and crash when a head touches another body or the edge. */
export class Arena {
  /** The first one is the player. */
  readonly snakes: Snake[] = [];
  readonly food: Food[] = [];
  private readonly random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
    while (this.food.length < FOOD_COUNT) this.scatter();
    this.snakes.push(this.hatch("You", 0));
    for (let i = 0; i < RIVALS; i++) {
      const rival = this.hatch(NAMES[i], i + 1);
      rival.mass += this.random() ** 2 * 130; // a mix of sizes from the start
      this.snakes.push(rival);
    }
  }

  get player(): Snake {
    return this.snakes[0];
  }

  /** Snakes alive, biggest first. */
  get ranking(): Snake[] {
    return this.snakes.filter((snake) => snake.alive).sort((a, b) => b.mass - a.mass);
  }

  /** Advances time and reports what happened to the player. */
  step(delta: number): ArenaEvent[] {
    const events: ArenaEvent[] = [];
    this.snakes.forEach((snake, i) => {
      if (!snake.alive) {
        snake.wait -= delta;
        if (i > 0 && snake.wait <= 0) Object.assign(snake, this.hatch(this.freeName(), snake.color));
        return;
      }
      if (i > 0) this.think(snake, delta);
      this.advance(snake, delta);
      const eaten = this.eat(snake);
      if (i === 0 && eaten > 0) events.push({ kind: "ate", mass: eaten });
    });

    // Judged together, so two snakes meeting head on do not depend on who moved first.
    const crashes = this.snakes.flatMap((snake) => {
      if (!snake.alive || snake.safe > 0) return [];
      const by = this.crash(snake);
      return by === undefined ? [] : [{ snake, by }];
    });
    for (const { snake, by } of crashes) {
      this.burst(snake);
      if (snake === this.player) events.push({ kind: "died", by: by?.name ?? null });
      else if (by === this.player) events.push({ kind: "beat", name: snake.name });
    }
    while (this.food.length < FOOD_COUNT) this.scatter();
    return events;
  }

  private hatch(name: string, color: number): Snake {
    // The roomiest of a few random spots
    let spot = { x: 0, y: 0 };
    let room = -1;
    for (let i = 0; i < 12; i++) {
      const candidate = this.randomSpot(ARENA_RADIUS * 0.8);
      const nearest = Math.min(
        Infinity,
        ...this.snakes.filter((snake) => snake.alive).flatMap((snake) => snake.body.map((part) => Math.hypot(part.x - candidate.x, part.y - candidate.y))),
      );
      if (nearest > room) {
        room = nearest;
        spot = candidate;
      }
    }
    const heading = Math.atan2(-spot.y, -spot.x);
    const body = Array.from({ length: pointsOf(START_MASS) }, (_, i) => ({
      x: spot.x - Math.cos(heading) * i * SPACING,
      y: spot.y - Math.sin(heading) * i * SPACING,
    }));
    return {
      name, color, body, heading, aim: heading, mass: START_MASS, boosting: false, alive: true,
      safe: SAFE_SECONDS, wait: this.random() * 0.2, nerve: this.random(),
    };
  }

  private advance(snake: Snake, delta: number): void {
    snake.safe = Math.max(0, snake.safe - delta);
    const agility = 4.6 / (1 + snake.mass * 0.0025); // big snakes turn wider
    const turn = turnBetween(snake.heading, snake.aim);
    snake.heading += Math.max(-agility * delta, Math.min(agility * delta, turn));

    const boosting = snake.boosting && snake.mass > BOOST_MASS;
    if (boosting) {
      snake.mass -= delta * 5;
      if (this.random() < delta * 5) this.food.push({ ...snake.body[snake.body.length - 1], mass: 0.7, color: snake.color });
    }
    const distance = (boosting ? BOOST_SPEED : SPEED) * delta;
    const [head] = snake.body;
    const next = { x: head.x + Math.cos(snake.heading) * distance, y: head.y + Math.sin(snake.heading) * distance };
    // The head glides freely; a new point is fixed behind it each time it has gone far enough.
    if (Math.hypot(next.x - snake.body[1].x, next.y - snake.body[1].y) >= SPACING) snake.body.unshift(next);
    else snake.body[0] = next;
    snake.body.length = Math.min(snake.body.length, pointsOf(snake.mass));
  }

  private eat(snake: Snake): number {
    const [head] = snake.body;
    const reach = radiusOf(snake.mass) + 13;
    let eaten = 0;
    for (let i = this.food.length - 1; i >= 0; i--) {
      const bite = this.food[i];
      if (Math.abs(bite.x - head.x) > reach || Math.hypot(bite.x - head.x, bite.y - head.y) > reach) continue;
      eaten += bite.mass;
      this.food[i] = this.food[this.food.length - 1];
      this.food.pop();
    }
    snake.mass += eaten;
    return eaten;
  }

  /** The snake it ran into, null for the edge, or undefined when it has not crashed. */
  private crash(snake: Snake): Snake | null | undefined {
    const [head] = snake.body;
    const radius = radiusOf(snake.mass);
    if (Math.hypot(head.x, head.y) > ARENA_RADIUS - radius) return null;
    for (const other of this.snakes) {
      if (other === snake || !other.alive || other.safe > 0) continue;
      const reach = (radius + radiusOf(other.mass)) * 0.82;
      if (other.body.some((part) => Math.abs(part.x - head.x) < reach && Math.hypot(part.x - head.x, part.y - head.y) < reach)) return other;
    }
    return undefined;
  }

  /** Turns a crashed snake into food along its body. */
  private burst(snake: Snake): void {
    snake.alive = false;
    snake.boosting = false;
    snake.wait = 2 + this.random() * 3;
    const bites = snake.body.filter((_, i) => i % 2 === 0);
    const mass = Math.max(0.8, (snake.mass * 0.65) / bites.length);
    for (const part of bites) {
      const spot = { x: part.x + (this.random() - 0.5) * 16, y: part.y + (this.random() - 0.5) * 16 };
      if (Math.hypot(spot.x, spot.y) < ARENA_RADIUS - 12) this.food.push({ ...spot, mass, color: snake.color });
    }
  }

  /** How a computer snake steers: toward food, but away from bodies and the edge. */
  private think(snake: Snake, delta: number): void {
    snake.wait -= delta;
    if (snake.wait > 0) return;
    snake.wait = 0.09 + this.random() * 0.06;
    const [head] = snake.body;
    const radius = radiusOf(snake.mass);

    let wish = snake.heading;
    let bestValue = 0;
    for (const bite of this.food) {
      const distance = Math.hypot(bite.x - head.x, bite.y - head.y);
      if (distance > 420) continue;
      const turn = Math.abs(turnBetween(snake.heading, Math.atan2(bite.y - head.y, bite.x - head.x)));
      const value = bite.mass / (distance + 40) / (1 + turn * 0.8);
      if (value <= bestValue) continue;
      bestValue = value;
      wish = Math.atan2(bite.y - head.y, bite.x - head.x);
    }

    const sight = 95 + radius * 3 + (1 - snake.nerve) * 60;
    const near = this.snakes
      .filter((other) => other !== snake && other.alive)
      .flatMap((other) => {
        const gap = radius + radiusOf(other.mass) + 8;
        return other.body
          .filter((part) => Math.abs(part.x - head.x) < sight + gap && Math.abs(part.y - head.y) < sight + gap)
          .map((part) => ({ part, gap }));
      });
    let bestCost = Infinity;
    let danger = false;
    for (const offset of [0, 0.35, -0.35, 0.8, -0.8, 1.4, -1.4, 2.2, -2.2]) {
      // Tried around where it wants to go, and judged by how soon that would end in a crash.
      const heading = wish + offset;
      let cost = Math.abs(offset) + Math.abs(turnBetween(snake.heading, heading)) * 0.15;
      for (const reach of [0.35, 0.7, 1]) {
        const x = head.x + Math.cos(heading) * sight * reach;
        const y = head.y + Math.sin(heading) * sight * reach;
        const blocked =
          Math.hypot(x, y) > ARENA_RADIUS - radius - 15 || near.some(({ part, gap }) => Math.hypot(part.x - x, part.y - y) < gap);
        if (blocked) {
          cost += 12 * (1.3 - reach);
          if (offset === 0) danger = true;
        }
      }
      if (cost >= bestCost) continue;
      bestCost = cost;
      snake.aim = heading;
    }
    // Sprints for a rich meal when the way is clear
    snake.boosting = !danger && bestValue > 0.02 && snake.nerve > 0.35 && snake.mass > BOOST_MASS + 14;
  }

  private freeName(): string {
    const free = NAMES.filter((name) => !this.snakes.some((snake) => snake.alive && snake.name === name));
    return free[Math.floor(this.random() * free.length)];
  }

  private randomSpot(within: number): Point {
    const angle = this.random() * Math.PI * 2;
    const distance = Math.sqrt(this.random()) * within;
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
  }

  private scatter(): void {
    this.food.push({ ...this.randomSpot(ARENA_RADIUS - 30), mass: this.random() < 0.08 ? 3 : 1, color: Math.floor(this.random() * 12) });
  }
}
