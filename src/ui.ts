import { button, el } from "./dom";
import { sound } from "./sound";
import { load } from "./storage";
import type { PetKind } from "./pet";
import type { Town } from "./towns";
import { slotCenter, SLOT_COUNT, WORLD_SIZE } from "./world/layout";

export function bestScore(town: Town): number {
  return load(`best:${town.gameId}`, 0);
}

const ICONS = {
  music: "M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  sound: "M4 9v6h4l5 4V5L8 9H4ZM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12",
};

/** Buttons that switch music and sounds. CSS crosses them out to match the classes on the page. */
function audioButtons(): HTMLElement {
  return el(
    "div",
    "audio",
    ...([["music", "N"], ["sound", "M"]] as const).map(([channel, shortcut]) => {
      const toggle = button("", `icon ${channel}`, () => sound.toggle(channel));
      toggle.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[channel]}"/><path class="cross" d="M3 3l18 18"/></svg>`;
      toggle.title = `${channel === "music" ? "Music" : "Sounds"} on or off (${shortcut} on the island)`;
      toggle.setAttribute("aria-label", `Turn ${channel === "music" ? "music" : "sounds"} on or off`);
      toggle.addEventListener("mousedown", (event) => event.preventDefault()); // keeps the keyboard with the game
      return toggle;
    }),
  );
}

/** Everything drawn over the 3D world: key hints, minimap, prompts, the pet picker and game windows. */
export class UI {
  private readonly root = el("div", "ui");
  private readonly prompt: HTMLButtonElement;
  private readonly toast = el("div", "toast");
  private readonly mapCanvas = el("canvas", "minimap");
  /** Island and town markers, drawn once; only the arrow changes from frame to frame. */
  private readonly mapBackground = el("canvas");
  private toastTimer = 0;
  private promptKey = "";

  constructor(
    islandMap: HTMLCanvasElement,
    private readonly towns: readonly Town[],
    actions: { play: () => void; switchPet: () => void },
    touchControls: HTMLElement,
  ) {
    this.prompt = button("", "prompt", actions.play);
    this.prompt.hidden = true;
    this.mapCanvas.width = this.mapCanvas.height = 360;
    this.drawMapBackground(islandMap);
    this.mapCanvas.setAttribute("role", "img");
    this.mapCanvas.setAttribute("aria-label", "Island map");
    const hints = el("div", "hints");
    for (const [key, action] of [["WASD", "move"], ["Shift", "run"], ["Space", "jump"], ["Drag", "look"]]) {
      hints.append(el("span", "", el("kbd", "", key), ` ${action}`));
    }
    const swap = button("Switch pet", "switch", actions.switchPet);
    swap.append(el("span", "keys-only", " (C)"));
    this.root.append(hints, el("div", "corner", this.mapCanvas, swap, audioButtons()), this.toast, touchControls, this.prompt);
    document.body.append(this.root);
  }

  /** Offers to start the game of the town the player stands in. */
  offer(town: Town | null): void {
    const best = town ? bestScore(town) : 0;
    const key = town ? `${town.gameId}:${best}` : "";
    if (key === this.promptKey) return;
    this.promptKey = key;
    this.prompt.hidden = !town;
    if (!town) return;
    this.prompt.replaceChildren(el("kbd", "keys-only", "E"), ` Play ${town.gameTitle}`);
    if (best > 0) this.prompt.append(el("small", "", `${town.bestLabel ?? "Best"} ${best.toLocaleString()}`));
  }

