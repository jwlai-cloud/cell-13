// Custom ShaderPass definition: vignette plus light film grain. Grain animates through `time`;
// under reduced motion the Hotel stops advancing `time`, so one static noise frame is shown.
export const VignetteGrainShader = {
  name: 'VignetteGrainShader',
  uniforms: {
    tDiffuse: { value: null as unknown },
    time: { value: 0 },
    vignetteStrength: { value: 0.85 },
    grainStrength: { value: 0.022 },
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
    uniform float time;
    uniform float vignetteStrength;
    uniform float grainStrength;
    varying vec2 vUv;
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453);
    }
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      vec2 d = vUv - 0.5;
      float vig = smoothstep(0.85, 0.2, length(d) * (1.0 + vignetteStrength * 0.6));
      color.rgb *= mix(1.0 - vignetteStrength, 1.0, vig);
      color.rgb += (hash(vUv * 1000.0) - 0.5) * grainStrength;
      gl_FragColor = color;
    }
  `,
};
