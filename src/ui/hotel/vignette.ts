// Custom ShaderPass definition: a light vignette only (no grain). The corners darken by at most
// `vignetteStrength` (0.25), so no large area ever turns near-black.
export const MAX_VIGNETTE = 0.25;

export const VignetteShader = {
  name: 'VignetteShader',
  uniforms: {
    tDiffuse: { value: null as unknown },
    vignetteStrength: { value: MAX_VIGNETTE },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float vignetteStrength;
    varying vec2 vUv;
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float edge = smoothstep(0.35, 0.75, length(vUv - 0.5));
      color.rgb *= 1.0 - vignetteStrength * edge;
      gl_FragColor = color;
    }
  `,
};
