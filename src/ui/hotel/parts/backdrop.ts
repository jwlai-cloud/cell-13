// Backdrop part. The night sky behind the Mansion: a navy-to-teal gradient plane, slow grey-blue cloud
// bands, a few twinkling stars, a white-grey moon with a halo, Far_Castles with amber windows on the
// horizon and a dark teal ground. Static scenery: it reads no Cell text and no SceneState.
import * as THREE from 'three';
import { makeCloudTexture, makeGlowTexture, makeMoonTexture, makeSkyTexture, seeded } from '../textures';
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
  /** Centre the Far_Castles on the Mansion (they stand on the horizon to its left and right). */
  setCentre(x: number): void;
  /** The Far_Castles group: crooked towers with pointed roofs and small amber windows. */
  readonly castles: THREE.Group;
  /** The cloud band planes. Their texture offset drifts slowly; it holds still under reduced motion. */
  readonly clouds: readonly THREE.Mesh[];
  dispose(): void;
};

/** One Far_Castle tower: x offset from the Mansion centre, width, wall height, roof height, lean. */
export type CastleTower = { x: number; w: number; h: number; roof: number; lean: number };
/** Fixed Far_Castles (no randomness): two clusters beside the Mansion. Every tower has a pointed roof. */
export const CASTLE_TOWERS: readonly CastleTower[] = [
  { x: -15, w: 1.6, h: 5.2, roof: 2.2, lean: -0.25 },
  { x: -12.8, w: 1.1, h: 7.4, roof: 2.8, lean: 0.2 },
  { x: -10.8, w: 1.4, h: 4.2, roof: 1.8, lean: 0.1 },
  { x: 11.6, w: 1.3, h: 6.6, roof: 2.6, lean: 0.3 },
  { x: 14.2, w: 1.8, h: 4.8, roof: 2.0, lean: -0.15 },
];
/** Window spots on the towers: tower index and height up the wall (0..1). Six small amber windows. */
export const CASTLE_WINDOWS: readonly { tower: number; up: number }[] = [
  { tower: 0, up: 0.6 },
  { tower: 1, up: 0.45 },
  { tower: 1, up: 0.75 },
  { tower: 2, up: 0.55 },
  { tower: 3, up: 0.65 },
  { tower: 4, up: 0.5 },
];
/** Cloud bands: height, drift speed (texture widths per second, slow) and opacity. */
export const CLOUD_BANDS: readonly { y: number; speed: number; opacity: number }[] = [
  { y: 7.5, speed: 0.004, opacity: 0.4 },
  { y: 11.5, speed: 0.006, opacity: 0.5 },
  { y: 15.5, speed: 0.003, opacity: 0.38 },
  { y: 19.5, speed: 0.005, opacity: 0.45 },
];
/** Castle window glow: amber above 1 with `toneMapped: false`, so only the windows cross the bloom threshold. */
export const CASTLE_WINDOW_GLOW = 1.6;

