import * as THREE from "three";

/** The glowing gateway in the middle of a town. Standing near it lets the player start the game. */
export class Portal {
  readonly group = new THREE.Group();
  private readonly swirl: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  private readonly sparks: THREE.Group;

  constructor(color: string) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.26, 16, 56),
      new THREE.MeshStandardMaterial({ color: 0xfff6e0, roughness: 0.5 }),
    );
    ring.castShadow = true;
    const step = new THREE.Mesh(
      new THREE.CylinderGeometry(2.5, 2.8, 0.3, 48),
      new THREE.MeshStandardMaterial({ color: 0xeae4d8 }),
    );
    step.position.y = -1.95;
    step.receiveShadow = true;
    this.swirl = new THREE.Mesh(
      new THREE.CircleGeometry(1.75, 32),
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        uniforms: { time: { value: 0 }, glow: { value: 0 }, tint: { value: new THREE.Color(color) } },
        vertexShader: /* glsl */ `
          varying vec2 vSpot;
          void main() {
            vSpot = uv * 2.0 - 1.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float time;
          uniform float glow;
          uniform vec3 tint;
          varying vec2 vSpot;
          void main() {
            float radius = length(vSpot);
            float angle = atan(vSpot.y, vSpot.x);
            // Three arms winding into the middle, with a finer set turning against them
            float arms = 0.5 + 0.5 * sin(angle * 3.0 + radius * 9.0 - time * 2.2);
            float threads = 0.5 + 0.5 * sin(angle * 5.0 - radius * 14.0 + time * 1.3);
            float light = arms * arms * 0.5 + threads * 0.08 + pow(1.0 - radius, 2.0) * 0.6 + glow * 0.2;
            vec3 color = mix(tint * 0.8, mix(tint, vec3(1.0), 0.75), clamp(light, 0.0, 1.0));
            gl_FragColor = vec4(color, 0.72 + light * 0.2);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.sparks = new THREE.Group();
    const spark = new THREE.OctahedronGeometry(0.16);
    const sparkMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(spark, sparkMaterial);
      const angle = (i / 6) * Math.PI * 2;
      mesh.position.set(Math.cos(angle) * 1.25, Math.sin(angle) * 1.25, 0);
      this.sparks.add(mesh);
    }
    this.group.add(ring, step, this.swirl, this.sparks);
    this.group.position.y = 2.1;
  }

  update(time: number, near: boolean): void {
    const { uniforms } = this.swirl.material;
    uniforms.time.value = time;
    uniforms.glow.value += (Number(near) - uniforms.glow.value) * 0.08;
    this.sparks.rotation.z = time * (near ? 2.4 : 0.9);
  }
}
