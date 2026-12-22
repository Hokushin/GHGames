import * as THREE from "three";
import { FollowCamera } from "./follow-camera";
import { Input } from "./input";
import type { PetKind } from "./pet";
import { Player } from "./player";
import { sound } from "./sound";
import { load, save } from "./storage";
import "./style.css";
import { TOWNS, type Town } from "./towns";
import { TownBuilder } from "./towns/builder";
import { buildEmptyPlot } from "./towns/themes";
import { TouchControls, trackTouch } from "./touch-controls";
import { UI } from "./ui";
import { Colliders } from "./world/colliders";
import { clearance, HUB_RADIUS, ISLAND_RADIUS, nearestSlot, slotCenter, SLOT_COUNT, townDistance } from "./world/layout";
import { Portal } from "./world/portal";
import { Scenery } from "./world/scenery";
import { Terrain } from "./world/terrain";

const PORTAL_REACH = 5;
const EMPTY_GROUND = [206, 178, 134] as const;
const HORIZON = 0xc9ebf7;

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(HORIZON, 110, 420);
scene.add(skyDome());

scene.add(new THREE.HemisphereLight(0xe8f6ff, 0x9a9a6a, 1.7));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
const SUN_OFFSET = new THREE.Vector3(38, 60, 30);
sun.castShadow = true;
// Phones have dense screens and small GPUs, so they get slightly softer rendering.
const onPhone = matchMedia("(pointer: coarse)").matches;
sun.shadow.mapSize.setScalar(onPhone ? 1024 : 2048);
const shadowRange = 46;
sun.shadow.camera.left = sun.shadow.camera.bottom = -shadowRange;
sun.shadow.camera.right = sun.shadow.camera.top = shadowRange;
sun.shadow.camera.far = 160;
sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target);

const colliders = new Colliders();
const townAt = new Map(TOWNS.map((town) => [town.slot, town]));
const terrain = new Terrain(
  Array.from({ length: SLOT_COUNT }, (_, slot) => townAt.get(slot)?.ground ?? EMPTY_GROUND),
  renderer.capabilities.getMaxAnisotropy(),
);
scene.add(terrain.mesh);

const portals = new Map<Town, Portal>();
for (let slot = 0; slot < SLOT_COUNT; slot++) {
  const center = slotCenter(slot);
  const builder = new TownBuilder(slot, terrain.heightAt(center.x, center.z), colliders);
  const town = townAt.get(slot);
  if (town) {
    town.build(builder);
    builder.arch(town.name, town.color, town.textColor);
    const portal = new Portal(town.color);
    portals.set(town, portal);
    builder.group.add(portal.group);
  } else {
    buildEmptyPlot(builder);
  }
  scene.add(builder.finish());
}

const scenery = new Scenery(terrain, colliders);
scene.add(scenery.group);

const input = new Input();
const player = new Player(load<PetKind>("pet", "cat"), scene, terrain, colliders);
const view = new FollowCamera(canvas, terrain);
trackTouch();
const touchControls = new TouchControls(input);
const ui = new UI(terrain.map, TOWNS, { play: () => void play(), switchPet }, touchControls.root);

type Mode = "picking" | "exploring" | "playing";
let mode: Mode = "picking";
let nearTown: Town | null = null;
let currentSlot = -1;

function setMode(next: Mode): void {
  mode = next;
  input.enabled = next === "exploring";
  touchControls.release();
  sound.distant = next === "playing";
}

function speak(): void {
  sound.play(player.pet.kind === "cat" ? "meow" : "bark");
}

player.onEvent = (event) => {
  if (event !== "step") return sound.play(event);
  const { x, y, z } = player.position;
  sound.play(y < 0.1 ? "stepWater" : clearance(x, z) < 0 ? "stepHard" : "stepGrass");
};

let nextChirp = 3;

