// Backdrop part. The sky behind the Hotel: a violet-to-indigo gradient plane, twinkling stars, a large
// cream moon and a soft dusk ground. Static scenery: it reads no Cell text and no SceneState.
import * as THREE from 'three';
import { makeMoonTexture, makeSkyTexture, seeded } from '../textures';
import { PALETTE } from '../palette';

export type BackdropPart = {
  /** Twinkle the stars. `timeSec` is wall-clock seconds. Holds still under reduced motion. */
  tick(timeSec: number): void;
  setReducedMotion(on: boolean): void;
  /** Brighten the sky for a Lightning flash. 0 is normal, 1 is full flash. */
  setFlash(k: number): void;
  /** Mix the sky, stars and moon toward the Haunt_Sky. 0 is the calm look, 1 the full haunted look. */
  setHaunt(k: number): void;
  /** Current haunt mix 0..1. Exposed for tests. */
  readonly haunt: number;
  /** Centre of the moon disc in world space (the bats circle it). */
  readonly moonPosition: THREE.Vector3;
  /** Move the moon (the Hotel puts it in the upper right of the view, clear of the roof). */
  setMoonPosition(p: THREE.Vector3): void;
  dispose(): void;
};

/** Z of the line where the ground ends and the sky stands. */
export const HORIZON_Z = -7;
/** Default centre of the moon in world space, before the Hotel places it. */
export const MOON_POSITION = { x: -7.5, y: 6, z: HORIZON_Z - 2.5 } as const;
/** Side of the moon plane in world units (the disc is about 60% of it, the rest is halo). */
export const MOON_SIZE = 3.6;
/** Colour multiplier on the moon texture, below 1 so the bloom pass does not blow it out. */
export const MOON_BRIGHTNESS = 0.9;
/** Number of twinkling stars. */
export const STAR_COUNT = 90;

const STAR_VERTEX = /* glsl */ `
  attribute float phase;
  attribute float size;
  uniform float uTime;
  uniform float uPixelScale;
  varying float vTwinkle;
  void main() {
    vTwinkle = 0.55 + 0.45 * sin(uTime * 1.6 + phase);
    gl_PointSize = size * uPixelScale * (0.8 + 0.4 * vTwinkle);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const STAR_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying float vTwinkle;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;
    gl_FragColor = vec4(uColor, vTwinkle * smoothstep(0.5, 0.1, d));
  }
`;

export function createBackdropPart(scene: THREE.Object3D): BackdropPart {
  const group = new THREE.Group();
  group.name = 'backdrop';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const addPlane = (
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
  ): THREE.Mesh => {
    const g = new THREE.PlaneGeometry(w, h);
    geometries.push(g);
    materials.push(mat);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };

  // Ground: a soft dusk-coloured plane that ends at the horizon line.
  const ground = addPlane(
    90,
    40,
    0,
    0,
    HORIZON_Z + 20,
    new THREE.MeshStandardMaterial({ color: PALETTE.unlitDusk, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;

  // Sky gradient.
  const skyTex = makeSkyTexture();
  textures.push(skyTex);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, fog: false });
  addPlane(140, 70, 0, 28, HORIZON_Z - 3, skyMat);

  // Haunt sky: a deep red-black gradient plane just in front of the calm sky, faded in by `setHaunt`.
  const hauntTex = makeSkyTexture(PALETTE.hauntSkyTop, PALETTE.hauntSkyBottom);
  textures.push(hauntTex);
  const hauntMat = new THREE.MeshBasicMaterial({ map: hauntTex, fog: false, transparent: true, opacity: 0, depthWrite: false });
  const hauntSky = addPlane(140, 70, 0, 28, HORIZON_Z - 2.95, hauntMat);
  hauntSky.name = 'haunt-sky';
  hauntSky.visible = false;

  // Stars: a fixed set of points with a per-star phase, twinkling in the vertex shader.
  const rand = seeded(77);
  const positions = new Float32Array(STAR_COUNT * 3);
  const phases = new Float32Array(STAR_COUNT);
  const sizes = new Float32Array(STAR_COUNT);
  for (let i = 0; i < STAR_COUNT; i++) {
    positions[i * 3] = (rand() - 0.5) * 70;
    positions[i * 3 + 1] = 2 + rand() * 26;
    positions[i * 3 + 2] = HORIZON_Z - 2.8;
    phases[i] = rand() * Math.PI * 2;
    sizes[i] = 5 + rand() * 7;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
  starGeo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelScale: { value: 1 },
      uColor: { value: new THREE.Color(PALETTE.moonCream) },
    },
    vertexShader: STAR_VERTEX,
    fragmentShader: STAR_FRAGMENT,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.name = 'stars';
  stars.renderOrder = 1;
  stars.frustumCulled = false;
  geometries.push(starGeo);
  materials.push(starMat);
  group.add(stars);

  // Moon: a cream disc with a soft halo. Its colour is held a little under full white so the bloom pass
  // leaves it a crisp disc instead of a blown-out blob. The Hotel places it in the upper right.
  const moonTex = makeMoonTexture();
  textures.push(moonTex);
  const moonMat = new THREE.MeshBasicMaterial({
    map: moonTex,
    color: new THREE.Color().setScalar(MOON_BRIGHTNESS),
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const moon = addPlane(MOON_SIZE, MOON_SIZE, MOON_POSITION.x, MOON_POSITION.y, MOON_POSITION.z, moonMat);
  moon.name = 'moon';
  moon.renderOrder = 2;

  scene.add(group);

  let reducedMotion = false;
  let hauntK = 0;
  let flashK = 0;
  const calmStars = new THREE.Color(PALETTE.moonCream);
  const hauntStars = new THREE.Color(PALETTE.redEyes).multiplyScalar(0.6);
  const calmMoon = new THREE.Color().setScalar(MOON_BRIGHTNESS);
  const hauntMoon = new THREE.Color(0xff8a7a).multiplyScalar(MOON_BRIGHTNESS * 0.85);
  const applySky = (): void => {
    skyMat.color.setScalar(1 + 0.5 * flashK);
    hauntMat.color.setScalar(1 + 0.5 * flashK);
  };
  return {
    get haunt(): number {
      return hauntK;
    },
    setHaunt(k: number): void {
      hauntK = Math.min(1, Math.max(0, Number.isFinite(k) ? k : 0));
      hauntMat.opacity = hauntK;
      hauntSky.visible = hauntK > 0;
      (starMat.uniforms['uColor']!.value as THREE.Color).copy(calmStars).lerp(hauntStars, hauntK);
      moonMat.color.copy(calmMoon).lerp(hauntMoon, hauntK);
    },
    get moonPosition(): THREE.Vector3 {
      return moon.position;
    },
    setMoonPosition(p: THREE.Vector3): void {
      moon.position.copy(p);
    },
    tick(timeSec: number): void {
      if (reducedMotion) return;
      starMat.uniforms['uTime']!.value = timeSec;
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      // Stars hold one fixed brightness under reduced motion.
      if (on) starMat.uniforms['uTime']!.value = 0;
    },
    setFlash(k: number): void {
      flashK = k;
      applySky();
    },
    dispose(): void {
      scene.remove(group);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