/** Z of the line where the ground ends and the sky stands. */
export const HORIZON_Z = -7;
/** Default centre of the moon in world space, before the Hotel places it. */
export const MOON_POSITION = { x: -7.5, y: 6, z: HORIZON_Z - 2.5 } as const;
/** Side of the moon plane in world units (the disc is about 60% of it, the rest is halo). */
export const MOON_SIZE = 3.6;
/** Colour multiplier on the moon texture, below 1 so the bloom pass does not blow it out. */
export const MOON_BRIGHTNESS = 0.9;
/** Number of twinkling stars. */
export const STAR_COUNT = 60;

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

  // Ground: a dark teal plane that ends at the horizon line.
  const ground = addPlane(
    90,
    40,
    0,
    0,
    HORIZON_Z + 20,
    new THREE.MeshStandardMaterial({ color: PALETTE.unlitTeal, roughness: 1 }),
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
      uColor: { value: new THREE.Color(PALETTE.moon) },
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

  // Moon: a white-grey disc with a soft halo. Its colour is held a little under full white so the bloom pass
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
  // Halo: a wide, faint glow sprite behind the disc (well under the bloom threshold).
  const haloTex = makeGlowTexture();
  textures.push(haloTex);
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: PALETTE.moon,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    fog: false,
  });
  materials.push(haloMat);
  const halo = new THREE.Sprite(haloMat);
  halo.name = 'moon-halo';
  halo.scale.setScalar(MOON_SIZE * 2.4);
  halo.renderOrder = 1;
  halo.position.set(MOON_POSITION.x, MOON_POSITION.y, MOON_POSITION.z - 0.05);
  group.add(halo);

  // Cloud bands: wide grey-blue strips between the stars and the moon, drifting slowly sideways.
  const cloudMats: THREE.MeshBasicMaterial[] = [];
  const cloudTexes: THREE.Texture[] = [];
  const clouds = CLOUD_BANDS.map((band, i) => {
    const tex = makeCloudTexture(31 + i * 17);
    tex.repeat.set(2, 1);
    textures.push(tex);
    cloudTexes.push(tex);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: PALETTE.cloud,
      transparent: true,
      opacity: band.opacity,
      depthWrite: false,
      fog: false,
    });
    cloudMats.push(mat);
    const m = addPlane(90, 4.2, 0, band.y, HORIZON_Z - 2.7, mat);
    m.name = `cloud-${i}`;
    m.renderOrder = 1;
    return m;
  });

  // Far_Castles: crooked tower silhouettes with pointed roofs on the horizon, with six small amber windows.
  const castles = new THREE.Group();
  castles.name = 'far-castles';
  castles.position.set(0, 0, HORIZON_Z - 1.6);
  group.add(castles);
  const castleMat = new THREE.MeshBasicMaterial({ color: PALETTE.castle, fog: false });
  materials.push(castleMat);
  for (const t of CASTLE_TOWERS) {
    const s = new THREE.Shape();
    const hw = t.w / 2;
    s.moveTo(-hw, 0);
    s.lineTo(hw, 0);
    s.lineTo(hw + t.lean, t.h);
    s.lineTo(hw + t.lean + 0.18, t.h);
    s.lineTo(t.lean * 1.4, t.h + t.roof);
    s.lineTo(-hw + t.lean - 0.18, t.h);
    s.lineTo(-hw + t.lean, t.h);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false });
    geometries.push(g);
    const m = new THREE.Mesh(g, castleMat);
    m.name = 'castle-tower';
    m.position.x = t.x;
    castles.add(m);
  }
  const windowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(PALETTE.amber).multiplyScalar(CASTLE_WINDOW_GLOW),
    toneMapped: false,
    fog: false,
  });
  materials.push(windowMat);
  const windowGeo = new THREE.PlaneGeometry(0.22, 0.34);
  geometries.push(windowGeo);
  for (const w of CASTLE_WINDOWS) {
    const t = CASTLE_TOWERS[w.tower]!;
    const m = new THREE.Mesh(windowGeo, windowMat);
    m.name = 'castle-window';
    m.position.set(t.x + t.lean * w.up, t.h * w.up, 0.32);
    castles.add(m);
  }

  scene.add(group);

  let reducedMotion = false;
  let hauntK = 0;
  let flashK = 0;
  const calmStars = new THREE.Color(PALETTE.moon);
  const hauntStars = new THREE.Color(PALETTE.redEyes).multiplyScalar(0.6);
  const calmMoon = new THREE.Color().setScalar(MOON_BRIGHTNESS);
  const hauntMoon = new THREE.Color(0xff8a7a).multiplyScalar(MOON_BRIGHTNESS * 0.85);
  const calmCloud = new THREE.Color(PALETTE.cloud);
  const hauntCloud = new THREE.Color(PALETTE.hauntSkyBottom);
  const calmWindow = new THREE.Color(PALETTE.amber).multiplyScalar(CASTLE_WINDOW_GLOW);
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
      for (const m of cloudMats) m.color.copy(calmCloud).lerp(hauntCloud, hauntK);
      windowMat.color.copy(calmWindow).multiplyScalar(1 - 0.7 * hauntK);
    },
    get moonPosition(): THREE.Vector3 {
      return moon.position;
    },
    setMoonPosition(p: THREE.Vector3): void {
      moon.position.copy(p);
      halo.position.set(p.x, p.y, p.z - 0.05);
    },
    setCentre(x: number): void {
      castles.position.x = x;
    },
    castles,
    clouds,
    tick(timeSec: number): void {
      if (reducedMotion) return;
      starMat.uniforms['uTime']!.value = timeSec;
      CLOUD_BANDS.forEach((band, i) => {
        cloudTexes[i]!.offset.x = (timeSec * band.speed) % 1;
      });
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
