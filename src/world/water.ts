import * as THREE from "three";
import type { Terrain } from "./terrain";

/** The sea: see-through at the beach, deeper blue farther out, with foam rolling onto the sand. */
export class Water {
  readonly mesh: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;

  constructor(terrain: Terrain, sunDirection: THREE.Vector3, horizon: number) {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      fog: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        time: { value: 0 },
        ground: { value: terrain.heightMap },
        /** Turns world x and z into a position on the height map. */
        groundScale: { value: terrain.heightMapScale },
        sun: { value: sunDirection },
        shallow: { value: new THREE.Color(0x6fe3d2) },
        middle: { value: new THREE.Color(0x27aed1) },
        deep: { value: new THREE.Color(0x1579bd) },
        sky: { value: new THREE.Color(horizon) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        #include <fog_pars_vertex>
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          vec4 mvPosition = viewMatrix * world;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float time;
        uniform sampler2D ground;
        uniform float groundScale;
        uniform vec3 sun;
        uniform vec3 shallow;
        uniform vec3 middle;
        uniform vec3 deep;
        uniform vec3 sky;
        varying vec3 vWorld;
        #include <fog_pars_fragment>

        float hash(vec2 p) {
          vec3 q = fract(vec3(p.xyx) * 0.1031);
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        float swell(vec2 p) {
          return noise(p * 0.32 + time * vec2(0.22, 0.15)) + 0.5 * noise(p * 0.9 - time * vec2(0.24, 0.31));
        }

        void main() {
          vec2 p = vWorld.xz;
          vec2 spot = p * groundScale + 0.5;
          float depth = vWorld.y - texture2D(ground, clamp(spot, 0.0, 1.0)).r;

          vec3 toCamera = cameraPosition - vWorld;
          float distance = length(toCamera);
          toCamera /= distance;
          float calm = 1.0 / (1.0 + distance * 0.012); // far ripples would only flicker
          float here = swell(p);
          vec2 slope = vec2(swell(p + vec2(0.3, 0.0)) - here, swell(p + vec2(0.0, 0.3)) - here);
          vec3 normal = normalize(vec3(-slope.x * 1.1 * calm, 1.0, -slope.y * 1.1 * calm));

          vec3 color = mix(shallow, middle, smoothstep(0.1, 2.0, depth));
          color = mix(color, deep, smoothstep(1.8, 5.2, depth));
          color *= 0.93 + here * 0.1 * calm;
          float glancing = pow(1.0 - max(dot(normal, toCamera), 0.0), 4.0);
          color = mix(color, sky, glancing * 0.6);
          color += pow(max(dot(reflect(-sun, normal), toCamera), 0.0), 240.0) * vec3(1.0, 0.93, 0.75);

          // Foam at the waterline, and thin crests rolling in from deeper water
          float rough = noise(p * 1.4 + time * 0.12);
          float edge = 1.0 - smoothstep(0.03, 0.24, depth + (rough - 0.5) * 0.2);
          float roll = sin(depth * 5.0 + time * 1.15 + rough * 2.4);
          float crest = smoothstep(0.86, 0.98, roll) * smoothstep(1.7, 0.25, depth) * smoothstep(0.25, 0.55, noise(p * 0.5));
          float foam = clamp(edge + crest * 0.75, 0.0, 1.0);

          color = mix(color, vec3(1.0), foam * 0.92);
          float alpha = mix(0.38, 0.95, smoothstep(0.0, 2.6, depth));
          gl_FragColor = vec4(color, max(max(alpha, glancing), foam * 0.9));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }
      `,
    });
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(700, 64), material);
    this.mesh.rotation.x = -Math.PI / 2;
  }

  update(time: number): void {
    this.mesh.position.y = Math.sin(time * 0.7) * 0.07; // gentle tide on the beach
    this.mesh.material.uniforms.time.value = time;
  }
}
