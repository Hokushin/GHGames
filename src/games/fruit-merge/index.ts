import { button, el } from "../../dom";
import { sound } from "../../sound";
import { load, save } from "../../storage";
import { gameCanvas, pointerIn, recordBest, resultCard, ScoreBar } from "../panel";
import { LOOKS, makeSprites, type LookId } from "./looks";
import { clampX, DROPPABLE, FruitBox, HEIGHT, HOLD_Y, LINE_Y, RADII, WIDTH, type Fruit } from "./logic";

const STEP = 1 / 60;
const DROP_COOLDOWN = 0.45;

interface Saved {
  fruits: Fruit[];
  score: number;
  held: number;
  next: number;
}

interface Pop {
  x: number;
  y: number;
  radius: number;
  color: string;
  age: number;
}

const randomLevel = (): number => Math.floor(Math.random() * DROPPABLE);

export function mount(root: HTMLElement): () => void {
  const { canvas, context } = gameCanvas(WIDTH, HEIGHT);
  let look = LOOKS[0];
  let sprites: HTMLCanvasElement[] = [];
  const scores = new ScoreBar("Score", "Best");
  const preview = el("canvas", "next-fruit");
  preview.width = preview.height = 96;
  scores.root.append(el("div", "", el("span", "", "Next"), preview));
  const stage = el("div", "stage", canvas);
  const lookButtons = LOOKS.map((option) => button(option.label, "", () => {
    wear(option.id);
    sound.play("tap");
  }));
  const lookSwitch = el("div", "look-switch", ...lookButtons);
  lookSwitch.setAttribute("role", "group");
  lookSwitch.setAttribute("aria-label", "Pieces");
  root.append(
    el(
      "div",
      "canvas-game",
      lookSwitch,
      scores.root,
      stage,
      el("div", "game-footer", el("span", "keys-only", "Move and click, or ← → and Space"), el("span", "touch-only", "Slide to aim, let go to drop"), button("Restart", "", () => start(null))),
    ),
  );

  let box = new FruitBox();
  let held = 0;
  let next = 0;
  let aim = WIDTH / 2;
  let cooldown = 0;
  let steering = 0;
  let pops: Pop[] = [];
  let result: HTMLElement | null = null;
  let shownScore = -1;

  const persist = (): void => save("fruit:game", box.over ? null : { fruits: box.fruits, score: box.score, held, next });

  const showNext = (): void => {
    const pen = preview.getContext("2d")!;
    const size = 30 + RADII[next] * 1.4;
    pen.clearRect(0, 0, 96, 96);
    pen.drawImage(sprites[next], 48 - size / 2, 48 - size / 2, size, size);
  };

  /** Changes how the pieces look. The game in progress carries on. */
  const wear = (id: LookId): void => {
    look = LOOKS.find((option) => option.id === id) ?? LOOKS[0];
    sprites = makeSprites(look);
    lookButtons.forEach((option, i) => option.setAttribute("aria-pressed", String(LOOKS[i] === look)));
    save("fruit:look", look.id);
    showNext();
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur(); // so Space drops a piece
  };

  const start = (saved: Saved | null): void => {
    result?.remove();
    result = null;
    box = new FruitBox(saved?.fruits, saved?.score);
    held = saved?.held ?? randomLevel();
    next = saved?.next ?? randomLevel();
    pops = [];
    cooldown = 0.2;
    showNext();
    persist();
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur(); // so Space drops a piece
  };

  const drop = (): void => {
    if (box.over || cooldown > 0) return;
    box.drop(held, aim + (Math.random() - 0.5) * 2); // never dead center, or pieces would balance in a tower
    sound.play("drop");
    held = next;
    next = randomLevel();
    cooldown = DROP_COOLDOWN;
    showNext();
    persist();
  };

  const advance = (): void => {
    cooldown -= STEP;
    aim = clampX(held, aim + steering * 330 * STEP);
    for (const merge of box.step(STEP)) {
      const grown = Math.min(merge.level + 1, RADII.length - 1);
      pops.push({ x: merge.x, y: merge.y, radius: RADII[grown], color: look.pieces[grown].ball[1], age: 0 });
      sound.play("merge", grown);
      if (look.id === "dinosaurs") sound.play("roar", grown);
    }
    for (const pop of pops) pop.age += STEP;
    pops = pops.filter((pop) => pop.age < 0.35);
    if (box.over && !result) {
      persist();
      const previous = load("best:fruit-merge", 0);
      const best = recordBest("fruit-merge", box.score);
      sound.play(box.score > previous ? "win" : "lose");
      const detail = box.score > previous ? `New best: ${best.toLocaleString()}!` : `You scored ${box.score.toLocaleString()}.`;
      result = resultCard(`Too many ${look.noun}!`, detail, () => start(null));
      stage.append(result);
    }
  };

  const drawFruit = (level: number, x: number, y: number, angle: number, scale = 1): void => {
    const size = RADII[level] * scale;
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.drawImage(sprites[level], -size, -size, size * 2, size * 2);
    context.restore();
  };

  const draw = (): void => {
    context.fillStyle = "#fff6e6";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = "#ffe9c7";
    context.fillRect(0, LINE_Y, WIDTH, HEIGHT - LINE_Y);
    const danger = box.fruits.some((fruit) => fruit.over > 0.2);
    context.strokeStyle = danger ? "#e5383b" : "#e0a96d";
    context.lineWidth = danger ? 3 : 2;
    context.setLineDash([10, 8]);
    context.beginPath();
    context.moveTo(0, LINE_Y);
    context.lineTo(WIDTH, LINE_Y);
    context.stroke();
    if (!box.over && cooldown <= 0) {
      context.strokeStyle = "rgba(150, 100, 60, 0.3)";
      context.lineWidth = 2;
      context.setLineDash([4, 8]);
      context.beginPath();
      context.moveTo(aim, HOLD_Y);
      context.lineTo(aim, HEIGHT);
      context.stroke();
    }
    context.setLineDash([]);
    if (!box.over && cooldown <= 0) drawFruit(held, aim, HOLD_Y, 0);
    for (const fruit of box.fruits) {
      drawFruit(fruit.level, fruit.x, fruit.y, fruit.angle, fruit.y > LINE_Y ? Math.min(1, 0.75 + fruit.age * 2.5) : 1);
    }
    for (const pop of pops) {
      const t = pop.age / 0.35;
      context.globalAlpha = 1 - t;
      context.strokeStyle = pop.color;
      context.lineWidth = 6 * (1 - t) + 1;
      context.beginPath();
      context.arc(pop.x, pop.y, pop.radius * (1 + t * 0.45), 0, Math.PI * 2);
      context.stroke();
    }
    context.globalAlpha = 1;
    if (box.score !== shownScore) {
      shownScore = box.score;
      scores.set("Score", box.score);
      scores.set("Best", Math.max(box.score, load("best:fruit-merge", 0)));
    }
  };

  let last = performance.now();
  let pending = 0;
  let request = 0;
  const loop = (now: number): void => {
    request = requestAnimationFrame(loop);
    pending = Math.min(pending + (now - last) / 1000, 0.1);
    last = now;
    while (pending >= STEP) {
      advance();
      pending -= STEP;
    }
    draw();
  };

  const onKey = (event: KeyboardEvent): void => {
    const down = event.type === "keydown";
    if (event.code === "ArrowLeft" || event.code === "KeyA") steering = down ? -1 : Math.max(steering, 0);
    else if (event.code === "ArrowRight" || event.code === "KeyD") steering = down ? 1 : Math.min(steering, 0);
    else if (event.code === "Space" && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      if (down && !event.repeat) drop();
    }
  };
  canvas.addEventListener("pointermove", (event) => {
    aim = clampX(held, pointerIn(canvas, event, WIDTH).x);
  });
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    aim = clampX(held, pointerIn(canvas, event, WIDTH).x);
  });
  canvas.addEventListener("pointerup", (event) => {
    if (event.button === 0) drop();
  });
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  wear(load<LookId>("fruit:look", "fruit"));
  start(load<Saved | null>("fruit:game", null));
  request = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(request);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("keyup", onKey);
    recordBest("fruit-merge", box.score);
    persist();
  };
}
