import type * as THREE from "three";

/** Seconds, shared by everything that sways. */
const windTime = { value: 0 };

export function blow(time: number): void {
  windTime.value = time;
}

/** Makes instanced plants sway. The foot stays put; the higher a point, the more it moves. */
export function bendInWind<T extends THREE.Material>(material: T, strength: number): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = windTime;
    shader.uniforms.windStrength = { value: strength };
    shader.vertexShader = `uniform float windTime;\nuniform float windStrength;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      /* glsl */ `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 windRoot = instanceMatrix[3].xz;
        // A slow gust that travels across the island, with a quicker flutter on top
        float gust = sin(windTime * 1.1 + windRoot.x * 0.09 + windRoot.y * 0.06);
        float flutter = sin(windTime * 3.7 + windRoot.x * 1.3 + position.y) * 0.3;
        float reach = windStrength * position.y * position.y;
        transformed.x += (gust + flutter) * reach;
        transformed.z += (gust * 0.5 - flutter) * reach;
      #endif
      `,
    );
  };
  return material;
}
