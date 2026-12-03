// Facade part. The body of the Hotel around the Rooms: outer walls, floor slabs, a crooked mansard roof
// with chimneys and dormer windows, a small lit lantern by the side, and a closed, dark window in every
// grid slot that has no Room. It is static geometry from the Level's grid bounds: it reads no Cell text
// and no SceneState. Only boxes and cylinders, canvas textures, and one small lantern light.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../palette';
import { createOutline, toonMaterial } from '../toon';
import { makeClapboardTexture, makeShingleTexture } from '../textures';
import { ROOM_DEPTH, ROOM_HEIGHT, ROOM_SPACING_X, ROOM_SPACING_Y, ROOM_WIDTH } from './room';

export type FacadeOptions = {
  /** Number of grid columns and floors the building spans (at least every Room slot). */
  columns: number;
  floors: number;
  /** Slots holding a Room, as "col,floor". Every other slot gets a closed dark window. */
  occupied: ReadonlySet<string>;
};

export type FacadePart = {
  /** Advance the lantern flicker. `timeSec` is wall-clock seconds. */
  tick(timeSec: number, lightScale?: number): void;
  setReducedMotion(on: boolean): void;
  /** Dim the lantern toward the haunted look. `k` 0 is calm, 1 is fully haunted (a quarter strength). */
  setHaunt(k: number): void;
  /** World box of the whole building, roof, chimneys, lantern and the room for the roof Sign. */
  readonly bounds: THREE.Box3;
  /** Where the roof Sign sits (centre of its board). */
  readonly signPosition: THREE.Vector3;
  /** Centres of the closed windows in empty slots. */
  readonly windowSpots: readonly THREE.Vector3[];
  /** Tops of the two chimneys (the second one leans), where the roof dressing puts its smoke. */
  readonly chimneyTops: readonly THREE.Vector3[];
  /** Left and right ends of the front eave, where the roof dressing hangs the Light_String. */
  readonly eave: { left: THREE.Vector3; right: THREE.Vector3 };
  /** Current lantern light intensity. Exposed for tests. */
  readonly lanternIntensity: number;
  dispose(): void;
};

const SLAB = 0.4;
const DEPTH = 3.0;
const ROOF_RISE = 0.85;
const LANTERN_BASE = 1.1;

/** Lantern flicker multiplier near 1. Deterministic. */
export function lanternFlicker(timeSec: number): number {
  return 1 + 0.12 * Math.sin(timeSec * 6.1) + 0.08 * Math.sin(timeSec * 13.7 + 0.8);
}