/** Waves near the shore, water at the fountain and birds inland. */
function updateAmbience(time: number): void {
  const { x, z } = player.position;
  const fromHub = Math.hypot(x, z);
  const sea = THREE.MathUtils.smoothstep(fromHub, ISLAND_RADIUS - 50, ISLAND_RADIUS);
  const fountain = Math.max(0, 1 - fromHub / (HUB_RADIUS * 2.2)) ** 2;
  // How far the fountain lies along the camera's right-hand direction
  const fountainSide = fromHub > 0 ? (-x * Math.cos(view.yaw) + z * Math.sin(view.yaw)) / Math.max(fromHub, 4) : 0;
  sound.surround({ sea, fountain, fountainSide });
  if (time < nextChirp) return;
  nextChirp = time + 2.5 + Math.random() * 6;
  if (sea < 0.7) sound.play("chirp");
}

function switchPet(): void {
  const kind = player.pet.kind === "cat" ? "dog" : "cat";
  player.setKind(kind);
  save("pet", kind);
  speak();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); // so Space jumps again
}

async function play(): Promise<void> {
  if (mode !== "exploring" || !nearTown) return;
  setMode("playing");
  sound.play("enter");
  await ui.playGame(nearTown);
  sound.play("leave");
  setMode("exploring");
}

function skyDome(): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(800, 32, 24);
  const top = new THREE.Color(0x3f9fe8);
  const horizon = new THREE.Color(HORIZON);
  const color = new THREE.Color();
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    const height = Math.max(0, positions.getY(i) / 800);
    color.lerpColors(horizon, top, Math.min(1, height * 1.7)).toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  dome.renderOrder = -1;
  return dome;
}

/** Works out which town the player is in, greets them on arrival and offers its game at the portal. */
function updateTown(): void {
  const { x, z } = player.position;
  const slot = townDistance(x, z) < 0 ? nearestSlot(x, z) : -1;
  if (slot !== currentSlot) {
    currentSlot = slot;
    if (townAt.has(slot)) sound.play("arrive");
    if (slot >= 0) ui.announce(townAt.get(slot) ? `Welcome to ${townAt.get(slot)!.name}!` : "This plot is waiting for a new town");
  }
  const town = townAt.get(slot) ?? null;
  const center = slotCenter(Math.max(slot, 0));
  nearTown = town && Math.hypot(x - center.x, z - center.z) < PORTAL_REACH ? town : null;
  ui.offer(nearTown);
}

function resize(): void {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, onPhone ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  view.camera.aspect = window.innerWidth / window.innerHeight;
  view.camera.updateProjectionMatrix();
  renderer.render(scene, view.camera); // the loop is idle while a town's game is open
}

const timer = new THREE.Timer();
timer.connect(document); // no time jump after the tab was hidden

function frame(): void {
  timer.update();
  if (mode === "playing") return;
  const delta = Math.min(timer.getDelta(), 0.1); // cap long frames so movement stays stable

  player.update(delta, input, view.yaw);
  if (mode === "exploring") {
    updateTown();
    if (input.wasTapped("KeyE", "Enter")) void play();
    if (input.wasTapped("KeyC")) switchPet();
    if (input.wasTapped("KeyM")) sound.toggle("sound");
    if (input.wasTapped("KeyN")) sound.toggle("music");
  } else {
    view.yaw = Math.sin(timer.getElapsed() * 0.5) * 0.35;
  }
  view.update(delta, player.position, input.move.x);
  input.endFrame();

  sun.target.position.copy(player.position);
  sun.position.copy(player.position).add(SUN_OFFSET);
  const time = timer.getElapsed();
  scenery.update(time);
  updateAmbience(time);
  for (const [town, portal] of portals) portal.update(time, town === nearTown);
  ui.drawMap(player.position.x, player.position.z, player.heading);
  renderer.render(scene, view.camera);
}

player.heading = 0; // the start screen shows the pet from the front, with the towns behind it
view.update(0, player.position, 0, true);
window.addEventListener("resize", resize);
resize();
setMode("picking");
renderer.setAnimationLoop(frame);

void ui.pickPet((kind) => player.setKind(kind)).then((kind) => {
  player.setKind(kind);
  save("pet", kind);
  speak();
  player.heading = Math.PI; // turn toward the towns
  setMode("exploring");
});

// Lets you inspect the running game from the browser console; removed from production builds.
if (import.meta.env.DEV) Object.assign(window, { game: { scene, view, renderer, player, sound, TOWNS, slotCenter } });
