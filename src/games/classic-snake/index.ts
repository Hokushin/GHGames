import { button, el } from "../../dom";
import { sound } from "../../sound";
import { load } from "../../storage";
import { recordBest, resultCard } from "../panel";
import { Garden, type Direction, type SnakeEvent } from "./logic";
import { LOOKS, Painter } from "./painter";

const SWIPE_DISTANCE = 18;
const KEYS: Record<string, Direction> = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
};

export function mount(root: HTMLElement): () => void {
  const canvas = el("canvas", "arena garden");
  const painter = new Painter(canvas.getContext("2d")!);
  const score = el("strong");
  const best = el("strong");
  const tally = el("div", "garden-tally", el("span", "", "Score ", score), el("span", "", "Best ", best));
  const pauseButton = button("Pause", "garden-pause", () => togglePause());
  const ready = el(
    "div",
    "garden-ready",
    el("b", "", "Ready?"),
    el("span", "keys-only", "Press an arrow key to start"),
    el("span", "touch-only", "Swipe to start"),
  );
  const stage = el("div", "stage", canvas, tally, pauseButton);
  root.append(
    el(
      "div",
      "",
      stage,
      el("p", "tip keys-only", "Turn with the arrow keys or WASD. Space pauses. A golden apple doubles your length!"),
      el("p", "tip touch-only", "Swipe anywhere to turn. A golden apple doubles your length!"),
    ),
  );

  let garden = new Garden();
  /** "ready" waits for the first turn. */
  let mode: "ready" | "running" | "paused" | "over" = "ready";
  let bestBefore = 0;
  let card: HTMLElement | null = null;

  const resize = new ResizeObserver(() => {
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * density);
    canvas.height = Math.round(canvas.clientHeight * density);
    painter.resize(canvas.clientWidth, canvas.clientHeight, density);
  });
  resize.observe(canvas);

  const show = (next: HTMLElement | null): void => {
    card?.remove();
    card = next;
    if (next) stage.append(next);
  };

  const setMode = (next: typeof mode): void => {
    mode = next;
    pauseButton.hidden = mode !== "running";
    if (mode === "ready") show(ready);
    else if (mode === "running") show(null);
    else if (mode === "paused") {
      show(
        el(
          "div",
          "result",
          el("h3", "", "Paused"),
          el("p", "", "The snakes are waiting for you."),
          button("Resume", "primary", () => togglePause()),
          " ",
          button("Restart", "", () => start()),
        ),
      );
    }
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur(); // keeps Space for pausing
  };

  const showScore = (): void => {
    score.textContent = garden.score.toLocaleString();
    best.textContent = recordBest("classic-snake", garden.score).toLocaleString();
  };

  const start = (): void => {
    bestBefore = load("best:classic-snake", 0);
    garden = new Garden();
    painter.reset(garden);
    showScore();
    setMode("ready");
  };

  const finish = (event: SnakeEvent & { kind: "crashed" }): void => {
    setMode("over");
    const isBest = garden.score > bestBefore;
    sound.play(isBest ? "win" : "lose");
    show(
      resultCard(
        event.into === garden.player ? "You bit your own tail!" : `You hit the ${LOOKS[event.into.id].name} snake!`,
        `${isBest ? "New best" : "Your score"}: ${garden.score.toLocaleString()}.`,
        start,
      ),
    );
  };

  const advance = (): void => {
    for (const event of garden.step()) {
      const mine = event.snake === garden.player;
      if (event.kind === "ate") {
        painter.ate(event.snake, event.at, event.golden);
        if (!mine) continue;
        if (event.golden) sound.play("clear", 5);
        else sound.play("munch", garden.eaten % 6);
        showScore();
      } else if (mine) finish(event);
      else {
        painter.crashed(event.snake);
        if (event.into === garden.player) sound.play("clear", 1);
      }
    }
  };

  let last = performance.now();
  let pending = 0;
  let request = 0;
  const loop = (now: number): void => {
    request = requestAnimationFrame(loop);
    const delta = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (mode === "running") {
      pending += delta * 1000;
      while (mode === "running" && pending >= garden.pace) {
        pending -= garden.pace;
        advance();
      }
    }
    // Before the first step and after a crash, the snakes rest in the middle of their squares.
    const progress = mode === "ready" || mode === "over" ? 1 : Math.min(1, pending / garden.pace);
    painter.draw(garden, progress, mode === "paused" ? 0 : delta);
  };

  const togglePause = (): void => {
    if (mode === "running") setMode("paused");
    else if (mode === "paused") setMode("running");
  };

  const turn = (direction: Direction): void => {
    if (mode === "over") return;
    garden.turn(direction);
    if (mode === "ready") pending = garden.pace; // leaves at once
    if (mode !== "running") setMode("running");
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "Space" && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      if (!event.repeat) togglePause();
      return;
    }
    const direction = KEYS[event.code];
    if (!direction) return;
    event.preventDefault();
    if (!event.repeat) turn(direction);
  };
  const onAway = (): void => {
    if (mode === "running") setMode("paused");
  };
  window.addEventListener("keydown", onKey);
  window.addEventListener("blur", onAway);
  document.addEventListener("visibilitychange", onAway);

  let from: { x: number; y: number } | null = null;
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    from = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!from) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_DISTANCE) return;
    from = { x: event.clientX, y: event.clientY }; // one long drag can make several turns
    turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
  });
  for (const type of ["pointerup", "pointercancel"] as const) canvas.addEventListener(type, () => (from = null));

  start();
  request = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(request);
    resize.disconnect();
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("blur", onAway);
    document.removeEventListener("visibilitychange", onAway);
  };
}