export function createFacadePart(scene: THREE.Object3D, options: FacadeOptions): FacadePart {
  const cols = Math.max(1, options.columns);
  const floors = Math.max(1, options.floors);
  const group = new THREE.Group();
  group.name = 'facade';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const clap = makeClapboardTexture();
  const shingles = makeShingleTexture();
  textures.push(clap, shingles);
  const wallMat = track(toonMaterial(0xe9b6f0, { map: clap }));
  const roofMat = track(toonMaterial(PALETTE.candyPink, { map: shingles }));
  const brickMat = track(toonMaterial(0xe0705a));
  const brassMat = track(toonMaterial(PALETTE.trimGold, { emissive: 0x2a1e0e }));
  const darkWood = track(toonMaterial(0x7a52a8));
  const glassMat = track(toonMaterial(0x3b3f9a, { emissive: 0x1a2060 }));
  const lanternMat = track(toonMaterial(0xffd9a0, { emissive: PALETTE.litOrange, emissiveIntensity: 1.6 }));

  /** Rounded corners (world units) and outline thickness for a solid shell piece. */
  type Style = { round?: number; outline?: number };
  const SHELL: Style = { round: 0.08, outline: 0.035 };

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    parent: THREE.Object3D = group,
    cast = false,
    style: Style = {},
  ): THREE.Mesh => {
    const radius = Math.min(style.round ?? 0, Math.min(w, h, d) / 2 - 0.001);
    const g = radius > 0 ? new RoundedBoxGeometry(w, h, d, 2, radius) : new THREE.BoxGeometry(w, h, d);
    geometries.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    if (style.outline) createOutline(m, style.outline);
    return m;
  };

  const xL = -ROOM_WIDTH / 2 - 0.6;
  const xR = (cols - 1) * ROOM_SPACING_X + ROOM_WIDTH / 2 + 0.6;
  const width = xR - xL;
  const cx = (xL + xR) / 2;
  const top = floors * ROOM_SPACING_Y - (ROOM_SPACING_Y - ROOM_HEIGHT); // top of the highest Room
  const roofBase = top + SLAB;

  // Back wall, floor slabs and pillars between the Room columns.
  addBox(width, top + SLAB, 0.2, cx, (top + SLAB) / 2 - 0.1, -ROOM_DEPTH / 2 - 0.1, wallMat, group, false, SHELL);
  for (let f = 0; f <= floors; f++) {
    const y = f === 0 ? -0.05 : f * ROOM_SPACING_Y - (ROOM_SPACING_Y - ROOM_HEIGHT) / 2;
    addBox(width + 0.1, f === 0 ? 0.3 : SLAB, DEPTH, cx, f === floors ? top + SLAB / 2 : y, 0, wallMat, group, true, SHELL);
  }
  // Pillars stop just short of the Room side walls so the faces do not z-fight. Outer pillars are full
  // depth. Inner pillars fill only the back, leaving an open gap at the front where a Corridor can grow
  // and be seen (a Corridor is 1.0 deep and centred on z = 0).
  const PILLAR_W = ROOM_SPACING_X - ROOM_WIDTH - 0.04;
  const INNER_BACK = -0.6;
  for (let c = 0; c <= cols; c++) {
    const x = c * ROOM_SPACING_X - ROOM_SPACING_X / 2;
    if (c === 0 || c === cols) {
      addBox(PILLAR_W, top, DEPTH, x, top / 2, 0, wallMat, group, true, SHELL);
    } else {
      const d = INNER_BACK + DEPTH / 2;
      addBox(PILLAR_W, top, d, x, top / 2, -DEPTH / 2 + d / 2, wallMat, group, true, SHELL);
    }
  }

  // Closed dark windows in the empty slots: a shuttered front with a pane and closed blinds.
  const windowSpots: THREE.Vector3[] = [];
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      if (options.occupied.has(`${c},${f}`)) continue;
      const x = c * ROOM_SPACING_X;
      const y = f * ROOM_SPACING_Y + ROOM_HEIGHT / 2;
      const zf = ROOM_DEPTH / 2;
      addBox(ROOM_WIDTH, ROOM_HEIGHT, 0.14, x, y, zf, wallMat, group, false, SHELL);
      const pane = new THREE.PlaneGeometry(1.0, 1.25);
      geometries.push(pane);
      const glass = new THREE.Mesh(pane, glassMat);
      glass.position.set(x, y + 0.1, zf + 0.08);
      group.add(glass);
      addBox(1.16, 0.08, 0.06, x, y + 0.75, zf + 0.1, brassMat);
      addBox(1.16, 0.08, 0.06, x, y - 0.55, zf + 0.1, brassMat);
      addBox(0.08, 1.38, 0.06, x - 0.54, y + 0.1, zf + 0.1, brassMat);
      addBox(0.08, 1.38, 0.06, x + 0.54, y + 0.1, zf + 0.1, brassMat);
      for (let s = 0; s < 5; s++) {
        addBox(1.0, 0.05, 0.03, x, y + 0.6 - s * 0.2, zf + 0.1, darkWood); // closed blind slats
      }
      addBox(0.06, 1.25, 0.04, x, y + 0.1, zf + 0.09, brassMat);
      windowSpots.push(new THREE.Vector3(x, y + 0.1, zf + 0.12));
    }
  }

  // Crooked mansard roof: steep front and back slopes, a flat top, a solid core, two chimneys, dormers.
  const roof = new THREE.Group();
  roof.name = 'roof';
  roof.position.set(cx, roofBase, 0);
  roof.rotation.z = 0.03;
  group.add(roof);
  const eaveZ = DEPTH / 2 + 0.1;
  const crestZ = 0.9;
  const run = eaveZ - crestZ;
  const slopeLen = Math.hypot(run, ROOF_RISE);
  const slopeAngle = Math.atan2(run, ROOF_RISE);
  const roofW = width + 0.5;
  addBox(roofW - 0.4, ROOF_RISE, DEPTH - 0.2, 0, ROOF_RISE / 2, 0, wallMat, roof, false, SHELL); // core, fills the sides
  const front = addBox(roofW, slopeLen, 0.14, 0, ROOF_RISE / 2, (eaveZ + crestZ) / 2, roofMat, roof, true, SHELL);
  front.rotation.x = -slopeAngle;
  const back = addBox(roofW, slopeLen, 0.14, 0, ROOF_RISE / 2, -(eaveZ + crestZ) / 2, roofMat, roof, true, SHELL);
  back.rotation.x = slopeAngle;
  addBox(roofW - 0.2, 0.14, crestZ * 2 + 0.1, 0, ROOF_RISE, 0, roofMat, roof, true, SHELL); // flat top
  addBox(roofW + 0.1, 0.08, 0.1, 0, 0.02, eaveZ + 0.05, brassMat, roof); // eave trim

  // Chimneys, one leaning a little.
  const chimneys: Array<[number, number]> = [
    [-width * 0.34, 0],
    [width * 0.3, -0.07],
  ];
  for (const [dx, lean] of chimneys) {
    const ch = new THREE.Group();
    ch.position.set(dx, ROOF_RISE - 0.1, -0.5);
    ch.rotation.z = lean;
    roof.add(ch);
    addBox(0.56, 1.3, 0.56, 0, 0.65, 0, brickMat, ch, true, SHELL);
    addBox(0.7, 0.12, 0.7, 0, 1.36, 0, darkWood, ch, true, SHELL);
  }

  // Dormers on the front slope, one per column, each with a small gabled roof and a dark window.
  for (let c = 0; c < cols; c++) {
    const u = 0.42;
    const sz = eaveZ - run * u;
    const sy = ROOF_RISE * u;
    const dx = c * ROOM_SPACING_X - cx;
    const d = new THREE.Group();
    d.position.set(dx, sy, sz);
    d.rotation.z = c % 2 === 0 ? 0.04 : -0.03;
    roof.add(d);
    addBox(0.8, 0.62, 0.5, 0, 0.25, -0.05, wallMat, d, true, { round: 0.06, outline: 0.025 });
    const pane = new THREE.PlaneGeometry(0.42, 0.4);
    geometries.push(pane);
    const glass = new THREE.Mesh(pane, glassMat);
    glass.position.set(0, 0.27, 0.21);
    d.add(glass);
    addBox(0.5, 0.05, 0.04, 0, 0.27, 0.22, brassMat, d);
    addBox(0.05, 0.48, 0.04, 0, 0.27, 0.22, brassMat, d);
    for (const s of [-1, 1]) {
      const r = addBox(0.62, 0.05, 0.62, s * 0.2, 0.68, -0.05, roofMat, d, true, { outline: 0.02 });
      r.rotation.z = -s * 0.7;
    }
    addBox(0.82, 0.05, 0.56, 0, 0.55, -0.05, darkWood, d);
  }

  // Posts for the roof Sign.
  const signPosition = new THREE.Vector3(cx, roofBase + ROOF_RISE + 1.35, 0.2);
  for (const s of [-1, 1]) addBox(0.08, 0.9, 0.08, s * 1.2, ROOF_RISE + 0.45, 0.2, darkWood, roof);

  // Lantern on a short pole at the left side of the ground floor, with one small warm light.
  const lx = xL - 0.35;
  const lz = DEPTH / 2 - 0.1;
  addBox(0.08, 1.6, 0.08, lx, 0.8, lz, darkWood);
  addBox(0.34, 0.06, 0.06, lx + 0.15, 1.58, lz, darkWood);
  const lantern = new THREE.Group();
  lantern.position.set(lx + 0.3, LANTERN_BASE + 0.3, lz);
  group.add(lantern);
  addBox(0.26, 0.34, 0.26, 0, 0, 0, lanternMat, lantern, false, { round: 0.05, outline: 0.02 });
  const capGeo = new THREE.CylinderGeometry(0.02, 0.22, 0.16, 4);
  geometries.push(capGeo);
  const cap = new THREE.Mesh(capGeo, darkWood);
  cap.position.set(0, 0.25, 0);
  cap.rotation.y = Math.PI / 4;
  lantern.add(cap);
  const lanternLight = new THREE.PointLight(PALETTE.litOrange, 1.1, 7, 2);
  lanternLight.position.set(0, 0, 0.25);
  lanternLight.castShadow = false;
  lantern.add(lanternLight);

  scene.add(group);

  // Anchor points for the roof dressing, in the same frame as the facade (the roof is rotated a little).
  roof.updateMatrix();
  const chimneyTops = chimneys.map(([dx]) =>
    new THREE.Vector3(dx, ROOF_RISE - 0.1 + 1.45, -0.5).applyMatrix4(roof.matrix),
  );
  const eave = {
    left: new THREE.Vector3(-roofW / 2, 0.02, eaveZ + 0.05).applyMatrix4(roof.matrix),
    right: new THREE.Vector3(roofW / 2, 0.02, eaveZ + 0.05).applyMatrix4(roof.matrix),
  };

  const bounds = new THREE.Box3(
    new THREE.Vector3(xL - 0.7, -0.75, -DEPTH / 2), // room below the ground for the column letters
    new THREE.Vector3(xR + 0.3, signPosition.y + 0.45, DEPTH / 2 + 0.05),
  );

  let reducedMotion = false;
  let intensity = 1.1;
  let hauntDim = 1;
  let lastK = 1;
  const apply = (k: number): void => {
    lastK = k;
    intensity = 1.1 * k * hauntDim;
    lanternLight.intensity = intensity;
    lanternMat.emissiveIntensity = 1.6 * Math.min(1.3, k) * hauntDim;
  };

  return {
    bounds,
    signPosition,
    windowSpots,
    chimneyTops,
    eave,
    tick(timeSec: number, lightScale = 1): void {
      if (reducedMotion) return;
      apply(lanternFlicker(timeSec) * lightScale);
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      if (on) apply(1);
    },
    setHaunt(k: number): void {
      const c = Math.min(1, Math.max(0, Number.isFinite(k) ? k : 0));
      hauntDim = 1 - 0.75 * c;
      apply(reducedMotion ? 1 : lastK);
    },
    get lanternIntensity(): number {
      return intensity;
    },
    dispose(): void {
      scene.remove(group);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      lanternLight.dispose();
    },
  };
}
