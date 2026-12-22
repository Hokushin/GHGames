import { button, el } from "../../dom";
import { sound } from "../../sound";
import { load } from "../../storage";
import { recordBest, resultCard } from "../panel";
import { Arena, ARENA_RADIUS, BOOST_MASS, radiusOf, type Snake } from "./logic";

const STEP = 1 / 60;
const COLORS: readonly (readonly [string, string])[] = [
  ["#35c46a", "#b9f27c"], ["#ff5d73", "#ffc0c9"], ["#4d8dff", "#a9d1ff"], ["#ffb627", "#fff0a6"],
  ["#a35bf0", "#e0bdff"], ["#1fc7c1", "#a5f7ee"], ["#ff7a35", "#ffd2a8"], ["#f25fc0", "#ffc9ec"],
  ["#7bb800", "#dcf58a"], ["#6573e8", "#c6ccff"], ["#d8443c", "#ffb08a"], ["#2a9d8f", "#e9f5a0"],
];

export function mount(root: HTMLElement): () => void {
  const canvas = el("canvas", "arena");
  const context = canvas.getContext("2d")!;
  const board = el("ol", "leaders");
  const boost = button("Boost", "round big boost touch-only", () => {});
  const stage = el("div", "stage", canvas, board, boost);
  root.append(
    el(
      "div",
      "",
      stage,
      el("p", "tip keys-only", "Steer with the mouse, or ← →. Hold the mouse button or Space to boost."),
      el("p", "tip touch-only", "Drag anywhere to steer. Hold Boost to sprint, which costs a little length."),
    ),
  );

  let arena = new Arena();
  let result: HTMLElement | null = null;
  let turning = 0;
  let sprinting = false;
  let shownRanking = -1;
  let seconds = 0;
  /** Pop-up words over the player, e.g. for beating a rival. */
  let cheer = { text: "", age: 9 };
  const view = { width: 0, height: 0, x: 0, y: 0, zoom: 1 };

  const resize = new ResizeObserver(() => {
    const density = Math.min(window.devicePixelRatio || 1, 2);
    view.width = canvas.clientWidth;
    view.height = canvas.clientHeight;
    canvas.width = Math.round(view.width * density);
    canvas.height = Math.round(view.height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
  });
  resize.observe(canvas);

  const start = (): void => {
    result?.remove();
    result = null;
    arena = new Arena();
    sprinting = false;
    const [head] = arena.player.body;
    view.x = head.x;
    view.y = head.y;
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
  };

  const lengthOf = (snake: Snake): number => Math.floor(snake.mass);

  const advance = (): void => {
    const { player } = arena;
    if (turning) player.aim = player.heading + turning * 0.9;
    player.boosting = sprinting;
    for (const event of arena.step(STEP)) {
      if (event.kind === "ate") sound.play("munch", Math.min(event.mass, 6));
      else if (event.kind === "beat") {
        sound.play("clear", 1);
        cheer = { text: `You beat ${event.name}!`, age: 0 };
      } else {
        const length = lengthOf(player);
        const previous = load("best:snake", 0);
        recordBest("snake", length);
        sound.play(length > previous ? "win" : "lose");
        result = resultCard(
          event.by ? `${event.by} got you!` : "You hit the edge!",
          `${length > previous ? "New best length" : "Your length"}: ${length.toLocaleString()}.`,
          start,
        );
        stage.append(result);
      }
    }
  };

  const drawSnake = (snake: Snake): void => {
    const radius = radiusOf(snake.mass) * view.zoom;
    const [main, light] = COLORS[snake.color % COLORS.length];
    const at = (i: number): [number, number] => [toX(snake.body[i].x), toY(snake.body[i].y)];
    if (!snake.body.some((_, i) => i % 8 === 0 && onScreen(...at(i), radius * 6 + 60))) return;

    // New snakes blink while nothing can touch them.
    context.globalAlpha = snake.safe > 0 && Math.sin(seconds * 14) > 0 ? 0.5 : 1;
    context.lineCap = context.lineJoin = "round";
    const line = (): void => {
      context.beginPath();
      snake.body.forEach((_, i) => context.lineTo(...at(i)));
      context.stroke();
    };
    if (snake.boosting && snake.mass > BOOST_MASS) {
      context.strokeStyle = light;
      context.globalAlpha *= 0.35;
      context.lineWidth = radius * 3;
      line();
      context.globalAlpha = 1;
    }
    context.strokeStyle = "rgba(20, 30, 50, 0.35)";
    context.lineWidth = radius * 2 + 3;
    line();
    context.strokeStyle = main;
    context.lineWidth = radius * 2;
    line();
    context.fillStyle = light;
    for (let i = snake.body.length - 1; i > 1; i--) {
      if (i % 5 > 1) continue;
      const [x, y] = at(i);
      context.beginPath();
      context.arc(x, y, radius * 0.62, 0, Math.PI * 2);
      context.fill();
    }

    const [x, y] = at(0);
    context.fillStyle = main;
    context.beginPath();
    context.arc(x, y, radius * 1.12, 0, Math.PI * 2);
    context.fill();
    for (const side of [-1, 1]) {
      const angle = snake.heading + side * 0.62;
      const eyeX = x + Math.cos(angle) * radius * 0.68;
      const eyeY = y + Math.sin(angle) * radius * 0.68;
      context.fillStyle = "#ffffff";
      context.beginPath();
      context.arc(eyeX, eyeY, radius * 0.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#1c2230";
      context.beginPath();
      context.arc(eyeX + Math.cos(snake.aim) * radius * 0.14, eyeY + Math.sin(snake.aim) * radius * 0.14, radius * 0.22, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    context.font = `700 ${Math.max(12, radius * 0.8)}px "Segoe UI", system-ui, sans-serif`;
    context.textAlign = "center";
    context.fillStyle = "rgba(255, 255, 255, 0.92)";
    context.fillText(snake.name, x, y - radius * 1.7);
  };

  const toX = (x: number): number => (x - view.x) * view.zoom + view.width / 2;
  const toY = (y: number): number => (y - view.y) * view.zoom + view.height / 2;
  const onScreen = (x: number, y: number, margin: number): boolean =>
    x > -margin && y > -margin && x < view.width + margin && y < view.height + margin;

  const draw = (delta: number): void => {
    const { player } = arena;
    const [head] = player.body;
    const zoom = Math.min(view.width, view.height) / (390 + radiusOf(player.mass) * 17);
    view.zoom += (zoom - view.zoom) * (view.zoom === 1 ? 1 : Math.min(1, delta * 2));
    view.x += (head.x - view.x) * Math.min(1, delta * 12);
    view.y += (head.y - view.y) * Math.min(1, delta * 12);

    context.fillStyle = "#151d36";
    context.fillRect(0, 0, view.width, view.height);
    context.fillStyle = "#222e52";
    context.beginPath();
    context.arc(toX(0), toY(0), ARENA_RADIUS * view.zoom, 0, Math.PI * 2);
    context.fill();
    // Dots on the floor make speed visible.
    const gap = 60;
    context.fillStyle = "#31406d";
    const across = view.width / 2 / view.zoom;
    const down = view.height / 2 / view.zoom;
    for (let x = Math.ceil((view.x - across) / gap) * gap; x < view.x + across; x += gap) {
      for (let y = Math.ceil((view.y - down) / gap) * gap; y < view.y + down; y += gap) {
        if (x * x + y * y < ARENA_RADIUS ** 2) context.fillRect(toX(x) - 1.5, toY(y) - 1.5, 3, 3);
      }
    }
    context.strokeStyle = "#ff5d73";
    context.lineWidth = 10 * view.zoom;
    context.beginPath();
    context.arc(toX(0), toY(0), ARENA_RADIUS * view.zoom, 0, Math.PI * 2);
    context.stroke();

    for (const bite of arena.food) {
      const x = toX(bite.x);
      const y = toY(bite.y);
      if (!onScreen(x, y, 20)) continue;
      const pulse = 1 + Math.sin(seconds * 4 + bite.x) * 0.12;
      const size = (4 + Math.sqrt(bite.mass) * 2.6) * pulse * view.zoom;
      const [main, light] = COLORS[bite.color % COLORS.length];
      context.globalAlpha = 0.25;
      context.fillStyle = main;
      context.beginPath();
      context.arc(x, y, size * 1.9, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      context.fillStyle = light;
      context.beginPath();
      context.arc(x, y, size, 0, Math.PI * 2);
      context.fill();
    }
    for (const snake of [...arena.ranking].reverse()) if (snake !== player) drawSnake(snake);
    if (player.alive) drawSnake(player);

    // Small map: where you are, and the biggest rival
    const mapSize = Math.min(34, view.width * 0.09);
    const mapX = mapSize + 12;
    const mapY = view.height - mapSize - 12;
    context.fillStyle = "rgba(10, 16, 34, 0.7)";
    context.beginPath();
    context.arc(mapX, mapY, mapSize, 0, Math.PI * 2);
    context.fill();
    const dot = (snake: Snake, color: string, size: number): void => {
      context.fillStyle = color;
      context.beginPath();
      context.arc(mapX + (snake.body[0].x / ARENA_RADIUS) * mapSize, mapY + (snake.body[0].y / ARENA_RADIUS) * mapSize, size, 0, Math.PI * 2);
      context.fill();
    };
    const [biggest] = arena.ranking;
    if (biggest && biggest !== player) dot(biggest, "#ffb627", 3);
    if (player.alive) dot(player, "#ffffff", 3);

    if (cheer.age < 1.8) {
      context.globalAlpha = 1 - (cheer.age / 1.8) ** 3;
      context.font = '800 24px "Segoe UI", system-ui, sans-serif';
      context.textAlign = "center";
      context.fillStyle = "#ffffff";
      context.fillText(cheer.text, view.width / 2, view.height * 0.3 - cheer.age * 14);
      context.globalAlpha = 1;
    }
  };

  const showRanking = (): void => {
    const now = Math.floor(seconds * 3);
    if (now === shownRanking) return; // a few times a second is plenty
    shownRanking = now;
    const { ranking, player } = arena;
    const rows = ranking.slice(0, 5).map((snake, i) => ({ snake, place: i + 1 }));
    const place = ranking.indexOf(player);
    if (place >= 5) rows.push({ snake: player, place: place + 1 });
    board.replaceChildren(
      ...rows.map(({ snake, place }) => {
        const line = el("li", snake === player ? "you" : "", el("span", "", `${place}. ${snake.name}`), el("b", "", lengthOf(snake).toLocaleString()));
        line.style.setProperty("--color", COLORS[snake.color % COLORS.length][1]);
        return line;
      }),
    );
  };

  let last = performance.now();
  let pending = 0;
  let request = 0;
  const loop = (now: number): void => {
    request = requestAnimationFrame(loop);
    const delta = Math.min((now - last) / 1000, 0.1);
    last = now;
    pending += delta;
    seconds += delta;
    cheer.age += delta;
    while (pending >= STEP) {
      advance();
      pending -= STEP;
    }
    draw(delta);
    showRanking();
  };

  // Mouse: always steers toward the pointer. Finger: steers by the direction of the drag, like a joystick.
  let anchor: { id: number; x: number; y: number } | null = null;
  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse") {
      if (event.button === 0) sprinting = true;
      return;
    }
    anchor ??= { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") {
      const bounds = canvas.getBoundingClientRect();
      const [head] = arena.player.body;
      const scale = view.width / bounds.width;
      arena.player.aim = Math.atan2((event.clientY - bounds.top) * scale - toY(head.y), (event.clientX - bounds.left) * scale - toX(head.x));
      return;
    }
    if (anchor?.id !== event.pointerId) return;
    const dx = event.clientX - anchor.x;
    const dy = event.clientY - anchor.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 10) return;
    arena.player.aim = Math.atan2(dy, dx);
    // The anchor trails behind the finger, so reversing direction never takes a long drag.
    if (distance > 50) {
      anchor.x += (dx / distance) * (distance - 50);
      anchor.y += (dy / distance) * (distance - 50);
    }
  });
  const onUp = (event: PointerEvent): void => {
    if (event.pointerType === "mouse") sprinting = false;
    if (anchor?.id === event.pointerId) anchor = null;
  };
  boost.addEventListener("pointerdown", (event) => {
    boost.setPointerCapture(event.pointerId);
    sprinting = true;
  });
  for (const type of ["pointerup", "pointercancel"] as const) boost.addEventListener(type, () => (sprinting = false));
  boost.addEventListener("contextmenu", (event) => event.preventDefault());

  const onKey = (event: KeyboardEvent): void => {
    const down = event.type === "keydown";
    if (event.code === "ArrowLeft" || event.code === "KeyA") turning = down ? -1 : Math.max(turning, 0);
    else if (event.code === "ArrowRight" || event.code === "KeyD") turning = down ? 1 : Math.min(turning, 0);
    else if (event.code === "Space" && !(event.target instanceof HTMLButtonElement)) sprinting = down;
    else return;
    if (event.code !== "Space" || !(event.target instanceof HTMLButtonElement)) event.preventDefault();
  };
  const onBlur = (): void => {
    turning = 0;
    sprinting = false;
  };
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  window.addEventListener("blur", onBlur);
  start();
  request = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(request);
    resize.disconnect();
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("keyup", onKey);
    window.removeEventListener("blur", onBlur);
    if (arena.player.alive) recordBest("snake", lengthOf(arena.player));
  };
}
