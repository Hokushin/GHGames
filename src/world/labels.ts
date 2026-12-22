import * as THREE from "three";

const FONT = '"Segoe UI", system-ui, sans-serif';

/** Draws text centered on a rounded panel. */
export function textTexture(
  text: string,
  { width = 512, height = 128, background = "#ffffff", color = "#222222", radius = 28 } = {},
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  context.fillStyle = background;
  context.beginPath();
  context.roundRect(0, 0, width, height, radius);
  context.fill();
  context.fillStyle = color;
  context.textAlign = "center";
  context.textBaseline = "middle";
  let size = height * 0.62;
  context.font = `800 ${size}px ${FONT}`;
  size *= Math.min(1, (width * 0.88) / context.measureText(text).width);
  context.font = `800 ${size}px ${FONT}`;
  context.fillText(text, width / 2, height * 0.53);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A flat sign facing +Z, lit a little from within so it stays readable in shade. */
export function sign(text: string, width: number, height: number, background: string, color: string): THREE.Mesh {
  const map = textTexture(text, { width: 1024, height: Math.round((1024 * height) / width), background, color, radius: 0 });
  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 }),
  );
}
