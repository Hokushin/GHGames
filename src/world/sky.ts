import * as THREE from "three";

/** A sky that pales toward the horizon and glows around the sun. */
export function skyDome(sunDirection: THREE.Vector3, horizon: number): THREE.Mesh {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(800, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        sun: { value: sunDirection },
        horizon: { value: new THREE.Color(horizon) },
        middle: { value: new THREE.Color(0x7cc6f2) },
        top: { value: new THREE.Color(0x2f86dc) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDirection;
        void main() {
          vDirection = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 sun;
        uniform vec3 horizon;
        uniform vec3 middle;
        uniform vec3 top;
        varying vec3 vDirection;
        void main() {
          vec3 direction = normalize(vDirection);
          float height = max(direction.y, 0.0);
          vec3 color = mix(horizon, middle, smoothstep(0.0, 0.22, height));
          color = mix(color, top, smoothstep(0.18, 0.85, height));
          float toSun = max(dot(direction, sun), 0.0);
          color += vec3(1.0, 0.85, 0.55) * (pow(toSun, 6.0) * 0.16 + pow(toSun, 60.0) * 0.35);
          color = mix(color, vec3(1.0, 0.98, 0.9), smoothstep(0.9988, 0.9993, toSun));
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  dome.renderOrder = -1;
  return dome;
}