  announce(text: string): void {
    this.toast.textContent = text;
    this.toast.classList.add("visible");
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove("visible"), 2600);
  }

  private drawMapBackground(islandMap: HTMLCanvasElement): void {
    const size = (this.mapBackground.width = this.mapBackground.height = this.mapCanvas.width);
    const context = this.mapBackground.getContext("2d")!;
    const at = (value: number): number => (value / WORLD_SIZE + 0.5) * size;
    context.beginPath();
    context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    context.clip();
    context.imageSmoothingQuality = "high";
    context.drawImage(islandMap, 0, 0, size, size);
    context.globalCompositeOperation = "multiply";
    context.fillStyle = "#fffdf5";
    context.fillRect(0, 0, size, size);
    context.globalCompositeOperation = "source-over";
    context.font = '800 24px "Segoe UI", system-ui, sans-serif';
    context.textAlign = "center";
    context.textBaseline = "middle";
    for (let slot = 0; slot < SLOT_COUNT; slot++) {
      const town = this.towns.find((candidate) => candidate.slot === slot);
      const center = slotCenter(slot);
      context.beginPath();
      context.arc(at(center.x), at(center.z), town ? 21 : 10, 0, Math.PI * 2);
      context.fillStyle = town ? town.color : "rgba(255,255,255,0.75)";
      context.fill();
      if (!town) continue;
      context.lineWidth = 4;
      context.strokeStyle = "#ffffff";
      context.stroke();
      context.fillStyle = town.textColor;
      context.fillText(town.badge, at(center.x), at(center.z) + 2);
    }
  }

  drawMap(x: number, z: number, heading: number): void {
    const context = this.mapCanvas.getContext("2d")!;
    const size = this.mapCanvas.width;
    context.clearRect(0, 0, size, size);
    context.drawImage(this.mapBackground, 0, 0);
    context.save();
    context.translate((x / WORLD_SIZE + 0.5) * size, (z / WORLD_SIZE + 0.5) * size);
    context.rotate(Math.PI - heading);
    context.beginPath();
    context.moveTo(0, -17);
    context.lineTo(12, 13);
    context.lineTo(0, 6);
    context.lineTo(-12, 13);
    context.closePath();
    context.fillStyle = "#22252b";
    context.fill();
    context.lineWidth = 4;
    context.strokeStyle = "#ffffff";
    context.stroke();
    context.restore();
  }

  /** Start screen. Resolves with the chosen pet. */
  pickPet(preview: (kind: PetKind) => void): Promise<PetKind> {
    return new Promise((resolve) => {
      const choices = el("div", "choices");
      const screen = el(
        "div",
        "picker",
        el("h1", "", "Puzzle Island"),
        el("p", "", "Who is exploring today?"),
        choices,
      );
      for (const [kind, label] of [["cat", "Cat"], ["dog", "Dog"]] as const) {
        const choice = button(label, "", () => {
          screen.remove();
          this.root.hidden = false;
          resolve(kind);
        });
        choice.addEventListener("pointerenter", () => preview(kind));
        choice.addEventListener("focus", () => preview(kind));
        choices.append(choice);
      }
      this.root.hidden = true;
      document.body.append(screen);
    });
  }

  /** Opens a town's game in a window over the island. Resolves when the player leaves it. */
  playGame(town: Town): Promise<void> {
    return new Promise((resolve) => {
      let stop: (() => void) | null = null;
      let open = true;
      const body = el("div", "game-body", el("p", "loading", "Loading…"));
      const leave = button("Leave", "leave", () => close());
      const dialog = el(
        "section",
        town.wide ? "game-window wide" : "game-window",
        el("header", "", el("h2", "", town.gameTitle), el("div", "", audioButtons(), leave)),
        el("p", "help", town.help),
        body,
      );
      dialog.tabIndex = -1;
      dialog.setAttribute("role", "dialog");
      dialog.setAttribute("aria-modal", "true");
      dialog.setAttribute("aria-label", town.gameTitle);
      dialog.style.setProperty("--accent", town.color);
      const backdrop = el("div", "backdrop", dialog);

      const onKey = (event: KeyboardEvent): void => {
        if (event.key === "Escape") close();
      };
      const close = (): void => {
        if (!open) return;
        open = false;
        window.removeEventListener("keydown", onKey);
        stop?.();
        backdrop.remove();
        this.root.hidden = false;
        resolve();
      };
      window.addEventListener("keydown", onKey);
      this.root.hidden = true;
      document.body.append(backdrop);
      dialog.focus();

      town.loadGame().then(
        (game) => {
          if (!open) return; // left before it finished loading
          body.replaceChildren();
          stop = game.mount(body);
        },
        (error: unknown) => {
          console.error(error);
          body.replaceChildren(el("p", "loading", "This game could not be loaded. Leave and try again."));
        },
      );
    });
  }
}
