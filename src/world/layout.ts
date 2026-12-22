/**
 * Where everything sits on the island. Towns stand on a ring of evenly spaced slots around the hub.
 * To make room for more towns, raise SLOT_COUNT and RING_RADIUS: the coast, terrain, paths,
 * trees and minimap all follow from these numbers.
 */
export const SLOT_COUNT = 8;
export const RING_RADIUS = 74;
export const TOWN_RADIUS = 17;
export const HUB_RADIUS = 11;
export const ISLAND_RADIUS = RING_RADIUS + TOWN_RADIUS + 25;
/** Side of the square that holds the island and its shallows. */
export const WORLD_SIZE = ISLAND_RADIUS * 2 + 60;

const PATH_HALF_WIDTH = 2;
const LOOP_ROAD_RADIUS = 44;
const SLOT_ANGLE = (Math.PI * 2) / SLOT_COUNT;

export interface Point {
  x: number;
  z: number;
}

/** Compass angle of a slot: 0 points to +Z (south on the minimap), growing toward +X. */
export function slotAngle(slot: number): number {
  return slot * SLOT_ANGLE;
}

export function slotCenter(slot: number): Point {
  const angle = slotAngle(slot);
  return { x: Math.sin(angle) * RING_RADIUS, z: Math.cos(angle) * RING_RADIUS };
}

export function nearestSlot(x: number, z: number): number {
  return (Math.round(Math.atan2(x, z) / SLOT_ANGLE) + SLOT_COUNT) % SLOT_COUNT;
}

/** Distance outside the nearest town circle; negative inside it. */
export function townDistance(x: number, z: number): number {
  const center = slotCenter(nearestSlot(x, z));
  return Math.hypot(x - center.x, z - center.z) - TOWN_RADIUS;
}

/** Distance outside the nearest path or the hub plaza; negative on it. */
export function pathDistance(x: number, z: number): number {
  const radius = Math.hypot(x, z);
  const angle = slotAngle(nearestSlot(x, z));
  const along = x * Math.sin(angle) + z * Math.cos(angle);
  const across = Math.abs(x * Math.cos(angle) - z * Math.sin(angle));
  const spoke = along <= RING_RADIUS ? across : Math.hypot(across, along - RING_RADIUS);
  const loop = Math.abs(radius - LOOP_ROAD_RADIUS);
  return Math.min(radius - HUB_RADIUS, spoke - PATH_HALF_WIDTH, loop - PATH_HALF_WIDTH);
}

/** Distance to anything that must stay flat and clear. */
export function clearance(x: number, z: number): number {
  return Math.min(townDistance(x, z), pathDistance(x, z));
}
