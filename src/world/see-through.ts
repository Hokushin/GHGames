import type * as THREE from "three";

/** Dissolves whatever comes between the camera and the pet: parts closer to the camera than `reach` fade away. */
export function clearNearCamera<T extends THREE.Material>(material: T, reach: number): T {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.clearReach = { value: reach };
    shader.fragmentShader = `uniform float clearReach;\n${shader.fragmentShader}`.replace(
      "#include <clipping_planes_fragment>",
      /* glsl */ `
      #include <clipping_planes_fragment>
      // Scattered holes that grow with nearness look like fading, without the sorting trouble of real transparency.
      float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (length(vViewPosition) < clearReach * (0.75 + 0.25 * grain)) discard;
      `,
    );
  };
  // The code above is the same for every material, so tell apart the ones that also bend in the wind.
  const inner = before.toString();
  material.customProgramCacheKey = () => `clear:${inner}`;
  return material;
}
