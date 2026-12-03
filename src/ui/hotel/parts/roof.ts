// Roof part (Charm design, "Roof dressing"; extends facade.ts). Three small animated pieces of scenery:
// smoke puffs rising from the crooked chimney, bats circling the moon, and a Light_String of twinkling
// bulbs along the eave. All motion is deterministic from the clock and stops under reduced motion.
// The part reads no Cell text and no SceneState.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import { createOutline, toonMaterial } from '../toon';

export type RoofOptions = {
  /** Top of the crooked chimney, where the smoke starts. */
  chimneyTop: THREE.Vector3;
  /** Left and right ends of the eave, where the Light_String hangs. */
  eaveLeft: THREE.Vector3;
  eaveRight: THREE.Vector3;
  /** Centre of the moon the bats circle. */
  moon: THREE.Vector3;
  /** Grid columns, so a wider Hotel gets more bulbs. */
  columns: number;
};

export type RoofPart = {
  /** Advance every animation. `timeSec` is wall-clock seconds. Does nothing under reduced motion. */
  tick(timeSec: number): void;
  setReducedMotion(on: boolean): void;
  /** Dim the Light_String toward the haunted look. `k` 0 is calm, 1 is fully haunted (bulbs at 15%). */
  setHaunt(k: number): void;
  /** Current bulb dimming multiplier, 1 calm to 0.15 haunted. */
  readonly bulbDim: number;
  readonly bulbCount: number;
  readonly batCount: number;
  readonly puffCount: number;
  dispose(): void;
};

export const BAT_COUNT = 3;
export const PUFF_COUNT = 3;
export const MIN_BULBS = 12;
export const BULB_COLOURS: readonly number[] = [
  PALETTE.candyPink,
  PALETTE.lime,
  PALETTE.litOrange,
  PALETTE.ghostCyan,
  PALETTE.trimGold,
];

/** Number of bulbs for a Grid width: at least 12, more for a wider Hotel. */
export function bulbCountFor(columns: number): number {
  return Math.max(MIN_BULBS, Math.max(1, Math.floor(columns)) * 4 + 2);
}

/** Bulb brightness 0.3 to 1 on its own cycle (each bulb has a different phase and speed). */
export function bulbTwinkle(timeSec: number, index: number): number {
  const speed = 1.6 + (index % 4) * 0.35;
  return 0.65 + 0.35 * Math.sin(timeSec * speed + index * 1.7);
}

/** Smoke puff state: `u` runs 0 to 1 as it rises, `scale` swells then shrinks. */
export function puffState(timeSec: number, index: number): { u: number; scale: number } {
  const u = (((timeSec / 3 + index / PUFF_COUNT) % 1) + 1) % 1;
  return { u, scale: 0.06 + 0.26 * Math.sin(Math.PI * u) };
}

/** Bat position on its circle around the moon (x, y offsets from the moon centre). */
export function batOffset(timeSec: number, index: number): { x: number; y: number; angle: number } {
  const radius = 2.6 + index * 0.7;
  const angle = timeSec * (0.55 - index * 0.08) + (index * 2 * Math.PI) / BAT_COUNT;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius * 0.6, angle };
}

/** Wing flap angle in radians, 0.1 to 0.9 either side of flat. */
export function batFlap(timeSec: number, index: number): number {
  return 0.5 + 0.4 * Math.sin(timeSec * 9 + index);
}

export function createRoofPart(parent: THREE.Object3D, options: RoofOptions): RoofPart {
  const group = new THREE.Group();
  group.name = 'roof-dressing';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Smoke puffs: soft cream clouds above the chimney.
  const puffGeo = new THREE.SphereGeometry(1, 12, 10);
  const puffMat = toonMaterial(0xf3e9ff, { transparent: true, opacity: 0.9 });
  geometries.push(puffGeo);
  materials.push(puffMat);
  const puffs: THREE.Mesh[] = [];
  for (let i = 0; i < PUFF_COUNT; i++) {
    const m = new THREE.Mesh(puffGeo, puffMat);
    m.name = 'smoke-puff';
    group.add(m);
    puffs.push(m);
  }

  // Bats: a plum body, two flapping wings and two ears. Friendly purple, never black.
  const batBodyGeo = new THREE.SphereGeometry(0.15, 12, 10);
  const wingGeo = new THREE.BoxGeometry(0.4, 0.04, 0.2);
  const earGeo = new THREE.ConeGeometry(0.045, 0.1, 4);
  const batMat = toonMaterial(0x7a3fb5);
  const eyeGeo = new THREE.SphereGeometry(0.03, 6, 6);
  const eyeMat = toonMaterial(0xfff3c4, { emissive: PALETTE.moonCream, emissiveIntensity: 1 });
  geometries.push(batBodyGeo, wingGeo, earGeo, eyeGeo);
  materials.push(batMat, eyeMat);
  type Bat = { root: THREE.Group; left: THREE.Group; right: THREE.Group };
  const bats: Bat[] = [];
  for (let i = 0; i < BAT_COUNT; i++) {
    const root = new THREE.Group();
    root.name = 'bat';
    const body = new THREE.Mesh(batBodyGeo, batMat);
    body.scale.set(1, 1.2, 0.9);
    createOutline(body, 0.025);
    root.add(body);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, batMat);
      ear.position.set(s * 0.07, 0.18, 0);
      root.add(ear);
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(s * 0.06, 0.04, 0.12);
      root.add(eye);
    }
    const mkWing = (s: number): THREE.Group => {
      const hinge = new THREE.Group();
      hinge.position.set(s * 0.1, 0.02, 0);
      const wing = new THREE.Mesh(wingGeo, batMat);
      wing.position.set(s * 0.2, 0, 0);
      hinge.add(wing);
      root.add(hinge);
      return hinge;
    };
    const left = mkWing(-1);
    const right = mkWing(1);
    group.add(root);
    bats.push({ root, left, right });
  }

  // Light_String: a drooping wire with one instanced mesh of bulbs, each on its own twinkle cycle.
  const bulbs = bulbCountFor(options.columns);
  const bulbGeo = new THREE.SphereGeometry(0.1, 10, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  geometries.push(bulbGeo);
  materials.push(bulbMat);
  const mesh = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbs);
  mesh.name = 'light-string';
  mesh.frustumCulled = false;
  const sag = 0.35;
  const stringZ = options.eaveLeft.z + 0.12;
  const stringAt = (u: number): THREE.Vector3 =>
    new THREE.Vector3(
      options.eaveLeft.x + (options.eaveRight.x - options.eaveLeft.x) * u,
      options.eaveLeft.y + (options.eaveRight.y - options.eaveLeft.y) * u - 0.12 - sag * 4 * u * (1 - u),
      stringZ,
    );
  const wirePoints: THREE.Vector3[] = [];
  for (let k = 0; k <= 24; k++) wirePoints.push(stringAt(k / 24));
  const wireGeo = new THREE.BufferGeometry().setFromPoints(wirePoints);
  const wireMat = new THREE.LineBasicMaterial({ color: PALETTE.outline });
  geometries.push(wireGeo);
  materials.push(wireMat);
  const wire = new THREE.Line(wireGeo, wireMat);
  wire.name = 'light-wire';
  group.add(wire);
  const bulbPos: THREE.Vector3[] = [];
  for (let i = 0; i < bulbs; i++) bulbPos.push(stringAt((i + 0.5) / bulbs));
  const baseColours = bulbPos.map((_, i) => new THREE.Color(BULB_COLOURS[i % BULB_COLOURS.length]!));
  const tmpMatrix = new THREE.Matrix4();
  const tmpColour = new THREE.Color();
  const tmpScale = new THREE.Vector3();
  const identity = new THREE.Quaternion();
  group.add(mesh);

  parent.add(group);

  let bulbDim = 1;
  let lastTime = 0;
  const pose = (timeSec: number): void => {
    lastTime = timeSec;
    for (let i = 0; i < puffs.length; i++) {
      const { u, scale } = puffState(timeSec, i);
      const p = puffs[i]!;
      p.position.set(options.chimneyTop.x + u * 0.4 + (i - 1) * 0.04, options.chimneyTop.y + 0.1 + u * 0.9, options.chimneyTop.z + 0.1);
      p.scale.setScalar(scale);
    }
    for (let i = 0; i < bats.length; i++) {
      const bat = bats[i]!;
      const o = batOffset(timeSec, i);
      bat.root.position.set(options.moon.x + o.x, options.moon.y + o.y, options.moon.z + 3);
      bat.root.rotation.z = Math.cos(o.angle) * 0.2;
      const flap = batFlap(timeSec, i);
      bat.left.rotation.z = flap;
      bat.right.rotation.z = -flap;
    }
    for (let i = 0; i < bulbs; i++) {
      const b = bulbTwinkle(timeSec, i);
      tmpScale.setScalar(0.8 + 0.4 * b);
      tmpMatrix.compose(bulbPos[i]!, identity, tmpScale);
      mesh.setMatrixAt(i, tmpMatrix);
      tmpColour.copy(baseColours[i]!).multiplyScalar((0.55 + 0.9 * b) * bulbDim);
      mesh.setColorAt(i, tmpColour);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  // The first frame is already posed, so the picture is complete before any tick.
  pose(0);

  let reducedMotion = false;
  return {
    bulbCount: bulbs,
    batCount: bats.length,
    puffCount: puffs.length,
    get bulbDim(): number {
      return bulbDim;
    },
    setHaunt(k: number): void {
      const c = Math.min(1, Math.max(0, Number.isFinite(k) ? k : 0));
      bulbDim = 1 - 0.85 * c;
      pose(lastTime);
    },
    tick(timeSec: number): void {
      if (reducedMotion) return;
      pose(timeSec);
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      // A still, pleasant pose: puffs mid-rise, bats mid-flap, bulbs at one fixed brightness.
      if (on) pose(0.6);
    },
    dispose(): void {
      parent.remove(group);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      mesh.dispose();
    },
  };
}
